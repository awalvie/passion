package db

import (
	"context"
	"errors"
	"fmt"
	"math"
	"net/url"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Exercise struct {
	ID     string  `db:"id"`
	Owner  *string `db:"owner"`
	Slug   *string `db:"slug"`
	FileID *string `db:"file_id"`

	LoadedHash *string `db:"loaded_hash"`

	Name   string   `db:"name"`
	Kind   string   `db:"kind"`
	Notes  *string  `db:"notes"`
	Source *string  `db:"source"`
	Tags   []string `db:"tags"`

	Sets              *int   `db:"sets"`
	Reps              *int   `db:"reps"`
	SetRestSeconds    *int   `db:"set_rest_seconds"`
	RepSeconds        *int   `db:"rep_seconds"`
	RepRestSeconds    *int   `db:"rep_rest_seconds"`
	PrepSeconds       *int   `db:"prep_seconds"`
	DurationSeconds   *int   `db:"duration_seconds"`
	Sides             string `db:"sides"`
	SideSwitchSeconds *int   `db:"side_switch_seconds"`
	Ladder            []int  `db:"ladder"`

	Test      *string `db:"test"`
	TargetPct *int    `db:"target_pct"`

	Media []Media `db:"media"`

	RetiredAt *time.Time `db:"retired_at"`
	CreatedAt time.Time  `db:"created_at"`
	UpdatedAt time.Time  `db:"updated_at"`
}

// ExerciseFields is what a person sets on an exercise of their own. The tags
// name its keys where a session template copies it into its body.
type ExerciseFields struct {
	Name   string   `json:"name"`
	Kind   string   `json:"kind"`
	Notes  *string  `json:"notes"`
	Source *string  `json:"source"`
	Tags   []string `json:"tags"`

	Sets              *int   `json:"sets"`
	Reps              *int   `json:"reps"`
	SetRestSeconds    *int   `json:"set_rest_seconds"`
	RepSeconds        *int   `json:"rep_seconds"`
	RepRestSeconds    *int   `json:"rep_rest_seconds"`
	PrepSeconds       *int   `json:"prep_seconds"`
	DurationSeconds   *int   `json:"duration_seconds"`
	Sides             string `json:"sides"`
	SideSwitchSeconds *int   `json:"side_switch_seconds"`
	Ladder            []int  `json:"ladder"`

	// Test marks an exercise whose result is followed: load or reps.
	Test *string `json:"test"`

	// TargetPct is the share of the newest max hang test, as total load, a
	// timed exercise hangs with. Nil is no target.
	TargetPct *int `json:"target_pct"`

	Media []Media `json:"media"`
}

// Media is one clip, or an image with no video. The tags name its keys in the
// jsonb column.
type Media struct {
	URL      *string `json:"url"`
	ThumbURL *string `json:"thumb_url"`
}

const maxName = 200

var exerciseKinds = map[string]bool{
	"reps_and_sets": true,
	"timed_reps":    true,
	"climbing":      true,
	"open":          true,
}

// Clean trims and checks the fields, and names each problem by its column.
// The API and the catalog loader both use it, so the same content always
// comes out the same, which the loader's hash depends on.
func (f ExerciseFields) Clean() (ExerciseFields, map[string]string) {
	problems := map[string]string{}

	f.Name = cleanName(f.Name, "name", problems)

	if !exerciseKinds[f.Kind] {
		problems["kind"] = "must be reps_and_sets, timed_reps, climbing or open"
	}

	// The table checks none of these, and a column holds at most a 32-bit int.
	for column, n := range map[string]*int{
		"sets":                f.Sets,
		"reps":                f.Reps,
		"set_rest_seconds":    f.SetRestSeconds,
		"rep_seconds":         f.RepSeconds,
		"rep_rest_seconds":    f.RepRestSeconds,
		"prep_seconds":        f.PrepSeconds,
		"duration_seconds":    f.DurationSeconds,
		"side_switch_seconds": f.SideSwitchSeconds,
	} {
		checkCount(n, column, problems)
	}

	switch f.Sides {
	case "":
		f.Sides = "none"
	case "none", "sequential", "alternate":
	default:
		problems["sides"] = "must be none, sequential or alternate"
	}

	f.Test = optional(f.Test)
	if f.Test != nil && *f.Test != "load" && *f.Test != "reps" {
		problems["test"] = "must be load or reps"
	}

	if f.TargetPct != nil {
		if f.Kind != "timed_reps" {
			problems["target_pct"] = "only a timed exercise has a target"
		} else if *f.TargetPct < 1 || *f.TargetPct > 150 {
			problems["target_pct"] = "must be between 1 and 150"
		}
	}

	f = cleanLadder(f, problems)

	f.Notes = optional(f.Notes)
	f.Source = optional(f.Source)
	media := []Media{}
	for i, m := range f.Media {
		m = Media{URL: optional(m.URL), ThumbURL: optional(m.ThumbURL)}
		if m.URL == nil && m.ThumbURL == nil {
			continue
		}
		for _, link := range []*string{m.URL, m.ThumbURL} {
			if link != nil && !isWebLink(*link) {
				problems[fmt.Sprintf("media[%d]", i)] = "must hold only http or https links"
			}
		}
		media = append(media, m)
	}
	f.Media = media
	f.Tags = cleanTags(f.Tags)

	return f, problems
}

// cleanLadder fills reps from the ladder. A ladder with rep_seconds, or with
// reps that disagree, could time the set two ways, so it is refused.
func cleanLadder(f ExerciseFields, problems map[string]string) ExerciseFields {
	if len(f.Ladder) == 0 {
		f.Ladder = nil
		return f
	}
	for _, s := range f.Ladder {
		switch {
		case s < 1:
			problems["ladder"] = "cannot hold a time under 1 second"
		case s > math.MaxInt32:
			problems["ladder"] = "is too large"
		}
	}
	switch {
	case f.Kind != "timed_reps":
		problems["ladder"] = "only goes with timed_reps"
	case f.RepSeconds != nil:
		problems["ladder"] = "cannot be set with rep_seconds"
	case f.Reps == nil:
		reps := len(f.Ladder)
		f.Reps = &reps
	case *f.Reps != len(f.Ladder):
		problems["reps"] = "must match the ladder"
	}
	return f
}

// cleanName trims a required name and records a problem under key.
func cleanName(name, key string, problems map[string]string) string {
	name = strings.TrimSpace(name)
	switch {
	case name == "":
		problems[key] = "is required"
	case utf8.RuneCountInString(name) > maxName:
		problems[key] = "is too long"
	// Postgres text cannot hold a NUL, so it would fail as a server error.
	case strings.ContainsRune(name, 0):
		problems[key] = "has a character that cannot be saved"
	}
	return name
}

// cleanTags trims each tag and drops empty ones. The result is never nil, so
// an empty list always stores and hashes the same way.
func cleanTags(tags []string) []string {
	cleaned := []string{}
	for _, tag := range tags {
		if tag = strings.TrimSpace(tag); tag != "" {
			cleaned = append(cleaned, tag)
		}
	}
	return cleaned
}

// optional trims a text field, and treats a blank one as not set, so a form
// that sends "" for an empty box stores nothing.
func optional(s *string) *string {
	if s == nil {
		return nil
	}
	trimmed := strings.TrimSpace(*s)
	if trimmed == "" {
		return nil
	}
	return &trimmed
}

// isWebLink keeps javascript: and similar links out of anything the client
// renders as an href.
func isWebLink(s string) bool {
	u, err := url.Parse(s)
	return err == nil && (u.Scheme == "http" || u.Scheme == "https") && u.Host != ""
}

// ErrNoExercise covers an exercise that does not exist and one this person
// cannot see or change.
var ErrNoExercise = errors.New("no such exercise")

func (f ExerciseFields) args() pgx.NamedArgs {
	tags := f.Tags
	if tags == nil {
		tags = []string{}
	}
	media := f.Media
	if media == nil {
		media = []Media{}
	}
	sides := f.Sides
	if sides == "" {
		sides = "none"
	}
	return pgx.NamedArgs{
		"name":                f.Name,
		"kind":                f.Kind,
		"notes":               f.Notes,
		"source":              f.Source,
		"tags":                tags,
		"sets":                f.Sets,
		"reps":                f.Reps,
		"set_rest_seconds":    f.SetRestSeconds,
		"rep_seconds":         f.RepSeconds,
		"rep_rest_seconds":    f.RepRestSeconds,
		"prep_seconds":        f.PrepSeconds,
		"duration_seconds":    f.DurationSeconds,
		"sides":               sides,
		"side_switch_seconds": f.SideSwitchSeconds,
		"ladder":              f.Ladder,
		"test":                f.Test,
		"target_pct":          f.TargetPct,
		"media":               media,
	}
}

func CreateExercise(ctx context.Context, pool *pgxpool.Pool, owner string, f ExerciseFields) (Exercise, error) {
	args := f.args()
	args["owner"] = owner

	rows, err := pool.Query(ctx, `
		INSERT INTO exercise (
			owner, name, kind, notes, source, tags,
			sets, reps, set_rest_seconds, rep_seconds, rep_rest_seconds, prep_seconds,
			duration_seconds, sides, side_switch_seconds, ladder, test, target_pct, media)
		VALUES (
			@owner, @name, @kind, @notes, @source, @tags,
			@sets, @reps, @set_rest_seconds, @rep_seconds, @rep_rest_seconds, @prep_seconds,
			@duration_seconds, @sides, @side_switch_seconds, @ladder, @test, @target_pct, @media)
		RETURNING *`, args)
	if err != nil {
		return Exercise{}, fmt.Errorf("insert exercise: %w", err)
	}
	return oneRow[Exercise](rows, ErrNoExercise, "exercise")
}

// ListExercises is the person's library: what the app ships and what they
// wrote, without anything retired.
func ListExercises(ctx context.Context, pool *pgxpool.Pool, owner string) ([]Exercise, error) {
	rows, err := pool.Query(ctx, `
		SELECT * FROM exercise
		WHERE (owner IS NULL OR owner = $1) AND retired_at IS NULL
		ORDER BY lower(name), id`, owner)
	if err != nil {
		return nil, fmt.Errorf("select exercises: %w", err)
	}

	list, err := pgx.CollectRows(rows, pgx.RowToStructByName[Exercise])
	if err != nil {
		return nil, fmt.Errorf("read exercises: %w", err)
	}
	return list, nil
}

// GetExercise finds a shipped exercise or one of the person's own. A retired
// one is still found, because it keeps working wherever it is already used.
func GetExercise(ctx context.Context, pool *pgxpool.Pool, owner, id string) (Exercise, error) {
	rows, err := pool.Query(ctx, `
		SELECT * FROM exercise
		WHERE (owner IS NULL OR owner = $1) AND id = $2`, owner, id)
	if err != nil {
		return Exercise{}, fmt.Errorf("select exercise: %w", err)
	}
	return oneRow[Exercise](rows, ErrNoExercise, "exercise")
}

// UpdateExercise changes one of the person's own exercises. A shipped one
// cannot be changed.
func UpdateExercise(ctx context.Context, pool *pgxpool.Pool, owner, id string, f ExerciseFields) (Exercise, error) {
	args := f.args()
	args["owner"] = owner
	args["id"] = id

	rows, err := pool.Query(ctx, `
		UPDATE exercise SET
			name = @name, kind = @kind, notes = @notes, source = @source, tags = @tags,
			sets = @sets, reps = @reps, set_rest_seconds = @set_rest_seconds,
			rep_seconds = @rep_seconds, rep_rest_seconds = @rep_rest_seconds,
			prep_seconds = @prep_seconds, duration_seconds = @duration_seconds,
			sides = @sides, side_switch_seconds = @side_switch_seconds, ladder = @ladder, test = @test, target_pct = @target_pct, media = @media
		WHERE id = @id AND owner = @owner
		RETURNING *`, args)
	if err != nil {
		return Exercise{}, fmt.Errorf("update exercise: %w", err)
	}
	return oneRow[Exercise](rows, ErrNoExercise, "exercise")
}

// RetireExercise takes one of the person's own exercises out of their library.
// Retiring it twice keeps the first date.
func RetireExercise(ctx context.Context, pool *pgxpool.Pool, owner, id string) error {
	return execOne(ctx, pool, ErrNoExercise, "retire exercise", `
		UPDATE exercise SET retired_at = coalesce(retired_at, now())
		WHERE owner = $1 AND id = $2`, owner, id)
}
