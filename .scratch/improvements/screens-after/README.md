# Passion screenshots, after the improvements

Taken 2026-12-03 (after midnight) on branch wayfinder/improvements. App left running on http://localhost:8090.

## Setup changes vs before
- Rebuilt with `make client`, restarted the server with the same passion.yaml. Migrations 00029-00032 applied (goose_db_version shows 32 applied; the server log does not print them).
- Reseeded with `-reset` (62 days, 3 cycles). Same script as before (shots.cjs/run.cjs with the output dir changed).
- The running app serves the normal minified build.
- Left running: a Finger Test run (started from the Library) is live. A Pull Test was finished with Max Pull-ups = 9 reps, body weight 78 kg.

## Pairs with before (same names)
All welcome/login/today/plan/cycle/cycle-new/journal/journal-new/history/history-session/history-exercise/progress-*/library-*/template-*/profile/empty-search files for phone-light, phone-dark, laptop-light, plus run, run-step1 (and run-step, run-step-2 and today-start where they got through).
Not reproduced: run-overview and run-step2..8 (see Broken). today-start fails after the first viewport because a run is already live (same as before).

## New screens (phone-light unless noted)
- phone/laptop-*-progress-strength (+ -full): Tests card (Max Pull-ups, 9 reps, first test) above Best set a session.
- run-bodyweight: Pull Test overview with the Body weight card filled (78).
- run-test-set: sets logger on Test: Max Pull-ups.
- timer-sided, timer-sided-sheet, timer-sided-sheet-split: One-Arm Isometric Hang, Added weight sheet, "Different per side" on (Left kg / Right kg).
- exercise-sides: exercise form with Sides (Both arms / Left, then right / Alternate) and Switch time.

## Not captured
- SaveStatus: could not trigger (offline edit of weight on a timer step showed no status).

## Update after the ClimbsPlayer fix
- Rebuilt with a normal minified `make client` and restarted on :8090. Hard load of a step URL works again; no page errors.
- Re-shot (phone light, phone dark, laptop light) from a fresh Lead session: run-overview, run-step1..8 (step3 is the climbing logger, step4-5 the next timer steps, later ones the section picks), climbs-send-and-next-undo (6b sent toast with Undo, "1 of 1 sent", Flash row), run-end. Every PNG opened: no error page.
- Notes: the Undo toast sits over the Focus and Note fields of the card (nothing broken). Exercise form: the "Switch time" field shows "Rep rest" as placeholder, which looks odd. Progress full-page shots show the fixed bars mid-page (screenshot artefact).
- Still not captured: SaveStatus (not triggered by an offline edit).
- The earlier ClimbsPlayer TDZ bug (`undoNote` before initialization) is fixed.

## Tests
- Client: `pnpm --dir client check`: 438 files, 0 errors, 0 warnings. `pnpm --dir client test`: 24 files, 351 tests, all passed.
- Go: `go test -p 1 ./... -count=1` on fresh DB passion_test_after: all packages ok except `passion/server/api` TestGoals (goal_test.go:43): goal Starts 2026-12-03 but the test computes today in UTC (it was 23:08 UTC on 12-02). Clock/timezone flake around local midnight, not related to this branch; should pass after 01:00 local.
