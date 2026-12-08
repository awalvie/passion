package db

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
)

// ExportVersion is bumped when a key is removed or changes meaning, so a file
// can be told from one an older server wrote.
const ExportVersion = 1

// exportTables are the keys of the document and the account's rows behind
// each. Every table is read by its owner column, which is never null on a log
// row. Exercises and sessions are only the account's own: the shipped ones
// are not its data.
var exportTables = []struct{ key, table, order string }{
	{"exercises", "exercise", "name, id"},
	{"session_templates", "session_template", "name, id"},
	{"cycles", "cycle", "id"},
	{"scheduled_sessions", "scheduled_session", "local_date, id"},
	{"repeats", "repeat", "starts, id"},
	{"runs", "run", "local_date, started_at, id"},
	{"run_sets", "run_set", "run, step, number"},
	{"climbs", "climb", "run, position, id"},
	{"journal", "journal_entry", "local_date, id"},
	{"goals", "goal", "id"},
	{"goal_spans", "goal_span", "id"},
	{"goal_ticks", "goal_tick", "goal, period_start"},
	{"time_off", "time_off", "id"},
	{"centres", "centre", "id"},
}

// Export gathers everything the account owns, as the rows are stored. It
// reads in one snapshot so the parts agree with each other.
func Export(ctx context.Context, pool *pgxpool.Pool, owner string) (map[string]any, error) {
	tx, err := pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("export: %w", err)
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`); err != nil {
		return nil, fmt.Errorf("export: %w", err)
	}

	doc := map[string]any{"version": ExportVersion}

	var account json.RawMessage
	err = tx.QueryRow(ctx, `
		SELECT jsonb_build_object('email', email, 'display_name', display_name, 'timezone', timezone,
			'boulder_grades', boulder_grades, 'route_grades', route_grades, 'created_at', created_at)
		FROM account WHERE id = $1`, owner).Scan(&account)
	if err != nil {
		return nil, fmt.Errorf("export account: %w", err)
	}
	doc["account"] = account

	for _, t := range exportTables {
		var rows json.RawMessage
		err := tx.QueryRow(ctx, `
			SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY `+t.order+`), '[]')
			FROM (SELECT * FROM `+t.table+` WHERE owner = $1) x`, owner).Scan(&rows)
		if err != nil {
			return nil, fmt.Errorf("export %s: %w", t.key, err)
		}
		doc[t.key] = rows
	}
	return doc, nil
}
