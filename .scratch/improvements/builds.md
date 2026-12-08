# Build waves: who owns which files

Every builder reads this file first. Touch only your own files. If you need a file another builder owns, do not edit it: write the needed change under "Handoffs" at the end of this file, then carry on.

Shared rules for every builder:
- Branch `wayfinder/improvements`. No commits, no `git add`, no `git stash`, no `git checkout -- <file>`: other builders work in the same tree.
- Toolchain: `nix develop -c <cmd>` (see `.scratch/improvements/screens/README.md`).
- Go DB tests: use your own test database, `createdb passion_test_<letter>`, and set `TEST_DATABASE_URL` to it. Never use `passion` or `passion_test`.
- Do not restart, rebuild or reseed the shared app on :8090. Do not run `make client` (it rewrites `server/web/dist`). Check the client with `pnpm --dir client check` and `pnpm --dir client test` (via nix develop).
- `make openapi` is safe to run: it regenerates `swagger.json` from the whole tree.
- Migrations: use only your reserved number.
- Follow CLAUDE.md: "Style a screen", "Rules the code does not show", the docs rule, and the catalog rule. Do not edit the untracked one-arm catalog files (the owner's work in progress).

## Wave 1

### A — Data safety (backlog items 1, 2, 3, 7, 8; tickets 01, 02)
Owns: `server/db/run.go`, `server/db/run_set.go`, the run handlers in `server/api/` (run body PUT only), `client/src/lib/runState.svelte.ts`, `runState.test.ts`, `SaveStatus.svelte`, `session.ts`, `api.ts`, `client/src/routes/(app)/(tabs)/profile/+page.svelte`. Migration: `00029`.

### B — Hang timer sides (backlog item 10; ticket 08)
Owns: `client/src/lib/timeline.ts`, `timeline.test.ts`, `TimerPlayer.svelte`, `TimerFlap.svelte`, `timerStore.ts`, `StepEditor.svelte`, `exercise.ts`, `exercise.test.ts`, `ExerciseForm.svelte`, `server/db/exercise.go` and its test, the exercise and catalog loader code in `server/catalog/`, `docs/CATALOG_FORMAT.md`. Migration: `00030`.

### C — Design foundation (backlog items 22, 27, 28, plus the `figure` utility and `bg-well-ground` token)
Owns: new `client/src/lib/Pill.svelte`, `Page.svelte`, `Offline.svelte`; `client/src/tokens.css`, `client/src/app.css`, `Empty.svelte`, `Button.svelte`, and every route or component not owned by A or B. No migration.

### C is finished. Its leftover handoff files (SetsPlayer, TemplateEditor, exercises/[id], run.ts, run.test.ts) moved to B.

## Wave 2

### D — Metrics (backlog items 13, 14, 15, 17 rest days; ticket 05 with its prototype review)
Owns: `client/src/lib/progress.ts`, `progress.test.ts`, `TrendTile.svelte`, `Bars.svelte`, `Pyramid.svelte`, `Chart.svelte`, `Info.svelte`, `todayLoad.test.ts`, `historyLoad.test.ts`, the Progress route files, the Today route files, and the History route loader. No migration.

### E — Faster climb logging (backlog item 36; ticket 12)
Owns: `client/src/lib/ClimbsPlayer.svelte`, `Toast.svelte`, `notice.svelte.ts`, `grades.ts`. Not `runState.svelte.ts` (A): if a new run method is needed, write a handoff. No migration.

### A and B are finished. Their files are free unless Wave 3 names them.

## Wave 3

### G — Load per side (backlog item 11; ticket 09)
Owns: `TimerPlayer.svelte`, `TimerFlap.svelte`, `timerStore.ts`, `timeline.ts`, `SetsPlayer.svelte`, `client/src/lib/runState.svelte.ts` and `runState.test.ts` (QA may append tests there; do not delete them), `RunField.svelte`, `server/db/run_set.go`. Migration: none expected (two rows per set already carry their own weight); if one is needed, `00033`.

### F — Assessments slices 1-3 (issues/assessments-decision.md; ADR 0001)
Owns: `server/db/exercise.go`, `server/db/run.go` (bodyweight field only), sets listing handler and `GET /sets`, `server/catalog/`, `docs/CATALOG_FORMAT.md`, new catalog files `catalog/movements/test_*.yaml` and the three test sessions, `client/src/lib/exercise.ts`, `ExerciseForm.svelte`, `ExerciseHistory.svelte`, new `client/src/lib/TestsCard.svelte`. Migrations: `00031`, `00032`. The bodyweight field in the running session goes through `openRun` in runState (G owns it): write a handoff. Mounting `TestsCard` on Progress > Strength is D's file: write a handoff.

## Handoffs

<!-- builder: file, owner, the change needed -->

### From B (sides model): `per_side: boolean` is gone from the API, Exercise and Step; use `sides` ('none'|'sequential'|'alternate') and `side_switch_seconds`. `sideCount(e)` in `client/src/lib/exercise.ts` returns 1 or 2. Each file below still reads `per_side` (`pnpm check` fails until fixed):
- `client/src/lib/runState.svelte.ts` ~451: `step.per_side ? 2 : 1` -> `sideCount(step)`. Owner A. Alternate logs a Left and a Right row per set, as sequential does, so the count is still 2.
- `client/src/lib/runState.test.ts` lines 38 and 244: `per_side: false` -> `sides: 'none', side_switch_seconds: null`; `s.per_side = true` -> `s.sides = 'sequential'`. Owner A.
- `client/src/lib/SetsPlayer.svelte` 16, `client/src/lib/TemplateEditor.svelte` 352, `client/src/routes/(app)/(tabs)/(library)/exercises/[id]/+page.svelte` 188 (`saved.per_side ? 2 : 1`): use `sideCount(...)`. Owner C.
- `client/src/lib/run.ts` ~161-170: the GET /exercises/{id} type and `perSide: exercise?.per_side` -> read `sides` and set `perSide: exercise ? exercise.sides !== 'none' : false`; same in `run.test.ts` 162-171 (mock `{ sides: 'sequential' }`). Owner C.
- Run bodies already saved in the browser (offline) may still hold `per_side`; the server migration 00030 rewrote the stored ones.

- C -> A: `client/src/routes/(app)/(tabs)/profile/+page.svelte`. Wrap the page in `Page` (`$lib/Page.svelte`): replace the wrapper `flex flex-col gap-3.5 px-4 pt-2 pb-8 lg:mx-auto lg:max-w-[1280px] lg:px-8 lg:pt-3` with `<Page class="flex flex-col gap-3.5 pt-2 lg:pt-3">`. URGENT: the tabs layout no longer pads the bottom (Page does), so until this is done Profile's bottom sits under the tab bar on a phone. Also use `Pill` for any hand-typed pill.
- C -> A: `lib/SaveStatus.svelte`: its Retry and OK buttons should be `<Pill variant="well">`.
- C -> B: `lib/ExerciseForm.svelte` line ~140 "Add media": use `<Pill variant="well">` (children: Icon plus text).
- A -> B: `timerStore.ts` (backlog item 7): add `v?: number` to `Timers`; `writeTimers` stores `{ ...t, v: 1 }`; `readTimers` returns `{ rest: null }` when a stored copy has a `v` other than 1 (no `v` is the old shape and is read as is). Same rule A used for the run copy in `runState.svelte.ts`.
- B -> A: `runState.test.ts:618` expects `{"rest":{"endsAt":1}}` from `writeTimers`; it is now `{"rest":{"endsAt":1},"v":1}` (timerStore v:1 added). Update the expected string.

- D -> owner of `lib/GoalCards.svelte` (lines 42 and 45): drop `mx-4` from the link and the section. Today's `<Page>` no longer uses `flush`, so Page gives the gutter and these double it. Today's other cards already dropped theirs.

### From F (assessments slices 1-3)
- F -> D (Progress route, `client/src/routes/(app)/(tabs)/history/progress/+page.svelte`): mount `<TestsCard />` (`$lib/TestsCard.svelte`) first in the Strength view, above "Best set a session". It takes no props, loads its own data (`GET /sets?test=true`, `GET /exercises`) and renders nothing until a first test exists, so it needs no guard and no loader change. Import: `import TestsCard from '$lib/TestsCard.svelte';`. It is its own `Section`-like heading ("Tests" with an `Info`); on `lg` put it in the Strength column above the lift card.
- F did (no longer a handoff, G finished): `runState.svelte.ts` has `setBodyweight(kg)` (saves through `saveBody`), `run.ts` `toRunBody` sends `bodyweight_kg`, `BodyweightCard.svelte` is mounted on `routes/(app)/run/[id]/+page.svelte` (only when the run holds a `test: load` step). `runState.test.ts` got a test appended; `Run` and `Exercise` fixtures got `bodyweight_kg` and `test`.
- F touched `server/db/run_set.go` (ListSets: `test`, planned seconds and reps, body weight look-up, a `testsOnly` argument), listed under G in Wave 3; the change was small and G was done.
- Not built (yet): a body weight field on the session edit page in History; the live % beside the set weight in the player; "Today" retest row (slice 5).

- I -> client builder (Profile, tickets 04 and 11): server side is done, nothing wired in the client.
  - Time zone: `PUT /api/v1/accounts/me/timezone` with `{"timezone": "Europe/Oslo"}` returns the account (`accountResponse`); 422 with `fields.timezone` for a name the server does not know. Add a `Select` of zones on Profile (`Intl.supportedValuesOf('timeZone')`, current one from `/accounts/me`). Past runs and planned days do not move; say so in one line under the field. Update the cached account after saving.
  - Export: `GET /api/v1/accounts/me/export` needs the bearer header, so an `<a href>` will not work: fetch it, make a Blob, and download it as `passion-export.json` (the response also sends `Content-Disposition: attachment`). Add an Export button on Profile.
  - Password reset is CLI only (`passion resetpassword <email>`, in docs/DEPLOY.md); no client part.
  - Note: `TestGoals` in server/api fails when the UTC date differs from the account's local date (around midnight in Oslo); not caused by this work.
- F slice 4: `test_repeaters_7_3`, Endurance test session, `RepeatersHint.svelte` mounted in `TimerPlayer.svelte` (shown for a `test: reps` timed step with a rep rest). No runState change was needed.

## Wave 5 (2026-12-03)

### J — Server walkers and the open-run fetch (backlog items 38, 35 first step)
Owns: `server/db/run_body.go`, `server/db/run.go`, `server/db/run_set.go`, `server/db/session_template.go` (walkers only), the runs list handler in `server/api/`, `client/src/routes/(app)/(tabs)/+layout.ts`, `client/src/lib/api.ts` if a type is needed. No migration.

### K — Progress in one module, then journal numbers (backlog items 20, 19)
Owns: `client/src/lib/progress.ts`, `progress.test.ts`, new `client/src/lib/progressView.ts` and its test, the Progress route files (`history/progress/+page.svelte`, `+page.ts`), `TrendTile.svelte`, `Chart.svelte`, `Bars.svelte`, `Info.svelte`, `TestsCard.svelte`. No migration.

### M — Stars and a label on a climb (backlog item 40, first part; ticket 07)
Owns: `client/src/lib/ClimbsPlayer.svelte`, `climbSend.ts` and test, `client/src/lib/run.ts` (the climb type only), `server/db/climb.go`, `server/api/climb.go`, the History session page's climb editing (`routes/(app)/(tabs)/history/[id]/`), `server/db/migrations/00033_climb_label.sql`. Migration: `00033`. Not `runState.svelte.ts`: if a climb write needs a change there, write a handoff (nobody owns it in Wave 5, so the lead makes it).

### N — Target load from a tested max (backlog item 12; issues/13)
Owns: `server/db/migrations/00034_exercise_target_pct.sql`, `server/db/exercise.go` and test, `server/api/exercise.go`, `server/catalog/` and `catalog/catalog.go`, `server/cmd/catalogcheck`, `client/src/lib/exercise.ts`, `tests.ts`, `tests.test.ts`, `sideLoad.ts`, `sideLoad.test.ts`, `RepeatersHint.svelte` (rename to `TargetHint.svelte`), `TimerPlayer.svelte`, `ExerciseForm.svelte`, `StepEditor.svelte`, `BodyweightCard.svelte`, `unsaved.test.ts`, `catalog/movements/test_repeaters_7_3.yaml`, `docs/CATALOG_FORMAT.md`. Migration: `00034`.

### From M (stars and label)
- `runState.svelte.ts` needs no change: `putClimb` passes the whole fields object, so `label` travels with it. Optional tidy for its owner: `ClimbDraft` (line 50) could list `stars` and `label` (a draft already stores them at run time, typed loosely); `runState.test.ts` climb fixtures (lines ~562-610) could add `label: null`, then `label?` in `ClimbFields` (`run.ts`) can become required.

- K -> J (runs list, `server/db/run.go` ListRuns + `server/api/run.go` run summary): add `rpe` and `energy` (nullable ints, from the `run` columns) to each run in `GET /api/v1/runs`, then `make openapi`. Progress > Time reads them as `rpe?` and `energy?` on `RunSummary` (typed locally as `RatedRun` in `lib/progressView.ts`); the effort chart shows only once runs carry them. Also add `rpe?: number | null; energy?: number | null` to `RunSummary` in `lib/run.ts` (owner M/lead) and drop `RatedRun` for it.
