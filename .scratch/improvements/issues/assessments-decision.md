# Assessments: results are sets, a test is a marked exercise

Type: grilling
Status: resolved
Second opinion on the lead's design (c). Checked against the code on `wayfinder/improvements`, 2026-12-02.

## Decision

Design (c) stands, but smaller than the lead proposed. Two columns, no new table, no new set column.

1. **A test is an exercise with a metric.** `exercise.test text NULL CHECK (test IN ('load', 'reps'))`. NULL means "not a test". The one column is both the marker and the metric.
   - `load`: the result is the heaviest valid set. Total = body weight + `weight_kg`. Shown as % of body weight, with the kg beside it.
   - `reps`: the result is the most reps in one set.
2. **Body weight is a field on the run**: `run.bodyweight_kg`. No weigh-in table, no Profile field.
3. **A result is the best finished set of a test exercise in a finished run.** Any run counts. There is no "assessment run" kind.
4. **No `run_set` change.** No `distance_cm`, no `level`, no `source`.
5. **Six tests ship, not seven.** Front lever is out. Grade from ticks is already the Grades view.
6. **Own trend only.** No norms, no radar, no outside figure.

### 1. Body weight: on the run

- `PUT /api/v1/runs/{id}` already carries the run's own fields (`RunFields`, server/db/run.go:247) and the client sends it through `openRun`'s queue. A new run field is saved on the phone first for free. A weigh-in table would need its own handlers and its own offline path, or it fails at the wall with no signal.
- The value is typed on the day it is used. That is what the test protocols ask for.
- It is a snapshot. A later weigh-in never changes an old result.
- Passion does not become a weight tracker. Weight is a sore subject in climbing. We ask for it only where a result needs it, and we never chart it.
- **Look-up for a result:** the run's own `bodyweight_kg`; if empty, the newest earlier finished run that has one; never a later one. One SQL expression, used by `ListSets` and `ExerciseHistory`. With no weight at all, the result shows total-added kg only and a line asks for the weight.
- **Old results:** a finished run can be edited already, so the owner can add a weight to an old run. Nothing is back-filled.
- **Prefill:** the field in a new run shows the last value as a placeholder. It is saved only when the person confirms or types it.

### 2. Level and distance: neither

- No starter test needs `distance_cm`. Campus reach is deferred and its protocol is unconfirmed. A column with no reader is dead weight.
- A front-lever "level" needs a column, a list of level names for each exercise, and a step chart. Its evidence is weak (findings, test 11). Defer it. The core test is hanging leg raises to failure, metric `reps`.
- A `seconds` metric is not needed by the six tests either. Add it to the CHECK when a timed test arrives (bent-arm hang, bodyweight hang for beginners).

### 3. `source`: not now

- Every row written before a sensor exists is manual. `ADD COLUMN source text NOT NULL DEFAULT 'manual'` on that day is correct and loses nothing. Storing it now buys nothing.
- A force gauge gives peak force and a curve, which will not fit `weight_kg` anyway. The seam the map asks for is "results are sets of an exercise", and that is kept.

### 4. The marker: a column, defined in YAML, versioned by the run

- **Column, not tag.** Tags are free text the person edits (`cleanTags`). A typo would drop a test. And the metric must be stated: `measure()` (client/src/lib/progress.ts:305) picks kg whenever a set has weight, which is wrong for repeaters (weight is set, the result is reps) and for a max hang at body weight (weight is 0).
- **Where it lives.** YAML key `test: load|reps` on a movement -> `exercise.test`. Put it in `ExerciseFields`. `Step` embeds `ExerciseFields` (server/db/session_template.go:56), so the value is copied into `run.body` when the run starts, like `kind` and `tags`.
- **Versioning.** No version column. `ListSets` reads `kind` and `tags` from the run's own step copy (server/db/run_set.go:233). Read `test` the same way. Each run then keeps the dose and metric it was run with. Runs before the marker are not tests, which is true.
- **Rule for the catalog:** a test's edge, time, rhythm or arms never change in place. A changed protocol is a new file with a new id; the old one retires and keeps its history.
- **A test is its own exercise**, not a flag on a training one. Otherwise every training set would be a "result" and would reset "last tested".

### 5. Offline save and unfinished runs

- The `Set` shape does not change, so `cleanSet`, `SetFields`, the timeline and the set writes are untouched. This is the main reason to refuse new set columns.
- Body weight goes through `openRun` (the run body write). Never `request`.
- Tests read `GET /sets` and `GET /exercises/{id}/history`. Both already filter `finished_at IS NOT NULL`. The carried-forward weight also comes from finished runs only. So an unfinished run counts in no test chart with no new code. The live "% BW" in the player is a figure, not a chart.
- **Valid set for `load`:** logged time is at least the step's planned time. A hang dropped at 4 s is not the result.

### 6. Where Tests lives (short; pixel decides)

- A "Tests" group at the top of Progress > Strength, a card for each test: figure, change, date, the lift's line. Not a fifth view: the strip and "a laptop shows all four" stay as they are.
- Body weight: a field at the top of a run that holds a `load` test, and on the session's edit page.
- Start: the test sessions are ordinary Library sessions.
- Today: one quiet row, only after a first test, for the session tested longest ago (4 weeks or more).
- `Info` beside a % figure says how it is measured. No outside number.

### 7. Catalog

Six movements, our words, each with `test:`. Doses are facts.

| File | Style | Metric | Dose |
|---|---|---|---|
| `test_max_hang_20_mm` | timed_reps | load | 7 s, 20 mm, two arms, sets rise in load, 2-3 min rest |
| `test_one_arm_hang_20_mm` | timed_reps, per_side | load | 5 s, 20 mm, load added or taken off |
| `test_weighted_pull_up_2rm` | reps_and_sets | load | 2 strict reps, sets rise in load |
| `test_max_pull_ups` | reps_and_sets | reps | 1 set to failure |
| `test_repeaters_7_3` | timed_reps | reps | 7 s on, 3 s off to failure, at 80% of the last max-hang total |
| `test_hanging_leg_raises` | reps_and_sets | reps | 1 set to failure |

Three sessions of our own arrangement, not one battery: **Finger test** (warm-up, max hang, one-arm as a menu with `pick: 0`), **Pull test** (pull-up 2RM, max pull-ups, leg raises), **Endurance test** (repeaters, on another day).

- `source:` for 7:3 at 80% names the research it is known by, not a company.
- Do not copy the Lattice rung sheet's wording, its retest conditions as written, or the order of a paid assessment.
- **Private catalog or nowhere:** a session named after or shaped like a paid assessment; the 9c points table; Power Company, Lattice or Crimpd norm tables (nowhere); an "AnCap" style score (formula unpublished).
- Ask librarian to check the untracked `abrahangs_one_arm.yaml`: a name we made, with `source:` a real coach, may break "do not invent a name and attribute it".

## Rejected alternatives

| Alternative | Why not |
|---|---|
| (a) tag only | No metric; tag drift; repeaters and bodyweight hangs chart the wrong measure |
| (b) `assessment` + `assessment_result` tables | Second copy of run, set, timer and history; test not done in the player; two truths |
| Weigh-in table (`body_weight`) | New handlers and a second offline path; edits change old results; starts a weight tracker |
| Body weight on each set | Wrong grain; changes the Set shape |
| Body weight on Profile | One value, wrong for every old result |
| `run_set.distance_cm` | No starter test reads it |
| `run_set.level` + front lever | Column, level names and step chart for a weakly supported test |
| `source: manual\|sensor` now | The default on a later migration is exact; sensor data needs another shape |
| `test boolean` + `metric` column | Two columns that can disagree |
| Protocol version column | The run's step copy and "new file per protocol" already do it |
| Flag existing training exercises as tests | Training sets become results |
| One 6-test session | Mirrors a paid assessment's arrangement; endurance after max strength is a bad reading |
| Fifth Progress view, radar, grade norms, one cited figure | Rule churn; no norm table; the only citable figure is for 9c climbers |

## Migrations

1. `00029_exercise_test.sql`: `ALTER TABLE exercise ADD COLUMN test text NULL CHECK (test IN ('load', 'reps'))`.
2. `00030_run_bodyweight.sql`: `ALTER TABLE run ADD COLUMN bodyweight_kg numeric(5,2) NULL CHECK (bodyweight_kg BETWEEN 20 AND 400)`.

Both tables have their `touch_updated_at()` trigger already. No new table, no new dependency.

## Handlers

No new route. Run `make openapi` after each.

- Exercises (list, read, create, update): `test` in and out. `ExerciseFields.Clean` checks it.
- Session templates and runs: steps carry `test` through `ExerciseFields`; `RunBody.Clean` checks it.
- `PUT/GET /runs/{id}`, `GET /runs`: `bodyweight_kg`.
- `GET /sets`: each set gains `test` (from the step copy) and `bodyweight_kg` (looked up as in 1). New optional `test=true` to return only test sets, so Tests and the Today row can read all time cheaply.
- `GET /exercises/{id}/history`: each run gains the looked-up `bodyweight_kg`.
- Catalog loader, `catalogcheck`: the `test` key. `docs/CATALOG_FORMAT.md`: the key and the "new file per protocol" rule.

## Client screens

- `progress.ts`: `testResults()` beside `lifts()`: metric from `test`, `load` value, valid-set rule, L and R for `per_side`.
- Progress > Strength: Tests group (cards, `Info`, second side dashed).
- Run page: body-weight field when the run holds a `load` test; live % beside the set weight.
- Session edit in History: body weight.
- `ExerciseHistory`: % BW on a test's rows.
- Today: the retest row.
- Exercise form: must send `test` back unchanged on save. A control to set it comes last, if wanted.

## Build order (each slice ships)

1. **Marker + one reps test.** Migration 1, loader, `ExerciseFields`, `GET /sets` `test`, `test_max_pull_ups` and `test_hanging_leg_raises`, Pull test session, Tests group on Strength. No body weight needed.
2. **Body weight + load.** Migration 2, run field through `openRun`, look-up in `ListSets` and history, `test_max_hang_20_mm`, `test_weighted_pull_up_2rm`, Finger test session, % BW figure and `Info`, valid-set rule.
3. **One-arm hang.** `test_one_arm_hang_20_mm`, L and R on the card and chart, assisted (negative) load.
4. **Repeaters to failure.** First check that `TimerPlayer` can end a set early and log the reps done. Then `test_repeaters_7_3`, Endurance test session, a hint with 80% of the last max-hang total.
5. **Retest row on Today.** Later: a cue at a cycle's start and end; a `test` control on the exercise form; `seconds` metric.

Review after each slice: qa (handlers), pixel (screens), copy (labels), librarian (YAML), scribe (docs).

## Risks

- **% BW moves when weight moves.** Always show total kg beside it. Never chart body weight.
- **Stale carried weight.** `Info` and the row say when the weight was taken.
- **Grip is not recorded.** One exercise for both grips; the note says pick one and keep it. A switch of grip bends the line. Split into two files if it bites.
- **`test` lost on save.** The exercise form sends every field; a client that drops `test` clears it. Cover with a test.
- **Step copies.** Templates and runs hold their own copy of an exercise's fields. Check that a template made before a file gains `test` picks it up; new test files avoid it at launch.
- **To-failure sets in the timer.** Unverified (slice 4). If the timer cannot stop early, log the set in `SetsPlayer`.
- **Private catalogs** that use `test:` need the new server, as unknown keys stop the load.
- **Catalog licence.** The three sessions and six notes go through librarian before they land.
- **Reversal cost.** Once results live in `run_set`, moving to a results table means a data migration. See docs/adr/0001-assessments-as-sets.md.

## Pixel

Recommendation: a "Tests" card at the top of Progress > Strength, not a fifth view. Agrees with section 6.

1. Strength keeps its one-column body. Tests is a `Section`-titled card above "Best set a session", same `rounded-3xl` card and `list-row` rows, so nothing new to learn and the four-view strip is untouched.
2. Row = test name (bold 15) with "tested 6 weeks ago" under it as `text-xs font-semibold text-ink-2` (the cue sits here, beside the date it is about). Right: figure in `digits text-xl` ("92%" with kg small), change as the note. Chevron to the exercise history.
3. Never the 30 px sparkline of lifts: a test has 2-6 points weeks apart. Draw dots joined by a line on a time axis (gaps show), one `Dots` row, no zero line. A single result shows the dot only plus "First test".
4. One-arm hang: two figures, "L 80% / R 74%", second line dashed with small marks (existing rule).
5. Cue turns stale at 4+ weeks: the row text becomes `text-ink` bold; no colour, no lime or apricot. Matches the Today retest row.
6. `Info` beside the card title: how % BW is measured, and the weight date.
7. Phone: Tests card sits under the strip's Strength tab, first. Laptop: Strength column heads with Tests, lift card below, `lg:columns-2` inside Tests only if six rows read too tall.
8. Empty: no card at all until a first test; no placeholder rows.

## Lead

Pixel's layout is accepted, with one change: "Tested N weeks ago" does not turn bold at 4+ weeks, because the bold rule keeps bold for titles and controls. It changes from `text-ink-2` to `text-ink` instead.
