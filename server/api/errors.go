// Package api serves the JSON API. It writes no SQL, and db writes no JSON.
package api

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
)

// Every failure the API returns carries this shape.
//
//	{ "error": { "code": "...", "message": "...", "fields": { ... } } }
//
// swagger:model errorBody
type errorBody struct {
	Error errorDetail `json:"error"`
}

// swagger:model errorDetail
type errorDetail struct {
	// One of validation_failed, invalid_credentials, unauthenticated,
	// not_found, conflict or internal.
	//
	// example: validation_failed
	Code string `json:"code"`

	// example: Some of what you typed needs fixing.
	Message string `json:"message"`

	// What to fix, keyed by field name. Present only on validation_failed.
	Fields map[string]string `json:"fields,omitempty"`
}

const (
	CodeValidationFailed   = "validation_failed"
	CodeInvalidCredentials = "invalid_credentials"
	CodeUnauthenticated    = "unauthenticated"
	CodeNotFound           = "not_found"
	CodeConflict           = "conflict"
	CodeInternal           = "internal"
)

// A body big enough for any request this API takes, and small enough that
// nobody can make the server hash a megabyte.
const maxBodyBytes = 64 << 10

// A session template copies every exercise's notes into its steps. The
// largest private session measured about 32 KB of exercise files.
const maxSessionBodyBytes = 256 << 10

// writeJSON encodes before it sends the status, so a value JSON cannot hold
// answers 500 instead of an empty success.
func writeJSON(w http.ResponseWriter, status int, v any) {
	body, err := json.Marshal(v)
	if err != nil {
		slog.Error("encode response", "err", err)
		status = http.StatusInternalServerError
		body, _ = json.Marshal(errorBody{errorDetail{Code: CodeInternal, Message: "Something went wrong."}})
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_, _ = w.Write(append(body, '\n'))
}

func writeError(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, errorBody{errorDetail{Code: code, Message: message}})
}

// writeFieldErrors names what the person must fix.
func writeFieldErrors(w http.ResponseWriter, fields map[string]string) {
	writeJSON(w, http.StatusUnprocessableEntity, errorBody{errorDetail{
		Code:    CodeValidationFailed,
		Message: "Some of what you typed needs fixing.",
		Fields:  fields,
	}})
}

// writeInvalidCredentials is the one answer to a wrong password, an unknown
// address, and an address already registered. Telling them apart would let
// anyone ask the API who has an account.
func writeInvalidCredentials(w http.ResponseWriter) {
	writeError(w, http.StatusUnauthorized, CodeInvalidCredentials,
		"That email address and password do not match an account.")
}

func writeUnauthenticated(w http.ResponseWriter) {
	writeError(w, http.StatusUnauthorized, CodeUnauthenticated, "Sign in first.")
}

func writeNotFound(w http.ResponseWriter) {
	writeError(w, http.StatusNotFound, CodeNotFound, "There is nothing at that address.")
}

// writeInternal keeps the reason in the log and out of the response.
func writeInternal(w http.ResponseWriter, log *slog.Logger, err error) {
	log.Error("request failed", "err", err)
	writeError(w, http.StatusInternalServerError, CodeInternal, "Something went wrong.")
}

// failed answers err, if there is one, and says whether it did. One of
// notFound is a 404, anything else a 500.
func (s *Server) failed(w http.ResponseWriter, err error, notFound ...error) bool {
	if err == nil {
		return false
	}
	for _, nf := range notFound {
		if errors.Is(err, nf) {
			writeNotFound(w)
			return true
		}
	}
	writeInternal(w, s.log, err)
	return true
}

// decodeJSON reads one JSON object, capped, and refuses anything it does not
// recognise so a typo in a field name is an error rather than silence. It
// answers a body it refuses, and says whether the handler goes on.
func decodeJSON(w http.ResponseWriter, r *http.Request, dst any) bool {
	return decodeJSONUpTo(w, r, dst, maxBodyBytes)
}

func decodeJSONUpTo(w http.ResponseWriter, r *http.Request, dst any, limit int64) bool {
	r.Body = http.MaxBytesReader(w, r.Body, limit)

	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil || dec.More() {
		writeFieldErrors(w, map[string]string{"body": "could not be read as JSON"})
		return false
	}
	return true
}
