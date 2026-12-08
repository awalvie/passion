# Assessments: fit with the existing model

## 1. Exercise model
- Exercise row/struct: server/db/exercise.go:16-45. Fields: name, kind, notes, source, tags[], sets, reps, set_rest_seconds, rep_seconds, rep_rest_seconds, prep_seconds, duration_seconds, per_side, ladder, media; retired_at; owner NULL = catalog.
- kind is a closed set: reps_and_sets, timed_reps, climbing, open (exercise.go:~62-67; DB CHECK in server/db/migrations/00002_exercise.sql:8-9). Unknown YAML keys stop the load (docs/CATALOG_FORMAT.md). A new kind needs a migration (CHECK), Clean(), catalog loader, client exercise.ts, and the player screens.
- Set row: run_set (migrations/00009_run_set.sql; db/run_set.go:15-24): run, step, number, exercise, reps, seconds, rep_seconds[], weight_kg numeric(6,2) (below 0 = assistance, 0 = bodyweight). No unit column; kg only.
- Sides: no column. per_side exercises log two rows per set, left then right; the client groups by `sides` (client/src/lib/progress.ts:459-471, runState.svelte.ts:409, timeline.ts:57).
- Yes: a max hang (kg + seconds), weighted pull-up (kg + reps), max pull-ups (reps), 7:3 repeaters (rep_seconds, existing catalog entry), one-arm hang (per_side, kg, seconds; untracked catalog files already exist: catalog/movements/one_arm_isometric_hang*.yaml) fit as ordinary sets. History picks the measure automatically: kg, then s, then reps (progress.ts:296-309).
- Missing:
  - "Test" marker or "max/to failure" result. Tags exist (text[]) and progress.ts:391 already uses tags (warmup etc.) to filter lifts, so a tag works without migration. A hang time to failure is just `seconds`.
  - Distance in cm (campus reach, hip mobility): no column. Workaround is reps = cm (wrong unit in charts), or a new numeric column on run_set.
  - Progression level (front lever tuck/adv tuck/...): no ordinal. Workaround: one exercise per variant (what the new one_arm_* files do), which splits history.
  - Bodyweight at the time: absent (see 2).
  - Per-test result is "best set of the session"; bestSet/lifts already do this (progress.ts:320, 411).

## 2. Bodyweight
- Not stored anywhere. account has email, display_name, timezone, grades only (db/account.go:16-26). run_set.weight_kg is added load; 0 means bodyweight, so a relative score cannot be computed. No unit setting; all kg (SetsPlayer.svelte:130 placeholder "kg"). Profile page: client/src/routes/(app)/(tabs)/profile/+page.svelte (no weight field).
- Normalising needs a dated bodyweight log (a value changes over weeks) or a snapshot on each result.

## 3. Sessions, runs, catalog
- A template is a list of blocks of steps (session_template.go, body jsonb); a run copies it into run.body (db/run_body.go:7-30) and sets go in run_set. An assessment session = a template of test exercises run through the normal player (SetsPlayer/TimerPlayer/OpenPlayer). Works today; catalog/sessions/abrahangs_one_arm.yaml is a draft of one.
- Retired: exercises/sessions are never deleted; retired_at set when the catalog file goes (server/catalog/load.go, load_test.go:51,126). Run sets keep `exercise` uuid, so history survives. History accepts ids not in the library (db/history.go:23-25).
- Catalog import: file id -> row by file_id; content Hash (catalog/read.go:182); app edit survives until file changes. Any new YAML key (e.g. `test: true`) needs loader + ExerciseFields + migration changes.
- Runs that are unfinished count in no chart (history.go:27-33).

## 4. History and charts today
- Per exercise: GET /api/v1/exercises/{id}/history (api.go:53; db/history.go:26) -> client/src/lib/ExerciseHistory.svelte (146 lines), used in the library exercise page, History pane, SetsPlayer, RecentRuns; routes history/exercise/[id].
- Progress strength view: lifts() (progress.ts:411-440) over GET /api/v1/sets (api.go:69) gives best set per session/bucket, latest, trend, change; headline() at :373; Measure kg/s/reps. Marks: setMarks :328. TrendTile for 4 weeks.
- Reusable for tests: lifts/measure/bestSet, ExerciseHistory, Chart parts. Needs added: ratio to bodyweight, per-side compare (L vs R), "test cadence" (every N weeks).

## 5. Candidate designs
(a) Flag only (smallest). Tag `test` (or `assessment`) on catalog exercises; results are normal sets in a normal session; add a "Tests" section in Progress filtering lifts() by tag.
 - Migration: none for the tag. Bodyweight needs one anyway (account.bodyweight_kg or a log table).
 - Server: none (tags already stored); maybe expose bodyweight on account (handler change -> `make openapi`).
 - Client: Tests tab in progress/+page.svelte, filter on tags; reuse Lift cards; profile weight field.
 - Risks: cm and level can't be stored; bodyweight normalisation is wrong for past results unless a weight log exists; tag typo drift.
(b) New entity (largest). `assessment` (definition: metric type, unit, direction) and `assessment_result` (assessment, date, value, bodyweight_kg, side, note).
 - Migrations: two tables, both with updated_at + touch_updated_at() trigger (00001/00002 pattern), owner FK, plus optional bodyweight.
 - Handlers: CRUD for both, list results, openapi regen; catalog loader and YAML dir (`assessments/`), CATALOG_FORMAT.md; retire semantics.
 - Client: Library-like list, record form (FormBar), detail with chart, Today prompt "due in N weeks"; new nav.
 - Risks: duplicates run/set/timer machinery, the test is not done in the player so no timer; two sources of truth with the exercise history; big surface; catalog licence rule applies to YAML.
(c) Between. Keep results as sets in runs (timer, sides, history reused), but add:
 - Migration 1: `body_weight` log (owner, local_date, kg; updated_at trigger) or run.bodyweight_kg column.
 - Migration 2: exercise.test boolean (or a tag) + `unit`/`metric` column ('kg','s','reps','cm','level') and run_set.distance_cm or generic `value numeric`; CHECK constraint update only if a new kind is added.
 - Handlers: bodyweight PUT/GET/list; Exercise fields gain test+metric; run_set field; openapi.
 - Client: Tests view in Progress (lifts() with ratio = value / bodyweight at date), "retest due" on Today, bodyweight entry in Profile and optionally at the start of an assessment run, assessment session template in catalog.
 - Risks: touching the Set shape ripples through SetFields, history, timeline, tests; offline-first run save path (openRun) must carry the new field; per-side tests need L/R compare.
