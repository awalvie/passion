package api

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
)

// send makes a request with a body and a bearer token.
func send(t *testing.T, h http.Handler, method, path, bearer, body string) *httptest.ResponseRecorder {
	t.Helper()
	r := httptest.NewRequest(method, path, strings.NewReader(body))
	if bearer != "" {
		r.Header.Set("Authorization", "Bearer "+bearer)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, r)
	return rec
}

func decodeExercise(t *testing.T, rec *httptest.ResponseRecorder) exerciseResponse {
	t.Helper()
	var got exerciseResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatalf("response: %v (%s)", err, rec.Body)
	}
	return got
}

func createExercise(t *testing.T, h http.Handler, bearer, body string) exerciseResponse {
	t.Helper()
	rec := send(t, h, http.MethodPost, "/api/v1/exercises", bearer, body)
	if rec.Code != http.StatusCreated {
		t.Fatalf("create: status %d: %s", rec.Code, rec.Body)
	}
	return decodeExercise(t, rec)
}

// insertShipped writes a shipped row directly, as the catalog loader does.
func insertShipped(t *testing.T, pool *pgxpool.Pool, name string) string {
	t.Helper()
	var id string
	err := pool.QueryRow(context.Background(),
		`INSERT INTO exercise (name, kind) VALUES ($1, 'open') RETURNING id`, name).Scan(&id)
	if err != nil {
		t.Fatalf("insert %s: %v", name, err)
	}
	return id
}

func TestCreateExercise(t *testing.T) {
	h := newTestServer(t)
	ada := signedIn(t, h, "ada@example.com")

	got := createExercise(t, h, ada, `{
		"name": "  Repeaters 7:3  ",
		"kind": "timed_reps",
		"notes": "   ",
		"tags": [" hangboard ", "", "fingers"],
		"sets": 4,
		"rep_seconds": 7,
		"rep_rest_seconds": 0,
		"sides": "sequential",
		"media": [
			{"url": "https://www.youtube.com/watch?v=abc", "thumb_url": "https://i.ytimg.com/vi/abc/0.jpg"},
			{"url": " "},
			{"thumb_url": "https://example.com/grip.jpg"}
		]
	}`)

	if got.ID == "" || got.Shipped {
		t.Fatalf("id %q, shipped %v, want an id on one of your own", got.ID, got.Shipped)
	}
	if got.Name != "Repeaters 7:3" {
		t.Fatalf("name %q, want it trimmed", got.Name)
	}
	if got.Notes != nil {
		t.Fatalf("notes %q, want a blank one stored as not set", *got.Notes)
	}
	if len(got.Tags) != 2 || got.Tags[0] != "hangboard" || got.Tags[1] != "fingers" {
		t.Fatalf("tags %q, want them trimmed and the empty one dropped", got.Tags)
	}
	if got.RepRestSeconds == nil || *got.RepRestSeconds != 0 {
		t.Fatalf("rep rest %v, want 0 kept apart from not set", got.RepRestSeconds)
	}
	if got.Reps != nil {
		t.Fatalf("reps %v, want not set", *got.Reps)
	}
	if got.Sides != "sequential" {
		t.Fatal("per side is false, want true")
	}
	if got.RetiredAt != nil {
		t.Fatal("a new exercise is retired")
	}

	// The blank entry goes, and an image with no video stays.
	if len(got.Media) != 2 || got.Media[1].URL != nil || got.Media[1].ThumbURL == nil {
		t.Fatalf("media %+v, want the clip and the image, in order", got.Media)
	}
	if *got.Media[0].URL != "https://www.youtube.com/watch?v=abc" || *got.Media[1].ThumbURL != "https://example.com/grip.jpg" {
		t.Fatalf("media %+v", got.Media)
	}
}

func TestCreateExerciseWithATarget(t *testing.T) {
	h := newTestServer(t)
	ada := signedIn(t, h, "ada@example.com")

	got := createExercise(t, h, ada, `{"name":"Hang","kind":"timed_reps","target_pct":85}`)
	if got.TargetPct == nil || *got.TargetPct != 85 {
		t.Fatalf("target %v, want 85", got.TargetPct)
	}
}

func TestCreateExerciseWithALadder(t *testing.T) {
	h := newTestServer(t)
	ada := signedIn(t, h, "ada@example.com")

	got := createExercise(t, h, ada, `{"name":"Ladder","kind":"timed_reps","sets":3,"ladder":[3,6,9]}`)
	if !slices.Equal(got.Ladder, []int{3, 6, 9}) || got.Reps == nil || *got.Reps != 3 {
		t.Fatalf("ladder %v, reps %v, want the reps taken from the ladder", got.Ladder, got.Reps)
	}

	plain := createExercise(t, h, ada, `{"name":"Hang","kind":"timed_reps","ladder":[]}`)
	if plain.Ladder != nil {
		t.Fatalf("ladder %v, want an empty one stored as not set", plain.Ladder)
	}
}

func TestExerciseKeepsItsTestMetric(t *testing.T) {
	h := newTestServer(t)
	ada := signedIn(t, h, "ada@example.com")

	got := createExercise(t, h, ada, `{"name":"Pull-ups","kind":"reps_and_sets","test":"reps"}`)
	if got.Test == nil || *got.Test != "reps" {
		t.Fatalf("test %v, want reps", got.Test)
	}
	if plain := createExercise(t, h, ada, `{"name":"Rows","kind":"reps_and_sets","test":" "}`); plain.Test != nil {
		t.Fatalf("test %v, want a blank one stored as not a test", plain.Test)
	}
	rec := send(t, h, http.MethodPost, "/api/v1/exercises", ada, `{"name":"Hang","kind":"reps_and_sets","test":"speed"}`)
	if rec.Code != http.StatusUnprocessableEntity || decodeBody(t, rec).Error.Fields["test"] == "" {
		t.Fatalf("status %d: %s, want 422 naming test", rec.Code, rec.Body)
	}
}

func TestExerciseValidation(t *testing.T) {
	h := newTestServer(t)
	ada := signedIn(t, h, "ada@example.com")

	cases := map[string]struct {
		body  string
		field string
	}{
		"no name":           {`{"name":"  ","kind":"open"}`, "name"},
		"long name":         {`{"name":"` + strings.Repeat("a", 201) + `","kind":"open"}`, "name"},
		"a NUL in the name": {`{"name":"a\u0000b","kind":"open"}`, "name"},
		"no kind":           {`{"name":"Hang"}`, "kind"},
		"unknown kind":      {`{"name":"Hang","kind":"session"}`, "kind"},
		"negative sets":     {`{"name":"Hang","kind":"open","sets":-1}`, "sets"},
		"huge duration":     {`{"name":"Hang","kind":"open","duration_seconds":3000000000}`, "duration_seconds"},
		"javascript video":  {`{"name":"Hang","kind":"open","media":[{"url":"javascript:alert(1)"}]}`, "media[0]"},
		"ftp thumbnail":     {`{"name":"Hang","kind":"open","media":[{"url":"https://a.example"},{"thumb_url":"ftp://example.com/a.jpg"}]}`, "media[1]"},
		"link with no host": {`{"name":"Hang","kind":"open","media":[{"url":"https://"}]}`, "media[0]"},
		"ladder and time":   {`{"name":"Hang","kind":"timed_reps","ladder":[3,6,9],"rep_seconds":10}`, "ladder"},
		"ladder and reps":   {`{"name":"Hang","kind":"timed_reps","ladder":[3,6,9],"reps":5}`, "reps"},
		"zero in ladder":    {`{"name":"Hang","kind":"timed_reps","ladder":[3,0,9]}`, "ladder"},
		"untimed ladder":    {`{"name":"Hang","kind":"open","ladder":[3,6,9]}`, "ladder"},
		"target of zero":    {`{"name":"Hang","kind":"timed_reps","target_pct":0}`, "target_pct"},
		"target too high":   {`{"name":"Hang","kind":"timed_reps","target_pct":151}`, "target_pct"},
		"untimed target":    {`{"name":"Hang","kind":"open","target_pct":80}`, "target_pct"},
		"old video field":   {`{"name":"Hang","kind":"open","video_url":"https://example.com"}`, "body"},
		"unknown field":     {`{"name":"Hang","kind":"open","weight_kg":10}`, "body"},
		"not json":          {`hunter2`, "body"},
	}

	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			rec := send(t, h, http.MethodPost, "/api/v1/exercises", ada, c.body)
			if rec.Code != http.StatusUnprocessableEntity {
				t.Fatalf("status %d, want 422: %s", rec.Code, rec.Body)
			}

			var body errorBody
			if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
				t.Fatalf("response: %v", err)
			}
			if _, ok := body.Error.Fields[c.field]; !ok {
				t.Fatalf("no error on %q, got %v", c.field, body.Error.Fields)
			}
		})
	}
}

func TestListExercises(t *testing.T) {
	h, pool := newTestServerWithPool(t)
	ada := signedIn(t, h, "ada@example.com")
	bob := signedIn(t, h, "bob@example.com")

	insertShipped(t, pool, "Max Hangs")
	createExercise(t, h, ada, `{"name":"Bench Press","kind":"reps_and_sets"}`)
	createExercise(t, h, bob, `{"name":"Bob's Squat","kind":"reps_and_sets"}`)
	old := createExercise(t, h, ada, `{"name":"Old Drill","kind":"open"}`)
	if rec := send(t, h, http.MethodPost, "/api/v1/exercises/"+old.ID+"/retire", ada, ""); rec.Code != http.StatusNoContent {
		t.Fatalf("retire: status %d: %s", rec.Code, rec.Body)
	}

	rec := send(t, h, http.MethodGet, "/api/v1/exercises", ada, "")
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}

	var got exerciseListResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatalf("response: %v", err)
	}
	if len(got.Exercises) != 2 {
		t.Fatalf("listed %d, want 2: %+v", len(got.Exercises), got.Exercises)
	}
	if got.Exercises[0].Name != "Bench Press" || got.Exercises[0].Shipped {
		t.Fatalf("first %+v, want your own Bench Press", got.Exercises[0])
	}
	if got.Exercises[1].Name != "Max Hangs" || !got.Exercises[1].Shipped {
		t.Fatalf("second %+v, want the shipped Max Hangs", got.Exercises[1])
	}
}

func TestPrivateExercise(t *testing.T) {
	h, pool := newTestServerWithPool(t)
	ada := signedIn(t, h, "ada@example.com")

	insertShipped(t, pool, "Max Hangs")
	createExercise(t, h, ada, `{"name":"Bench Press","kind":"reps_and_sets"}`)
	// A private catalog row is the owner's and has a slug, as the catalog loader writes it.
	_, err := pool.Exec(context.Background(),
		`INSERT INTO exercise (name, kind, owner, slug) SELECT 'Dumbbell Row', 'reps_and_sets', id, 'dumbbell_row' FROM account WHERE email = 'ada@example.com'`)
	if err != nil {
		t.Fatalf("insert: %v", err)
	}

	var got exerciseListResponse
	if err := json.Unmarshal(send(t, h, http.MethodGet, "/api/v1/exercises", ada, "").Body.Bytes(), &got); err != nil {
		t.Fatalf("response: %v", err)
	}
	private := map[string]bool{}
	for _, e := range got.Exercises {
		private[e.Name] = e.Private
	}
	if !private["Dumbbell Row"] || private["Bench Press"] || private["Max Hangs"] {
		t.Fatalf("private %v, want only the catalog row", private)
	}
}

// Empty lists must still be lists, or a client reading them breaks.
func TestEmptyListsAreNotNull(t *testing.T) {
	h := newTestServer(t)
	ada := signedIn(t, h, "ada@example.com")

	rec := send(t, h, http.MethodGet, "/api/v1/exercises", ada, "")
	if !strings.Contains(rec.Body.String(), `"exercises":[]`) {
		t.Fatalf("body %s, want an empty library", rec.Body)
	}

	rec = send(t, h, http.MethodPost, "/api/v1/exercises", ada, `{"name":"Hang","kind":"open"}`)
	if !strings.Contains(rec.Body.String(), `"tags":[]`) {
		t.Fatalf("body %s, want empty tags", rec.Body)
	}
}

func TestReadExercise(t *testing.T) {
	h, pool := newTestServerWithPool(t)
	ada := signedIn(t, h, "ada@example.com")
	bob := signedIn(t, h, "bob@example.com")

	shipped := insertShipped(t, pool, "Max Hangs")
	own := createExercise(t, h, ada, `{"name":"Bench Press","kind":"reps_and_sets"}`)
	bobs := createExercise(t, h, bob, `{"name":"Bob's Squat","kind":"reps_and_sets"}`)

	for name, want := range map[string]struct {
		id      string
		shipped bool
	}{
		"shipped": {shipped, true},
		"own":     {own.ID, false},
	} {
		t.Run(name, func(t *testing.T) {
			rec := send(t, h, http.MethodGet, "/api/v1/exercises/"+want.id, ada, "")
			if rec.Code != http.StatusOK {
				t.Fatalf("status %d: %s", rec.Code, rec.Body)
			}
			if got := decodeExercise(t, rec); got.ID != want.id || got.Shipped != want.shipped {
				t.Fatalf("id %s, shipped %v, want %s and %v", got.ID, got.Shipped, want.id, want.shipped)
			}
		})
	}

	t.Run("retired, still read", func(t *testing.T) {
		send(t, h, http.MethodPost, "/api/v1/exercises/"+own.ID+"/retire", ada, "")
		rec := send(t, h, http.MethodGet, "/api/v1/exercises/"+own.ID, ada, "")
		if rec.Code != http.StatusOK {
			t.Fatalf("status %d: %s", rec.Code, rec.Body)
		}
		if decodeExercise(t, rec).RetiredAt == nil {
			t.Fatal("retired_at is not set")
		}
	})

	for name, id := range map[string]string{"someone else's": bobs.ID, "not a uuid": "nope"} {
		t.Run(name, func(t *testing.T) {
			if rec := send(t, h, http.MethodGet, "/api/v1/exercises/"+id, ada, ""); rec.Code != http.StatusNotFound {
				t.Fatalf("status %d, want 404: %s", rec.Code, rec.Body)
			}
		})
	}
}

func TestUpdateExercise(t *testing.T) {
	h, pool := newTestServerWithPool(t)
	ada := signedIn(t, h, "ada@example.com")
	bob := signedIn(t, h, "bob@example.com")

	own := createExercise(t, h, ada, `{"name":"Bench","kind":"reps_and_sets","notes":"old"}`)
	shipped := insertShipped(t, pool, "Max Hangs")
	bobs := createExercise(t, h, bob, `{"name":"Bob's Squat","kind":"reps_and_sets"}`)

	body := `{"name":"Bench Press","kind":"reps_and_sets","sets":5,"reps":5}`

	rec := send(t, h, http.MethodPut, "/api/v1/exercises/"+own.ID, ada, body)
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d: %s", rec.Code, rec.Body)
	}
	got := decodeExercise(t, rec)
	if got.Name != "Bench Press" || got.Sets == nil || *got.Sets != 5 {
		t.Fatalf("got %+v, want the new name and 5 sets", got)
	}
	if got.Notes != nil {
		t.Fatalf("notes %q, want a field left out to be cleared", *got.Notes)
	}

	for name, id := range map[string]string{"shipped": shipped, "someone else's": bobs.ID, "not a uuid": "nope"} {
		t.Run(name, func(t *testing.T) {
			if rec := send(t, h, http.MethodPut, "/api/v1/exercises/"+id, ada, body); rec.Code != http.StatusNotFound {
				t.Fatalf("status %d, want 404: %s", rec.Code, rec.Body)
			}
		})
	}

	t.Run("a bad body", func(t *testing.T) {
		rec := send(t, h, http.MethodPut, "/api/v1/exercises/"+own.ID, ada, `{"name":"","kind":"open"}`)
		if rec.Code != http.StatusUnprocessableEntity {
			t.Fatalf("status %d, want 422: %s", rec.Code, rec.Body)
		}
	})
}

func TestRetireExercise(t *testing.T) {
	h, pool := newTestServerWithPool(t)
	ada := signedIn(t, h, "ada@example.com")
	bob := signedIn(t, h, "bob@example.com")

	own := createExercise(t, h, ada, `{"name":"Bench Press","kind":"reps_and_sets"}`)
	shipped := insertShipped(t, pool, "Max Hangs")
	bobs := createExercise(t, h, bob, `{"name":"Bob's Squat","kind":"reps_and_sets"}`)

	for i := range 2 {
		rec := send(t, h, http.MethodPost, "/api/v1/exercises/"+own.ID+"/retire", ada, "")
		if rec.Code != http.StatusNoContent {
			t.Fatalf("retire %d: status %d: %s", i+1, rec.Code, rec.Body)
		}
	}

	for name, id := range map[string]string{"shipped": shipped, "someone else's": bobs.ID, "not a uuid": "nope"} {
		t.Run(name, func(t *testing.T) {
			rec := send(t, h, http.MethodPost, "/api/v1/exercises/"+id+"/retire", ada, "")
			if rec.Code != http.StatusNotFound {
				t.Fatalf("status %d, want 404: %s", rec.Code, rec.Body)
			}
		})
	}
}

func TestExercisesNeedSignIn(t *testing.T) {
	h := newTestServer(t)
	id := "01a0bf77-d7e8-76ea-96cc-f09cbca175a3"

	for _, route := range []struct{ method, path string }{
		{http.MethodGet, "/api/v1/exercises"},
		{http.MethodPost, "/api/v1/exercises"},
		{http.MethodGet, "/api/v1/exercises/" + id},
		{http.MethodPut, "/api/v1/exercises/" + id},
		{http.MethodPost, "/api/v1/exercises/" + id + "/retire"},
	} {
		t.Run(route.method+" "+route.path, func(t *testing.T) {
			if rec := send(t, h, route.method, route.path, "", ""); rec.Code != http.StatusUnauthorized {
				t.Fatalf("status %d, want 401: %s", rec.Code, rec.Body)
			}
		})
	}
}
