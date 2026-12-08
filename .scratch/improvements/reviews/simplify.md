# Simplify review: wayfinder/improvements (7 builders)

Report only; nothing edited. Paths under client/src unless noted.

## Remove

1. `lib/progress.ts:378-397` `pyramid` and type `Step` (and its 3 tests in `lib/progress.test.ts:164-182`, import at :39). No caller outside the test since Pyramid.svelte was deleted. Risk: none, if the Grades "pyramid in a card each" in CLAUDE.md is drawn from `gradeRows` (it is; grep shows no other user). Update CLAUDE.md wording if it still says pyramid.
2. `lib/Pill.svelte:8,34` variants `surface` and `ink`: 0 call sites use them (13 well, 2 tint; default surface is used implicitly by `<Pill class`/`href`/`onclick` calls, so keep `surface` as the default, drop only `ink`). Risk: none.
3. `lib/progress.ts` exports used only inside the file: `Span, Bucket, Sized, PerSession, PerClimb, GradeRow, Measure, setValue, SetLine` (setValue is used 7x internally and in no other file). Drop the `export` keyword on `setValue`; types are harmless. Low value, optional.
4. `lib/tests.ts:26` `TestResult` and `lib/tests.ts:150` `weeksSince`: exported, but `weeksSince` is only used by `TestsCard.svelte:46` plus `stale`; fine to keep, skip.
5. `server/catalog/read.go:60,120-122` `PerSide` yaml key kept as a fallback for `sides`. Only `server/catalog/load_test.go:102` uses it; no catalog file uses `per_side` (grep). The private catalog repo might, so confirm before removal. Risk: breaks old private catalog files. Mark as "ask".
6. Comments that restate code (CLAUDE.md: no comments unless why is non-obvious). 207 added comment lines in the diff; heaviest: `lib/runState.svelte.ts` (121 `//` lines), `lib/progress.ts` (106), `lib/timeline.ts` (32), `lib/tests.ts` (17). Clear offenders:
   - `lib/tests.ts:7` "The shape of a set from GET ...", `:27-29` and `:34` field docs on `SideResult`/`TestResult` (`// a is the left...`, `// Oldest first.`), `:127` "value is the number a result charts...", `:131` "weeksSince is whole weeks...", `:134` "stale says a test is due...", `:137` "lastBodyweight is the newest finished run's weight".
   - `lib/sideLoad.ts:3-4,7-8,17-18,24,28` name-restating headers on `SideLoad`, `lastPair`, `startLoad`, `loadOf`.
   - `lib/climbSend.ts:3-4,10` "The note an Undo toast carries for a send".
   - `lib/ExerciseHistory.svelte` "test is the metric of an exercise..." and "A load test's result in each session...".
   - `lib/runState.svelte.ts:286` "setBodyweight saves the weight..." and the many `// name does X` headers.
   Keep the ones that give a why (`lib/tests.ts` "A load test needs every planned hang held...", sideLoad "Blocks run Left first, so Right ones are odd"). Risk: none, but 207 lines is a lot of noise; a builder pass with the rule "delete the first sentence if it repeats the name" would do.
7. `lib/tests.ts`, `lib/exercise.ts` and the new tests use double quotes and 2-space indent; the rest of the client uses tabs and single quotes. Run the repo's formatter (prettier) over `lib/tests.ts`, `tests.test.ts`, `exercise.ts`, `exercise.test.ts`, `timeline.ts`. Risk: none; shrinks the diff noise.

## Inline

1. `lib/climbSend.ts` `sentNote` (one line, one caller `ClimbsPlayer.svelte`): inline `${grade ?? 'Climb'} sent` at the call site and drop its test. Risk: low. `withoutLastSend` has a real rule (draft climb); keep.
2. `lib/sideLoad.ts:16` `differed` is exported only for its own test and `startLoad`; make it local or inline (`pair[0] !== pair[1]`). Risk: none.

## Collapse (3+ copies)

1. `perSide ? 2 : 1` after the `sideCount` change: `routes/(app)/(tabs)/history/+page.svelte:297`, `routes/(app)/(tabs)/history/exercise/[id]/+page.svelte:33`, plus `lib/run.ts:180` (`exercise.sides !== 'none'` -> `perSide`) and `lib/TestsCard.svelte:26`, `lib/exercise.ts:222,261`, `lib/SidesField.svelte:34` (`sides !== 'none'`). The `perSide` boolean in `run.ts` `loadExerciseHistory` is a per_side remnant: return `sides: exercise ? sideCount(exercise) : 1` instead, then both pages pass `sides={data.sides}` and `perSide` disappears (also from `run.test.ts:165,170,171`). Risk: low; touches run.ts, run.test.ts and the two History pages (owner C files).

## Duplication across builders

1. Body-weight result math, twice: `lib/tests.ts:62-80` computes `pct`; `ExerciseHistory.svelte` rebuilds full `TestSet` objects to call `testRows` just to get the pct for a row, with a throwaway `() => sides === 2` predicate and a `[0]?` pick, then formats `L x% / R y% of body weight` in `resultText`, while `TestsCard.svelte` formats the same sides/pct display. Cheaper: add `sidedResult(...)`/text formatter in `tests.ts` once and have both call it. Risk: medium (two UIs); at least move `resultText` to `tests.ts` so TestsCard and ExerciseHistory share it. Needs a check of TestsCard for the same string before merging.
2. Body-weight look-up: server `ListSets` (`server/db/run_set.go`) resolves `bodyweight_kg`/`bodyweight_date` per set; client `lib/tests.ts:lastBodyweight` re-derives "newest finished run's weight" from `GET /runs` for the prefill, and `TestsCard.svelte:55` finds the first row with a weight. Three look-ups of "the weight in force". Only two have different purposes (prefill vs. result); leave `lastBodyweight`, but `TestsCard:55` should read from the first result of any row rather than flat-mapping all load rows. Risk: low, optional.
3. Left/right split: `lib/tests.ts:105-108` (`i % 2 ? right : left` by row parity), `lib/sideLoad.ts` `lastPair`/`loadOf` (`block % 2 === 1`), `lib/runState.svelte.ts:458` (`sideCount(step)`), `lib/timeline.ts`. Same "Left row then Right row" convention implemented in four places. Not collapsible without a new abstraction (rule: do not add); note it as a hazard, no action.
4. Prefill: `sideLoad.startLoad` (timer load, own run then last session) vs. the existing SetsPlayer prefill from last run. Different players; leave.

## Observations (do not touch without asking)

- `Page.svelte` props `narrow` (3 uses), `bottom` (2), `flush` (3): all in use. Keep.
- `Pill.svelte` `haptic` prop has 1 caller; a bare `use:tick` call is shorter than the prop plumbing but it is a design-system part. Keep.
- `lib/Offline.svelte` wraps Empty+Button: used on enough routes; keep.
- `.figure` utility and `bg-well-ground` token are used (ExerciseHistory, TrendTile, Library); no dead token found.
- Migration `00030` down-migration re-adds `per_side`; a down is normal here. Keep.
- Handoffs in `.scratch/improvements/builds.md` about `per_side` in runState/SetsPlayer/TemplateEditor/exercises/[id]: all done (grep shows no `per_side` left in client/src except `run.ts`'s `perSide`, see Collapse 1).
- `server/db/run.go` / `runState.svelte.ts`: a builder is still editing; not reviewed for dead code. Recheck after it finishes.

## Applied

Done: removed `pyramid`/`Step` and their 2 tests (progress.ts, progress.test.ts); `loadExerciseHistory` returns `sides` via `sideCount` (run.ts, run.test.ts, both History pages); `resultText` moved to tests.ts; `sentNote` and `differed` inlined (tests dropped); `TestsCard` and exercise.ts use `sideCount`; restating comments stripped in tests.ts, sideLoad.ts, climbSend.ts, ExerciseHistory, progress.ts, SidesField, BodyweightCard, TestsCard, timerStore, app.css; prettier 3 (tabs, single quote, width 120, no trailing comma, run from a temp install since the repo has none) over exercise.ts, exercise.test.ts, tests.ts, tests.test.ts.
Skipped: Pill `ink` is used (templates/[id], progress) so kept; `PerSide` kept per lead; `setValue` stays exported (test uses it); unexported-type tidy; runState.svelte.ts comments (Builder A); timeline.ts left as is (already tabs, comments explain why).
