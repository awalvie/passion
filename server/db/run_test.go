package db_test

import (
	"context"
	"errors"
	"maps"
	"slices"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"passion/server/db"
	"passion/server/db/dbtest"
)

const (
	s1 = "0199c3a0-0000-7000-8000-00000000000a"
	s2 = "0199c3a0-0000-7000-8000-00000000000b"
	c1 = "0199c3a0-0000-7000-8000-00000000000c"
)

func runStep(id, exercise, name string) db.RunStep {
	return db.RunStep{ID: id, Step: step(exercise, name)}
}

func startRun(t *testing.T, ctx context.Context, pool *pgxpool.Pool, owner string, s db.RunStart) db.Run {
	t.Helper()
	s, problems := s.Clean()
	if len(problems) != 0 {
		t.Fatalf("problems %v", problems)
	}
	run, err := db.StartRun(ctx, pool, owner, s)
	if err != nil {
		t.Fatalf("start: %v", err)
	}
	return run
}

func TestStartRunFromTemplate(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	account, err := db.CreateAccount(ctx, pool, "ada@example.com", "hash", "Ada", "Pacific/Auckland")
	if err != nil {
		t.Fatal(err)
	}
	ada := account.ID

	hang := mustInsertExercise(t, pool, "", "max_hangs", "Max Hangs")
	raise := mustInsertExercise(t, pool, ada, "", "Y raises")
	tpl, err := db.CreateSessionTemplate(ctx, pool, ada, template(t, "Power", hang, raise))
	if err != nil {
		t.Fatal(err)
	}

	// 20:00 in London on New Year's Day is already the 2nd in Auckland.
	started := time.Date(2026, 1, 1, 20, 0, 0, 0, time.UTC)
	run := startRun(t, ctx, pool, ada, db.RunStart{Template: &tpl.ID, StartedAt: started})

	if run.Name != "Power" || run.Template == nil || *run.Template != tpl.ID || run.Owner != ada {
		t.Fatalf("name %q, template %v, owner %s", run.Name, run.Template, run.Owner)
	}
	if got := run.LocalDate.Format(time.DateOnly); got != "2026-01-02" || run.Timezone != "Pacific/Auckland" {
		t.Fatalf("local date %s in %s, want 2026-01-02 in Pacific/Auckland", got, run.Timezone)
	}
	if run.Plan == nil || len(run.Plan.Sections[0].Items) != 2 {
		t.Fatalf("plan %+v, want the template's body", run.Plan)
	}
	if run.FinishedAt != nil {
		t.Fatal("a new run is finished")
	}

	items := run.Body.Sections[0].Items
	hangStep, choice := items[0].Step, items[1].Choice
	if hangStep == nil || hangStep.ID == "" || hangStep.Exercise != hang || hangStep.Status != nil {
		t.Fatalf("step %+v, want Max Hangs with an id and no status", hangStep)
	}
	if choice == nil || choice.ID == "" || choice.ID == hangStep.ID || len(choice.Options) != 1 {
		t.Fatalf("choice %+v, want the offer with an id of its own", choice)
	}

	// Editing the template afterwards never reaches the run.
	edited := template(t, "Renamed", hang, raise)
	if _, err := db.UpdateSessionTemplate(ctx, pool, ada, tpl.ID, edited); err != nil {
		t.Fatal(err)
	}
	again, err := db.GetRun(ctx, pool, ada, run.ID)
	if err != nil {
		t.Fatal(err)
	}
	if again.Name != "Power" {
		t.Fatalf("name %q after the template changed, want Power", again.Name)
	}
}

func TestStartOpenRun(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")

	day := time.Date(2026, 3, 7, 0, 0, 0, 0, time.UTC)
	run := startRun(t, ctx, pool, ada, db.RunStart{Name: " Saturday ", StartedAt: time.Now(), LocalDate: &day})

	if run.Name != "Saturday" || run.Template != nil || run.Plan != nil || len(run.Body.Sections) != 0 {
		t.Fatalf("run %+v, want an empty open run named Saturday", run)
	}
	if got := run.LocalDate.Format(time.DateOnly); got != "2026-03-07" {
		t.Fatalf("local date %s, want the day the write-up names", got)
	}
}

func TestStartRunRefuses(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")
	bob := newAccount(t, pool, "bob@example.com")

	if _, problems := (db.RunStart{Name: " "}).Clean(); problems["name"] == "" {
		t.Fatalf("problems %v, want an open run to need a name", problems)
	}
	if _, problems := (db.RunStart{Template: ptr("nope")}).Clean(); problems["template"] == "" {
		t.Fatalf("problems %v, want a bad template id refused", problems)
	}

	bobs := insertSessionTemplate(t, pool, bob, "Bob's")
	_, err := db.StartRun(ctx, pool, ada, db.RunStart{Template: &bobs, StartedAt: time.Now()})
	if !errors.Is(err, db.ErrNoSessionTemplate) {
		t.Fatalf("got %v, want someone else's template refused", err)
	}
}

func TestCleanRunBody(t *testing.T) {
	bad := "stopped"
	_, problems := db.RunBody{Sections: []db.RunSection{{
		Name: "Main",
		Items: []db.RunItem{
			{Step: ptr(runStep(s1, e1, "Hang"))},
			{Step: ptr(runStep(s1, e1, "Hang again"))},
			{Step: &db.RunStep{ID: "nope", Step: step(e1, "Pull"), Status: &bad}},
			{Choice: &db.RunChoice{ID: c1, Choice: db.Choice{Name: "Shoulders"}}},
			{},
		},
	}}}.Clean()

	want := []string{
		"sections[0].items[1].step.id",
		"sections[0].items[2].step.id",
		"sections[0].items[2].step.status",
		"sections[0].items[3].choice.options",
		"sections[0].items[4]",
	}
	if got := slices.Sorted(maps.Keys(problems)); !slices.Equal(got, want) {
		t.Fatalf("problems %v, want %v", problems, want)
	}
}

func TestCleanRunFields(t *testing.T) {
	f, problems := db.RunFields{
		Name:      " Power ",
		Body:      db.RunBody{Sections: []db.RunSection{}},
		StartedAt: time.Date(2026, 3, 1, 9, 0, 0, 0, time.UTC),
		Place:     ptr(" "),
		Journal:   db.Journal{Sleep: ptr(6), RPE: ptr(10), Focus: ptr("vibes"), Setting: ptr("indoor")},
	}.Clean()

	if f.Name != "Power" || f.Place != nil {
		t.Fatalf("name %q, place %v", f.Name, f.Place)
	}
	want := []string{"focus", "sleep"}
	if got := slices.Sorted(maps.Keys(problems)); !slices.Equal(got, want) {
		t.Fatalf("problems %v, want %v", problems, want)
	}
}

func TestUpdateRun(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")
	bob := newAccount(t, pool, "bob@example.com")

	run := startRun(t, ctx, pool, ada, db.RunStart{Name: "Open", StartedAt: time.Now()})

	done := db.StepDone
	f, problems := db.RunFields{
		Name: "Open session",
		Body: db.RunBody{Sections: []db.RunSection{{
			Name: "Main",
			Items: []db.RunItem{
				{Step: &db.RunStep{ID: s1, Step: step(e1, "Hang"), Status: &done, RunNotes: ptr("right shoulder tight")}},
				{Step: ptr(runStep(s2, e2, "Pull"))},
			},
		}}},
		StartedAt: run.StartedAt,
		LocalDate: run.LocalDate,
		Place:     ptr("The Castle"),
		Journal:   db.Journal{Sleep: ptr(3), Energy: ptr(4), RPE: ptr(7), WentWell: ptr("left hand felt solid")},
	}.Clean()
	if len(problems) != 0 {
		t.Fatalf("problems %v", problems)
	}

	got, err := db.UpdateRun(ctx, pool, ada, run.ID, f)
	if err != nil {
		t.Fatalf("update: %v", err)
	}
	items := got.Body.Sections[0].Items
	if len(items) != 2 || *items[0].Step.Status != db.StepDone || *items[0].Step.RunNotes != "right shoulder tight" {
		t.Fatalf("body %+v", got.Body)
	}
	if *got.Place != "The Castle" || *got.Sleep != 3 || *got.RPE != 7 || *got.WentWell != "left hand felt solid" {
		t.Fatalf("run %+v", got)
	}

	if _, err := db.UpdateRun(ctx, pool, bob, run.ID, f); !errors.Is(err, db.ErrNoRun) {
		t.Fatalf("got %v, want someone else's run refused", err)
	}
}

func TestFinishRun(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")

	run := startRun(t, ctx, pool, ada, db.RunStart{Name: "Open", StartedAt: time.Now()})
	done := db.StepDone
	f, _ := db.RunFields{
		Name: "Open",
		Body: db.RunBody{Sections: []db.RunSection{{
			Name: "Main",
			Items: []db.RunItem{
				{Step: &db.RunStep{ID: s1, Step: step(e1, "Hang"), Status: &done}},
				{Step: ptr(runStep(s2, e2, "Mobility"))},
				{Choice: &db.RunChoice{ID: c1, Choice: db.Choice{Name: "Shoulders", Pick: 1, Options: []db.Step{step(e1, "Y raises")}}}},
			},
		}}},
		StartedAt: run.StartedAt,
		LocalDate: run.LocalDate,
	}.Clean()
	if _, err := db.UpdateRun(ctx, pool, ada, run.ID, f); err != nil {
		t.Fatal(err)
	}

	first, err := db.FinishRun(ctx, pool, ada, run.ID)
	if err != nil {
		t.Fatalf("finish: %v", err)
	}
	items := first.Body.Sections[0].Items
	if first.FinishedAt == nil || *items[0].Step.Status != db.StepDone || *items[1].Step.Status != db.StepSkipped {
		t.Fatalf("finished %v, statuses %v and %v, want done kept and the untouched step skipped",
			first.FinishedAt, *items[0].Step.Status, *items[1].Step.Status)
	}
	if items[2].Choice == nil {
		t.Fatal("the unpicked choice is gone")
	}

	second, err := db.FinishRun(ctx, pool, ada, run.ID)
	if err != nil {
		t.Fatal(err)
	}
	if !second.FinishedAt.Equal(*first.FinishedAt) {
		t.Fatalf("finishing twice moved the time from %v to %v", first.FinishedAt, second.FinishedAt)
	}

	if _, err := db.FinishRun(ctx, pool, ada, "nope"); !errors.Is(err, db.ErrNoRun) {
		t.Fatalf("got %v, want ErrNoRun", err)
	}
}

func TestListRunsOpenOnly(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")
	done := startRun(t, ctx, pool, ada, db.RunStart{Name: "Done", StartedAt: time.Now()})
	startRun(t, ctx, pool, ada, db.RunStart{Name: "Open", StartedAt: time.Now()})
	if _, err := db.FinishRun(ctx, pool, ada, done.ID); err != nil {
		t.Fatal(err)
	}

	list, err := db.ListRuns(ctx, pool, ada, true)
	if err != nil {
		t.Fatal(err)
	}
	if len(list) != 1 || list[0].Name != "Open" {
		t.Fatalf("listed %+v, want only the open run", list)
	}
}

func TestRunBodySteps(t *testing.T) {
	body := db.RunBody{Sections: []db.RunSection{
		{Items: []db.RunItem{{Step: &db.RunStep{ID: s1}}, {Choice: &db.RunChoice{ID: c1}}}},
		{Items: []db.RunItem{{Step: &db.RunStep{ID: s2}}}},
	}}
	var ids []string
	for st := range body.Steps() {
		ids = append(ids, st.ID)
	}
	if !slices.Equal(ids, []string{s1, s2}) {
		t.Fatalf("walked %v, want the steps and not the choice", ids)
	}
	for st := range body.Steps() {
		st.RunNotes = ptr("x")
	}
	if body.Sections[0].Items[0].Step.RunNotes == nil {
		t.Fatal("a step the walker yields should be the body's own")
	}
}

func TestListRuns(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")
	bob := newAccount(t, pool, "bob@example.com")

	day := func(d int) *time.Time { v := time.Date(2026, 3, d, 0, 0, 0, 0, time.UTC); return &v }
	startRun(t, ctx, pool, ada, db.RunStart{Name: "Tuesday", StartedAt: time.Now(), LocalDate: day(3)})
	startRun(t, ctx, pool, ada, db.RunStart{Name: "Thursday", StartedAt: time.Now(), LocalDate: day(5)})
	startRun(t, ctx, pool, bob, db.RunStart{Name: "Bob's", StartedAt: time.Now(), LocalDate: day(4)})

	list, err := db.ListRuns(ctx, pool, ada, false)
	if err != nil {
		t.Fatal(err)
	}
	var names []string
	for _, r := range list {
		names = append(names, r.Name)
	}
	if !slices.Equal(names, []string{"Thursday", "Tuesday"}) {
		t.Fatalf("listed %q, want Ada's, newest day first", names)
	}
	if list[0].HasJournal || list[1].HasJournal {
		t.Fatalf("listed %+v, want no journal yet", list)
	}

	f, problems := db.RunFields{
		Name:      list[1].Name,
		StartedAt: list[1].StartedAt,
		LocalDate: list[1].LocalDate,
		Journal:   db.Journal{RPE: ptr(7), Energy: ptr(4)},
	}.Clean()
	if len(problems) != 0 {
		t.Fatalf("problems %v", problems)
	}
	if _, err := db.UpdateRun(ctx, pool, ada, list[1].ID, f); err != nil {
		t.Fatal(err)
	}
	list, err = db.ListRuns(ctx, pool, ada, false)
	if err != nil {
		t.Fatal(err)
	}
	if list[0].HasJournal || !list[1].HasJournal {
		t.Fatalf("listed %+v, want only Tuesday with a journal", list)
	}
	if list[0].RPE != nil || list[0].Energy != nil || list[1].RPE == nil || *list[1].RPE != 7 || list[1].Energy == nil || *list[1].Energy != 4 {
		t.Fatalf("listed %+v, want Tuesday's rpe 7 and energy 4 only", list)
	}
}

func TestDeleteRun(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")
	bob := newAccount(t, pool, "bob@example.com")

	run := startRun(t, ctx, pool, ada, db.RunStart{Name: "Open", StartedAt: time.Now()})

	if err := db.DeleteRun(ctx, pool, bob, run.ID); !errors.Is(err, db.ErrNoRun) {
		t.Fatalf("got %v, want someone else's run refused", err)
	}
	if err := db.DeleteRun(ctx, pool, ada, run.ID); err != nil {
		t.Fatalf("delete: %v", err)
	}
	if _, err := db.GetRun(ctx, pool, ada, run.ID); !errors.Is(err, db.ErrNoRun) {
		t.Fatalf("got %v after delete, want ErrNoRun", err)
	}
}

func TestListRunsHasJournalForEveryJournalField(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")

	for name, c := range map[string]struct {
		edit func(*db.RunFields)
		want bool
	}{
		"nothing":    {func(*db.RunFields) {}, false},
		"sleep":      {func(f *db.RunFields) { f.Sleep = ptr(3) }, true},
		"energy":     {func(f *db.RunFields) { f.Energy = ptr(2) }, true},
		"rpe":        {func(f *db.RunFields) { f.RPE = ptr(9) }, true},
		"focus":      {func(f *db.RunFields) { f.Focus = ptr("technique") }, true},
		"setting":    {func(f *db.RunFields) { f.Setting = ptr("indoor") }, true},
		"went well":  {func(f *db.RunFields) { f.WentWell = ptr("Heel hooks") }, true},
		"next focus": {func(f *db.RunFields) { f.NextFocus = ptr("Rest more") }, true},
		"notes":      {func(f *db.RunFields) { f.Notes = ptr("Tweaky left finger") }, true},
		"place":      {func(f *db.RunFields) { f.Place = ptr("The Castle") }, true},
		"blank text": {func(f *db.RunFields) {
			f.WentWell, f.NextFocus, f.Notes, f.Place = ptr(" "), ptr(""), ptr("\n"), ptr("  ")
		}, false},
	} {
		t.Run(name, func(t *testing.T) {
			run := startRun(t, ctx, pool, ada, db.RunStart{Name: name, StartedAt: time.Now()})
			f, problems := db.RunFields{Name: run.Name, StartedAt: run.StartedAt, LocalDate: run.LocalDate}.Clean()
			if len(problems) != 0 {
				t.Fatalf("problems %v", problems)
			}
			c.edit(&f)
			f, problems = f.Clean()
			if len(problems) != 0 {
				t.Fatalf("problems %v", problems)
			}
			if _, err := db.UpdateRun(ctx, pool, ada, run.ID, f); err != nil {
				t.Fatal(err)
			}

			list, err := db.ListRuns(ctx, pool, ada, false)
			if err != nil {
				t.Fatal(err)
			}
			i := slices.IndexFunc(list, func(r db.RunSummary) bool { return r.ID == run.ID })
			if i < 0 {
				t.Fatalf("run %s is not listed", run.ID)
			}
			if list[i].HasJournal != c.want {
				t.Fatalf("has journal %v, want %v", list[i].HasJournal, c.want)
			}
		})
	}
}

func TestListRunsKeepsTheZoneEachRunWasDayedIn(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	account, err := db.CreateAccount(ctx, pool, "ada@example.com", "hash", "Ada", "Pacific/Auckland")
	if err != nil {
		t.Fatal(err)
	}

	// 20:00 UTC on the 1st is already the 2nd in Auckland.
	startRun(t, ctx, pool, account.ID, db.RunStart{Name: "Open", StartedAt: time.Date(2026, 1, 1, 20, 0, 0, 0, time.UTC)})

	list, err := db.ListRuns(ctx, pool, account.ID, false)
	if err != nil {
		t.Fatal(err)
	}
	if len(list) != 1 || list[0].Timezone != "Pacific/Auckland" || list[0].LocalDate.Format(time.DateOnly) != "2026-01-02" || list[0].FinishedAt != nil {
		t.Fatalf("listed %+v, want an unfinished run of 2026-01-02 in Pacific/Auckland", list)
	}
}

func TestStaleBodyDoesNotDeleteWhatAnotherDeviceLogged(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")
	run := startRun(t, ctx, pool, ada, db.RunStart{Name: "Open", StartedAt: time.Now()})

	fields := func(revision int, steps ...db.RunStep) db.RunFields {
		items := []db.RunItem{}
		for _, st := range steps {
			items = append(items, db.RunItem{Step: &st})
		}
		f, problems := db.RunFields{
			Name:      "Open",
			Body:      db.RunBody{Sections: []db.RunSection{{Name: "Main", Items: items}}},
			StartedAt: run.StartedAt,
			LocalDate: run.LocalDate,
			Revision:  &revision,
		}.Clean()
		if len(problems) != 0 {
			t.Fatalf("problems %v", problems)
		}
		return f
	}

	first, err := db.UpdateRun(ctx, pool, ada, run.ID, fields(run.Revision, runStep(s1, e1, "Hang")))
	if err != nil {
		t.Fatal(err)
	}
	// Both devices hold `first`. One adds a step and logs a set on it.
	second, err := db.UpdateRun(ctx, pool, ada, run.ID, fields(first.Revision, runStep(s1, e1, "Hang"), runStep(s2, e2, "Pull")))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := db.ReplaceSets(ctx, pool, ada, run.ID, s2, []db.SetFields{{Reps: ptr(5)}}); err != nil {
		t.Fatal(err)
	}

	// The other device still has `first`, and its body lacks the new step.
	if _, err := db.UpdateRun(ctx, pool, ada, run.ID, fields(first.Revision, runStep(s1, e1, "Hang"))); !errors.Is(err, db.ErrStaleRun) {
		t.Fatalf("got %v, want the stale body refused", err)
	}
	got, err := db.GetRun(ctx, pool, ada, run.ID)
	if err != nil {
		t.Fatal(err)
	}
	if len(got.Sets) != 1 || got.Revision != second.Revision {
		t.Fatalf("sets %+v revision %d, want the set kept and the revision %d", got.Sets, got.Revision, second.Revision)
	}
	if _, err := db.UpdateRun(ctx, pool, ada, "0199c3a0-0000-7000-8000-0000000000ff", fields(0)); !errors.Is(err, db.ErrNoRun) {
		t.Fatalf("got %v, want a missing run to stay not found", err)
	}
}

// QA: the revision check under load. Two bodies made from the same revision
// race; exactly one may win, whatever the order.
func TestUpdateRunTwoBodiesFromOneRevisionOnlyOneWins(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")
	run := startRun(t, ctx, pool, ada, db.RunStart{Name: "Open", StartedAt: time.Now()})

	body := func(name string) db.RunFields {
		rev := run.Revision
		f, problems := db.RunFields{
			Name: name, Body: db.RunBody{Sections: []db.RunSection{{Name: "Main", Items: []db.RunItem{}}}},
			StartedAt: run.StartedAt, LocalDate: run.LocalDate, Revision: &rev,
		}.Clean()
		if len(problems) != 0 {
			t.Fatalf("problems %v", problems)
		}
		return f
	}
	errs := make(chan error, 2)
	for _, name := range []string{"one", "two"} {
		go func() {
			_, err := db.UpdateRun(ctx, pool, ada, run.ID, body(name))
			errs <- err
		}()
	}
	var won, stale int
	for range 2 {
		switch err := <-errs; {
		case err == nil:
			won++
		case errors.Is(err, db.ErrStaleRun):
			stale++
		default:
			t.Fatalf("unexpected %v", err)
		}
	}
	if won != 1 || stale != 1 {
		t.Fatalf("won %d stale %d, want exactly one winner", won, stale)
	}
}

// QA: Finish bumps the revision, so a body made before the finish is stale
// and cannot rewrite the finished run's steps.
func TestStaleBodyAfterFinishIsRefused(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")
	run := startRun(t, ctx, pool, ada, db.RunStart{Name: "Open", StartedAt: time.Now()})
	finished, err := db.FinishRun(ctx, pool, ada, run.ID)
	if err != nil {
		t.Fatal(err)
	}
	if finished.Revision != run.Revision+1 {
		t.Fatalf("revision %d after finish, want %d", finished.Revision, run.Revision+1)
	}
	rev := run.Revision
	f, _ := db.RunFields{
		Name: "Open", Body: db.RunBody{Sections: []db.RunSection{{Name: "Main", Items: []db.RunItem{}}}},
		StartedAt: run.StartedAt, LocalDate: run.LocalDate, Revision: &rev,
	}.Clean()
	if _, err := db.UpdateRun(ctx, pool, ada, run.ID, f); !errors.Is(err, db.ErrStaleRun) {
		t.Fatalf("got %v, want the pre-finish body refused", err)
	}
}

// QA: a body that names no revision is the old cached client. It is accepted,
// and still bumps the revision so a newer client's copy goes stale.
func TestUpdateRunWithoutRevisionIsAcceptedAndBumps(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")
	run := startRun(t, ctx, pool, ada, db.RunStart{Name: "Open", StartedAt: time.Now()})
	f, _ := db.RunFields{
		Name: "Open", Body: db.RunBody{Sections: []db.RunSection{{Name: "Main", Items: []db.RunItem{}}}},
		StartedAt: run.StartedAt, LocalDate: run.LocalDate,
	}.Clean()
	got, err := db.UpdateRun(ctx, pool, ada, run.ID, f)
	if err != nil || got.Revision != run.Revision+1 {
		t.Fatalf("revision %d err %v, want %d", got.Revision, err, run.Revision+1)
	}
}

// QA: a revision outside int4 must be a stale write, not a server error.
func TestUpdateRunHugeRevisionIsStaleNotAnError(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")
	run := startRun(t, ctx, pool, ada, db.RunStart{Name: "Open", StartedAt: time.Now()})
	rev := 3_000_000_000
	f, _ := db.RunFields{
		Name: "Open", Body: db.RunBody{Sections: []db.RunSection{{Name: "Main", Items: []db.RunItem{}}}},
		StartedAt: run.StartedAt, LocalDate: run.LocalDate, Revision: &rev,
	}.Clean()
	if _, err := db.UpdateRun(ctx, pool, ada, run.ID, f); !errors.Is(err, db.ErrStaleRun) {
		t.Fatalf("got %v, want ErrStaleRun for an out-of-range revision", err)
	}
}
