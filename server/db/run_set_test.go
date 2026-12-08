package db_test

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"slices"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"passion/server/db"
	"passion/server/db/dbtest"
)

const s3 = "0199c3a0-0000-7000-8000-00000000000d"

// runWith starts an open run whose one section holds steps.
func runWith(t *testing.T, ctx context.Context, pool *pgxpool.Pool, owner string, steps ...db.RunStep) db.Run {
	t.Helper()
	run := startRun(t, ctx, pool, owner, db.RunStart{Name: "Open", StartedAt: time.Now()})
	return putBody(t, ctx, pool, owner, run, steps...)
}

func putBody(t *testing.T, ctx context.Context, pool *pgxpool.Pool, owner string, run db.Run, steps ...db.RunStep) db.Run {
	t.Helper()
	items := []db.RunItem{}
	for _, s := range steps {
		items = append(items, db.RunItem{Step: &s})
	}
	f, problems := db.RunFields{
		Name:      run.Name,
		Body:      db.RunBody{Sections: []db.RunSection{{Name: "Main", Items: items}}},
		StartedAt: run.StartedAt,
		LocalDate: run.LocalDate,
	}.Clean()
	if len(problems) != 0 {
		t.Fatalf("problems %v", problems)
	}
	updated, err := db.UpdateRun(ctx, pool, owner, run.ID, f)
	if err != nil {
		t.Fatalf("update: %v", err)
	}
	return updated
}

func kinded(s db.RunStep, kind string) db.RunStep {
	s.Kind = kind
	return s
}

func TestReplaceSets(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")
	run := runWith(t, ctx, pool, ada, runStep(s1, e1, "Hang"), runStep(s2, e2, "Pull"))

	sets := []db.SetFields{
		{Seconds: ptr(10), WeightKG: ptr(-5.5)},
		{Seconds: ptr(10), WeightKG: ptr(0.0), RepSeconds: []int{}},
		{Reps: ptr(2), RepSeconds: []int{3, 6}},
	}
	got, err := db.ReplaceSets(ctx, pool, ada, run.ID, s1, sets)
	if err != nil {
		t.Fatalf("replace: %v", err)
	}
	if len(got) != 3 || got[0].Number != 1 || got[2].Number != 3 || got[0].Exercise != e1 {
		t.Fatalf("sets %+v, want three numbered sets of the step's exercise", got)
	}
	if *got[0].WeightKG != -5.5 || *got[1].WeightKG != 0 || got[2].WeightKG != nil {
		t.Fatalf("weights %v %v %v, want assistance, bodyweight and none kept apart",
			*got[0].WeightKG, *got[1].WeightKG, got[2].WeightKG)
	}
	if got[1].RepSeconds != nil || got[2].Seconds != nil || !slices.Equal(got[2].RepSeconds, []int{3, 6}) {
		t.Fatalf("rep seconds %v and %v, want none on a plain set and each rep's on a ladder set",
			got[1].RepSeconds, got[2].RepSeconds)
	}

	read, err := db.GetRun(ctx, pool, ada, run.ID)
	if err != nil {
		t.Fatal(err)
	}
	if st := read.Body.Sections[0].Items[0].Step.Status; st == nil || *st != db.StepDone {
		t.Fatalf("status %v, want a step with sets done", st)
	}
	if len(read.Sets) != 3 {
		t.Fatalf("the run reads %d sets, want 3", len(read.Sets))
	}

	// A retry writes the same rows, and a shorter list drops the rest.
	for range 2 {
		if got, err = db.ReplaceSets(ctx, pool, ada, run.ID, s1, sets[:2]); err != nil {
			t.Fatal(err)
		}
	}
	if len(got) != 2 {
		t.Fatalf("%d sets after two writes of two, want 2", len(got))
	}
}

func TestReplaceSetsRefuses(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")
	bob := newAccount(t, pool, "bob@example.com")

	skipped := db.StepSkipped
	skip := runStep(s2, e2, "Mobility")
	skip.Status = &skipped
	run := runWith(t, ctx, pool, ada, runStep(s1, e1, "Hang"), skip, kinded(runStep(s3, e2, "Bouldering"), "climbing"))
	one := []db.SetFields{{Reps: ptr(5)}}

	var problem db.StepProblem
	for name, c := range map[string]struct {
		owner, step string
		want        func(error) bool
	}{
		"a step it does not hold": {ada, c1, func(err error) bool { return errors.Is(err, db.ErrNoStep) }},
		"a skipped step":          {ada, s2, func(err error) bool { return errors.As(err, &problem) }},
		"a climbing step":         {ada, s3, func(err error) bool { return errors.As(err, &problem) }},
		"someone else's run":      {bob, s1, func(err error) bool { return errors.Is(err, db.ErrNoRun) }},
	} {
		t.Run(name, func(t *testing.T) {
			if _, err := db.ReplaceSets(ctx, pool, c.owner, run.ID, c.step, one); !c.want(err) {
				t.Fatalf("got %v", err)
			}
		})
	}
}

func TestUpdateRunDropsSetsOfStepsItNoLongerKeeps(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")
	run := runWith(t, ctx, pool, ada, runStep(s1, e1, "Hang"), runStep(s2, e2, "Pull"), runStep(s3, e1, "Row"))
	for _, step := range []string{s1, s2, s3} {
		if _, err := db.ReplaceSets(ctx, pool, ada, run.ID, step, []db.SetFields{{Reps: ptr(5)}}); err != nil {
			t.Fatal(err)
		}
	}
	run, err := db.GetRun(ctx, pool, ada, run.ID)
	if err != nil {
		t.Fatal(err)
	}

	// Keep s1, skip s2, and point s3 at another exercise.
	skipped := db.StepSkipped
	items := run.Body.Sections[0].Items
	hang, pull, row := *items[0].Step, *items[1].Step, *items[2].Step
	pull.Status = &skipped
	row.Exercise = e2
	got := putBody(t, ctx, pool, ada, run, hang, pull, row)

	var steps []string
	for _, s := range got.Sets {
		steps = append(steps, s.Step)
	}
	if !slices.Equal(steps, []string{s1}) {
		t.Fatalf("sets remain on %v, want only the kept step's", steps)
	}
}

// A step that now logs climbs keeps no sets, as a step that now logs sets
// keeps no climbs. ReplaceSets refuses a climbing step, so nothing could clear
// the sets left behind.
func TestUpdateRunDropsSetsOfAStepThatNowLogsClimbs(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")
	run := runWith(t, ctx, pool, ada, runStep(s1, e1, "Hang"))
	if _, err := db.ReplaceSets(ctx, pool, ada, run.ID, s1, []db.SetFields{{Reps: ptr(5)}}); err != nil {
		t.Fatal(err)
	}
	run, err := db.GetRun(ctx, pool, ada, run.ID)
	if err != nil {
		t.Fatal(err)
	}

	got := putBody(t, ctx, pool, ada, run, kinded(*run.Body.Sections[0].Items[0].Step, "climbing"))
	if len(got.Sets) != 0 {
		t.Fatalf("sets %+v remain on a step that now logs climbs, want none", got.Sets)
	}
}

// Deleting a run takes everything logged in it.
func TestDeleteRunTakesItsSetsAndClimbs(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")
	run := runWith(t, ctx, pool, ada, runStep(s1, e1, "Hang"), kinded(runStep(s2, e2, "Bouldering"), "climbing"))
	if _, err := db.ReplaceSets(ctx, pool, ada, run.ID, s1, []db.SetFields{{Reps: ptr(5)}}); err != nil {
		t.Fatal(err)
	}
	if _, err := db.PutClimb(ctx, pool, ada, run.ID, c1, climb(t, boulder(s2, "6a"))); err != nil {
		t.Fatal(err)
	}

	if err := db.DeleteRun(ctx, pool, ada, run.ID); err != nil {
		t.Fatal(err)
	}
	var sets, climbs int
	if err := pool.QueryRow(ctx, `SELECT (SELECT count(*) FROM run_set), (SELECT count(*) FROM climb)`).Scan(&sets, &climbs); err != nil {
		t.Fatal(err)
	}
	if sets != 0 || climbs != 0 {
		t.Fatalf("%d sets and %d climbs outlive their run, want none", sets, climbs)
	}
}

// A step with sets but no status was reached. Skipping it on finish would let
// the next body write drop its sets.
func TestFinishRunKeepsLoggedStepsDone(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")
	run := runWith(t, ctx, pool, ada, runStep(s1, e1, "Hang"))
	if _, err := db.ReplaceSets(ctx, pool, ada, run.ID, s1, []db.SetFields{{Seconds: ptr(10)}}); err != nil {
		t.Fatal(err)
	}
	run = putBody(t, ctx, pool, ada, run, runStep(s1, e1, "Hang"))

	finished, err := db.FinishRun(ctx, pool, ada, run.ID)
	if err != nil {
		t.Fatal(err)
	}
	if st := finished.Body.Sections[0].Items[0].Step.Status; st == nil || *st != db.StepDone {
		t.Fatalf("status %v, want a step with sets done", st)
	}
	if len(finished.Sets) != 1 {
		t.Fatalf("%d sets after the finish, want 1", len(finished.Sets))
	}
}

func TestCheckSets(t *testing.T) {
	problems := db.CheckSets([]db.SetFields{
		{Reps: ptr(-1)},
		{WeightKG: ptr(12000.0)},
		{Seconds: ptr(10)},
		{Reps: ptr(3), RepSeconds: []int{3, 6, 9}},
		{Seconds: ptr(9), RepSeconds: []int{3, 6, 9}},
		{RepSeconds: []int{3, -6}},
	})
	want := []string{"sets[0].reps", "sets[1].weight_kg", "sets[4].rep_seconds", "sets[5].rep_seconds"}
	if got := slices.Sorted(maps.Keys(problems)); !slices.Equal(got, want) {
		t.Fatalf("problems %v, want %v", problems, want)
	}
}

func TestListSets(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")
	bob := newAccount(t, pool, "bob@example.com")

	hang := kinded(runStep(s1, e1, "Max hangs"), "reps_and_sets")
	hang.Tags = []string{"fingers"}
	loggedOn := func(owner, day string, finish bool, kg float64) db.Run {
		t.Helper()
		d, err := time.Parse(time.DateOnly, day)
		if err != nil {
			t.Fatal(err)
		}
		run := startRun(t, ctx, pool, owner, db.RunStart{Name: "Open", StartedAt: time.Now(), LocalDate: &d})
		run = putBody(t, ctx, pool, owner, run, hang)
		if _, err := db.ReplaceSets(ctx, pool, owner, run.ID, s1, []db.SetFields{{Seconds: ptr(10), WeightKG: ptr(kg)}, {Seconds: ptr(10)}}); err != nil {
			t.Fatal(err)
		}
		if finish {
			if _, err := db.FinishRun(ctx, pool, owner, run.ID); err != nil {
				t.Fatal(err)
			}
		}
		return run
	}
	loggedOn(ada, "2026-03-06", true, 1)
	first := loggedOn(ada, "2026-03-07", true, 2)
	loggedOn(ada, "2026-03-08", true, 3)
	loggedOn(ada, "2026-03-08", false, 4)
	loggedOn(ada, "2026-03-09", true, 5)
	loggedOn(bob, "2026-03-07", true, 6)

	from, _ := time.Parse(time.DateOnly, "2026-03-07")
	to, _ := time.Parse(time.DateOnly, "2026-03-08")
	list, err := db.ListSets(ctx, pool, ada, from, to, false)
	if err != nil {
		t.Fatal(err)
	}
	var kg []float64
	for _, s := range list {
		if s.WeightKG != nil {
			kg = append(kg, *s.WeightKG)
		}
	}
	if len(list) != 4 || !slices.Equal(kg, []float64{2, 3}) {
		t.Fatalf("sets %+v, want ada's finished ones from the 7th to the 8th, in order", list)
	}
	s := list[0]
	if s.Run != first.ID || s.LocalDate.Format(time.DateOnly) != "2026-03-07" || s.Number != 1 || s.Exercise != e1 {
		t.Fatalf("set %+v, want its run, day, number and exercise", s)
	}
	if s.Name != "Max hangs" || s.Kind != "reps_and_sets" || !slices.Equal(s.Tags, []string{"fingers"}) {
		t.Fatalf("set %+v, want the step's name, kind and tags", s)
	}
}

func TestListSetsNamesATestAndCanKeepOnlyTests(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")

	hang := kinded(runStep(s1, e1, "Max pull-ups"), "reps_and_sets")
	hang.Test = ptr("reps")
	plain := kinded(runStep(s2, e2, "Rows"), "reps_and_sets")
	d, _ := time.Parse(time.DateOnly, "2026-03-07")
	run := startRun(t, ctx, pool, ada, db.RunStart{Name: "Open", StartedAt: time.Now(), LocalDate: &d})
	run = putBody(t, ctx, pool, ada, run, hang, plain)
	for _, step := range []string{s1, s2} {
		if _, err := db.ReplaceSets(ctx, pool, ada, run.ID, step, []db.SetFields{{Reps: ptr(9)}}); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := db.FinishRun(ctx, pool, ada, run.ID); err != nil {
		t.Fatal(err)
	}

	all, err := db.ListSets(ctx, pool, ada, d, d, false)
	if err != nil || len(all) != 2 || all[0].Test == nil || *all[0].Test != "reps" || all[1].Test != nil {
		t.Fatalf("sets %+v, %v, want the test named on the first and none on the second", all, err)
	}
	only, err := db.ListSets(ctx, pool, ada, d, d, true)
	if err != nil || len(only) != 1 || only[0].Name != "Max pull-ups" {
		t.Fatalf("sets %+v, %v, want only the test's", only, err)
	}
}

func TestResultsReadTheRunsOwnWeightThenTheNewestEarlierOne(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.Pool(t)
	ada := newAccount(t, pool, "ada@example.com")

	hang := kinded(runStep(s1, e1, "Max hang"), "timed_reps")
	hang.Test = ptr("load")
	hang.RepSeconds = ptr(7)
	day := func(d string) time.Time {
		t.Helper()
		v, err := time.Parse(time.DateOnly, d)
		if err != nil {
			t.Fatal(err)
		}
		return v
	}
	logged := func(d string, kg *float64, finish bool) {
		t.Helper()
		ld := day(d)
		run := startRun(t, ctx, pool, ada, db.RunStart{Name: "Open", StartedAt: time.Now(), LocalDate: &ld})
		run = putBody(t, ctx, pool, ada, run, hang)
		f, problems := db.RunFields{Name: run.Name, Body: run.Body, StartedAt: run.StartedAt, LocalDate: run.LocalDate, BodyweightKG: kg}.Clean()
		if len(problems) != 0 {
			t.Fatalf("problems %v", problems)
		}
		if _, err := db.UpdateRun(ctx, pool, ada, run.ID, f); err != nil {
			t.Fatal(err)
		}
		if _, err := db.ReplaceSets(ctx, pool, ada, run.ID, s1, []db.SetFields{{Seconds: ptr(7), WeightKG: ptr(20.0)}}); err != nil {
			t.Fatal(err)
		}
		if finish {
			if _, err := db.FinishRun(ctx, pool, ada, run.ID); err != nil {
				t.Fatal(err)
			}
		}
	}
	logged("2026-03-01", nil, true)
	logged("2026-03-02", ptr(70.0), true)
	logged("2026-03-03", ptr(99.0), false)
	logged("2026-03-04", nil, true)
	logged("2026-03-05", ptr(72.5), true)

	list, err := db.ListSets(ctx, pool, ada, day("2026-03-01"), day("2026-03-05"), true)
	if err != nil {
		t.Fatal(err)
	}
	var got []string
	for _, s := range list {
		w := "none"
		if s.BodyweightKG != nil {
			w = fmt.Sprintf("%.1f on %s", *s.BodyweightKG, s.BodyweightDate.Format(time.DateOnly))
		}
		got = append(got, w)
	}
	want := []string{"none", "70.0 on 2026-03-02", "70.0 on 2026-03-02", "72.5 on 2026-03-05"}
	if !slices.Equal(got, want) {
		t.Fatalf("weights %v, want %v: none before the first, the run's own, the newest earlier finished one, and never a later one", got, want)
	}

	history, err := db.ExerciseHistory(ctx, pool, ada, e1)
	if err != nil || len(history) != 4 || history[0].BodyweightKG == nil || *history[0].BodyweightKG != 72.5 || history[3].BodyweightKG != nil || history[0].PlannedSeconds == nil || *history[0].PlannedSeconds != 7 {
		t.Fatalf("history %+v, %v, want the same look-up, newest first, and the step's planned hang", history, err)
	}
}

func TestRunRefusesAnImpossibleBodyweight(t *testing.T) {
	_, problems := db.RunFields{Name: "Open", StartedAt: time.Now(), BodyweightKG: ptr(5.0)}.Clean()
	if problems["bodyweight_kg"] == "" {
		t.Fatalf("problems %v, want bodyweight_kg named", problems)
	}
}
