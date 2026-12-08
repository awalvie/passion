# 1. Assessments are sets of marked exercises

Status: accepted

## Context

Climbers repeat a few benchmark tests (max hang, weighted pull-up, max pull-ups, repeaters) to follow strength. Passion can log these moves but cannot say "this was a test", and it stores no body weight, so a result as a share of body weight cannot be shown.

Other apps keep a separate assessment record. Passion already has a player with timers, sides, offline save and per-exercise history. A force gauge may come later.

## Decision

- A test result is an ordinary `run_set` row in an ordinary run. There is no assessment table and no result table.
- An exercise is a test when `exercise.test` is set. Its value is the metric: `load` (body weight plus added weight, shown as % of body weight) or `reps`. The catalog sets it with the `test` key.
- The run's copy of the step keeps `test` and the dose, so each run records the protocol it used. A changed protocol is a new catalog file with a new id.
- A test is its own exercise, apart from the training exercise of the same move.
- Body weight is `run.bodyweight_kg`, typed on the day. A result uses its run's value, or the newest earlier one. There is no weigh-in log.
- `run_set` does not change. No distance, level or source column until a shipped test or a sensor needs one.
- Passion shows a climber's own trend only. It ships no grade norms.

## Consequences

- Tests reuse the player, the offline save through `openRun`, sides and history. Unfinished runs count in no test chart, as for every chart.
- Two `ALTER TABLE` migrations and no new route.
- A result has no row of its own. Anything said about a result (a note, a grip, a sensor reading) must go on the set, the step or the run. Moving results to their own table later means a data migration.
- Tests that are not load or reps (front-lever level, reach in cm, critical force) cannot be stored until the model grows.
- Body weight is known only on days the climber types it. Passion cannot chart weight, on purpose.
- A training set never counts as a result, so test and training history of one move are separate lines.
- Grip is not stored. The climber must keep to one grip for a test's line to mean anything.
