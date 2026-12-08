package db

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// HistoryRun is one finished run that logged an exercise, with what was
// logged for it.
type HistoryRun struct {
	Run       string    `db:"id"`
	Name      string    `db:"name"`
	LocalDate time.Time `db:"local_date"`
	Bodyweight

	// What the run's step for the exercise planned: seconds a hang and reps a
	// set. A result is told from a set cut short by them.
	PlannedSeconds *int    `db:"planned_seconds"`
	PlannedReps    *int    `db:"planned_reps"`
	Sets           []Set   `db:"-"`
	Climbs         []Climb `db:"-"`
}

// ExerciseHistory is every finished run that logged the exercise, newest day
// first. An unfinished run counts for nothing, and a skipped step keeps no
// rows. The id need not be in the library: a step typed into a run has an id
// of its own, and its history is its own.
func ExerciseHistory(ctx context.Context, pool *pgxpool.Pool, owner, exercise string) ([]HistoryRun, error) {
	exercise, ok := cleanID(exercise)
	if !ok {
		return nil, ErrNoExercise
	}

	rows, err := pool.Query(ctx, `
		SELECT r.id, r.name, r.local_date, bw.kg AS bodyweight_kg, bw.day AS bodyweight_date,
			pl.seconds AS planned_seconds, pl.reps AS planned_reps FROM run r
		`+bodyweightJoin+`
		LEFT JOIN LATERAL (
			SELECT (item->'step'->>'rep_seconds')::int AS seconds, (item->'step'->>'reps')::int AS reps
			FROM jsonb_array_elements(r.body->'sections') section, jsonb_array_elements(section->'items') item
			WHERE item->'step'->>'exercise' = $2::uuid::text
			LIMIT 1
		) pl ON true
		WHERE r.owner = $1 AND r.finished_at IS NOT NULL AND (
			EXISTS (SELECT 1 FROM run_set s WHERE s.run = r.id AND s.exercise = $2)
			OR EXISTS (SELECT 1 FROM climb c WHERE c.run = r.id AND c.exercise = $2))
		ORDER BY r.local_date DESC, r.started_at DESC, r.id DESC`, owner, exercise)
	if err != nil {
		return nil, fmt.Errorf("select history runs: %w", err)
	}
	runs, err := pgx.CollectRows(rows, pgx.RowToStructByName[HistoryRun])
	if err != nil {
		return nil, fmt.Errorf("read history runs: %w", err)
	}
	ids := make([]string, 0, len(runs))
	byID := make(map[string]*HistoryRun, len(runs))
	for i := range runs {
		ids = append(ids, runs[i].Run)
		byID[runs[i].Run] = &runs[i]
	}

	rows, err = pool.Query(ctx, `
		SELECT run::text, step, number, exercise, reps, seconds, rep_seconds, weight_kg FROM run_set
		WHERE owner = $1 AND exercise = $2 AND run = ANY($3::uuid[])
		ORDER BY step, number`, owner, exercise, ids)
	if err != nil {
		return nil, fmt.Errorf("select history sets: %w", err)
	}
	type setOfRun struct {
		Run string `db:"run"`
		Set
	}
	sets, err := pgx.CollectRows(rows, pgx.RowToStructByName[setOfRun])
	if err != nil {
		return nil, fmt.Errorf("read history sets: %w", err)
	}
	for _, s := range sets {
		byID[s.Run].Sets = append(byID[s.Run].Sets, s.Set)
	}

	rows, err = pool.Query(ctx, `
		SELECT run::text, `+climbColumns+` FROM climb
		WHERE owner = $1 AND exercise = $2 AND run = ANY($3::uuid[])
		ORDER BY position, created_at, id`, owner, exercise, ids)
	if err != nil {
		return nil, fmt.Errorf("select history climbs: %w", err)
	}
	type climbOfRun struct {
		Run string `db:"run"`
		Climb
	}
	climbs, err := pgx.CollectRows(rows, pgx.RowToStructByName[climbOfRun])
	if err != nil {
		return nil, fmt.Errorf("read history climbs: %w", err)
	}
	for _, c := range climbs {
		byID[c.Run].Climbs = append(byID[c.Run].Climbs, c.Climb)
	}
	return runs, nil
}
