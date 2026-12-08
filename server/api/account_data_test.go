package api

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
)

func TestSetTimezoneKeepsPastRunsAndPlannedDays(t *testing.T) {
	h, pool := newTestServerWithPool(t)
	ada := signedIn(t, h, "ada@example.com")
	power := insertShippedSessionTemplate(t, pool, "Power")

	const lateRun = `{"name": "Late", "started_at": "2026-03-03T22:30:00Z"}`
	before := startRunFor(t, h, ada, lateRun)
	if before.LocalDate != "2026-03-03" || before.Timezone != "Europe/Oslo" {
		t.Fatalf("23:30 in Oslo is %s in %s, want 2026-03-03 in Europe/Oslo", before.LocalDate, before.Timezone)
	}
	plan := `{"template": "` + power + `", "local_date": "2100-01-06"}`
	if rec := send(t, h, http.MethodPost, "/api/v1/scheduled-sessions", ada, plan); rec.Code != http.StatusCreated {
		t.Fatalf("schedule: status %d: %s", rec.Code, rec.Body)
	}

	rec := send(t, h, http.MethodPut, "/api/v1/accounts/me/timezone", ada, `{"timezone": "Pacific/Auckland"}`)
	if rec.Code != http.StatusOK {
		t.Fatalf("set zone: status %d: %s", rec.Code, rec.Body)
	}
	var account accountResponse
	if err := json.Unmarshal(get(t, h, "/api/v1/accounts/me", "Bearer "+ada).Body.Bytes(), &account); err != nil {
		t.Fatal(err)
	}
	if account.Timezone != "Pacific/Auckland" {
		t.Fatalf("zone is %s", account.Timezone)
	}

	again := decodeRun(t, send(t, h, http.MethodGet, "/api/v1/runs/"+before.ID, ada, ""))
	if again.LocalDate != "2026-03-03" || again.Timezone != "Europe/Oslo" {
		t.Fatalf("the old run is now %s in %s, want it unmoved", again.LocalDate, again.Timezone)
	}
	if days := listSchedule(t, h, ada, "2100-01-06", "2100-01-06"); len(days) != 1 || days[0].LocalDate != "2100-01-06" {
		t.Fatalf("the plan is %+v, want it still on the 6th", days)
	}

	after := startRunFor(t, h, ada, lateRun)
	if after.LocalDate != "2026-03-04" || after.Timezone != "Pacific/Auckland" {
		t.Fatalf("the same moment is %s in %s, want 2026-03-04 in Pacific/Auckland", after.LocalDate, after.Timezone)
	}
}

func TestSetTimezoneRefusesWhatItDoesNotKnow(t *testing.T) {
	h := newTestServer(t)
	ada := signedIn(t, h, "ada@example.com")

	for _, body := range []string{`{"timezone": "Mars/Olympus"}`, `{"timezone": ""}`, `{"timezone": "Local"}`} {
		rec := send(t, h, http.MethodPut, "/api/v1/accounts/me/timezone", ada, body)
		if rec.Code != http.StatusUnprocessableEntity {
			t.Fatalf("%s: status %d, want 422", body, rec.Code)
		}
		if decodeBody(t, rec).Error.Fields["timezone"] == "" {
			t.Fatalf("%s: no field error: %s", body, rec.Body)
		}
	}
	if rec := send(t, h, http.MethodPut, "/api/v1/accounts/me/timezone", "", `{"timezone": "UTC"}`); rec.Code != http.StatusUnauthorized {
		t.Fatalf("signed out: status %d, want 401", rec.Code)
	}
}

func TestExportHoldsOnlyTheCallersRows(t *testing.T) {
	h, pool := newTestServerWithPool(t)
	ada := signedIn(t, h, "ada@example.com")
	bob := signedIn(t, h, "bob@example.com")
	power := insertShippedSessionTemplate(t, pool, "Power")

	for _, who := range []struct{ bearer, mark string }{{ada, "ADA"}, {bob, "BOB"}} {
		createSessionTemplate(t, h, who.bearer, `{"name": "`+who.mark+`-session", "sections": []}`)
		run := startRunFor(t, h, who.bearer, `{"name": "`+who.mark+`-run", "local_date": "2026-03-05"}`)
		body := runRequestFrom(t, run, func(b map[string]any) { b["went_well"] = who.mark + "-journal" })
		if rec := send(t, h, http.MethodPut, "/api/v1/runs/"+run.ID, who.bearer, body); rec.Code != http.StatusOK {
			t.Fatalf("put run: status %d: %s", rec.Code, rec.Body)
		}
		if rec := send(t, h, http.MethodPost, "/api/v1/scheduled-sessions", who.bearer,
			`{"template": "`+power+`", "local_date": "2100-01-06"}`); rec.Code != http.StatusCreated {
			t.Fatalf("schedule: status %d: %s", rec.Code, rec.Body)
		}
	}

	rec := send(t, h, http.MethodGet, "/api/v1/accounts/me/export", ada, "")
	if rec.Code != http.StatusOK {
		t.Fatalf("export: status %d: %s", rec.Code, rec.Body)
	}
	if !strings.Contains(rec.Header().Get("Content-Disposition"), "attachment") {
		t.Fatalf("Content-Disposition %q, want an attachment", rec.Header().Get("Content-Disposition"))
	}
	text := rec.Body.String()
	for _, mark := range []string{"ADA-session", "ADA-run", "ADA-journal"} {
		if !strings.Contains(text, mark) {
			t.Fatalf("the export lacks %s: %s", mark, text)
		}
	}
	for _, leak := range []string{"BOB", "bob@example.com", "password_hash", "token"} {
		if strings.Contains(text, leak) {
			t.Fatalf("the export holds %q: %s", leak, text)
		}
	}

	var doc map[string]json.RawMessage
	if err := json.Unmarshal(rec.Body.Bytes(), &doc); err != nil {
		t.Fatal(err)
	}
	if string(doc["version"]) != "1" {
		t.Fatalf("version %s, want 1", doc["version"])
	}
	for _, key := range []string{"account", "exercises", "session_templates", "cycles", "scheduled_sessions", "runs", "run_sets", "climbs",
		"journal", "goals", "goal_ticks", "time_off", "repeats", "centres"} {
		if _, ok := doc[key]; !ok {
			t.Fatalf("the export has no %s", key)
		}
	}
	if rec := send(t, h, http.MethodGet, "/api/v1/accounts/me/export", "", ""); rec.Code != http.StatusUnauthorized {
		t.Fatalf("signed out: status %d, want 401", rec.Code)
	}
}
