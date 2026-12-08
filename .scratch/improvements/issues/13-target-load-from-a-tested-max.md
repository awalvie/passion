# How does a hang step say "hang at N% of your max" and prefill the load?

Type: grilling
Status: resolved
Blocked by: 08 (resolved), assessments-decision (resolved)

Backlog item 12. Checked against the code on `wayfinder/improvements`, 2026-12-03.

## Question

The timer cannot say what to hang with. Ticket 08 answered that the stored max is a tested max hang, not a new concept. What is the smallest design that lets a timed hang step carry a percentage, find the right test result, and prefill the added load?

Decide:

1. **Which max.** The newest result of which `test: load` exercise, and how a training exercise is tied to it. One arm and two arms.
2. **Where the percentage lives** and how it is edited.
3. **What the player says**, in the glossary's words (total load, added load, body weight), per side, and with no test or no body weight.
4. **What is stored.**
5. **What is left out.**

What the code already gives:

- `Step` embeds `ExerciseFields` (server/db/session_template.go:56, client `template.ts:25`). A field added to `ExerciseFields` is the exercise's default, the template step's own copy and the run's record, with no further storage.
- `hangTotal()` in `client/src/lib/tests.ts` already finds "the last max hang" with no link: the newest result among timed `load` tests that are two-arm. `repeatersLoad()` takes 80% of it, and `RepeatersHint.svelte` shows it. The 80% is a constant in code, and the hint does not prefill.
- `TimerPlayer.svelte` prefills from last time through `startLoad()` (`sideLoad.ts`), and a `SideLoad` already holds a Left and a Right load.
- `GET /sets?test=true` returns each test set with the body weight it is read against. No new route is needed.
- Only two timed load tests ship: `test_max_hang_20_mm` (two arms, 7 s) and `test_one_arm_hang_20_mm` (sided, 5 s).

## Options

A. **One number on the exercise, the test found by shape.** `target_pct` in `ExerciseFields`. The max is the newest result of a timed `load` test with the same arms as the step: two-arm step, two-arm test; sided step, sided test, Left from Left and Right from Right. One column. No link to keep right. Wrong only when a second test of the same shape exists (another edge or grip), which no catalog has today.

B. **A plus an explicit link**, `max_from: <test exercise id>` in the catalog and a picker in the form. Exact, and ready for a 10 mm test. But two columns, a foreign key, a new catalog reference to check, a picker to design, and a link that breaks each time a test is replaced by a new file (the ADR's rule for a changed protocol).

C. **A typed max per exercise and side** (`max_kg`, `max_right_kg`), with the test as one way to fill it. Works with no test. But it is the new concept ticket 08 refused, two columns, a second truth beside the test result, and a number that goes stale in silence.

## Recommendation

**A.** One nullable column, the test found by shape, the percentage on the exercise and overridable on a step.

### 1. Which max

- The percentage is of **total load**, as the repeaters hint already is. Target total = `target_pct` x the test's total load. Added load = target total minus body weight. Round both to the half kilo, as `repeatersLoad()` does.
- The result used is the **newest** valid one, not the best ever. A max from a year ago is not today's max.
- **Two-arm step** (`sides: none`): newest result among timed `load` tests with `sides: none`. This is `hangTotal()` as written.
- **Sided step**: newest result among timed `load` tests that are sided. Left takes the Left result, Right the Right. If only one side has a result, there is no target.
- **No cross-shape maths.** A one-arm step never reads the two-arm test, and the reverse. Half a two-arm max is not a one-arm max.
- **Edge and grip are not matched.** Passion stores neither (ADR 0001). The line in the player names the test, so the climber sees what the number came from. The catalog sets `target_pct` only on movements that match a shipped test's edge and arms.
- **Body weight for the added load:** this run's `bodyweight_kg` if typed, else the weight the test result was read against. `BodyweightCard` also shows on a run that holds a step with `target_pct` (one condition, `BodyweightCard.svelte:9`).
- Only `timed_reps` steps in this cut. Feet-on-floor hangs get no `target_pct`: their total load is not body weight.

### 2. Where the percentage lives

- `ExerciseFields.target_pct`, `*int`, 1 to 150, timed exercises only. NULL means "no target", and the player behaves as today.
- Catalog key `target_pct: 85` on a movement. A session YAML step may override it where it can already override counts.
- Edited as one number field, "Target (% of max)", in `ExerciseForm.svelte` and `StepEditor.svelte`, shown for timed reps only. Empty clears it. A line under it: "Uses your newest max hang test with the same arms."
- The run's step copy keeps the percentage it ran with, as it keeps `test` and the dose.

### 3. What the player says

One line where `RepeatersHint` sits now (above the weight chip), `text-xs font-semibold`, numbers in the glossary's words. Copy reviews the wording.

| Case | Line | Prefill |
|---|---|---|
| Two arms | "85% of your max hang: 68 kg total load, 4 kg added" | 4 |
| Lighter than body weight | "60% of your max hang: 48 kg total load, 16 kg taken off" | -16 |
| At body weight | "…: 64 kg total load, no added load" | 0 |
| Sides differ | "85% of your one-arm max: L 6 kg / R 3.5 kg taken off" | L -6, R -3.5, "Different per side" on |
| No test result | "No max hang test yet. Load by feel." | last time, as today |
| A result but no body weight ever typed | "Add your body weight to a test session to see a target." | last time, as today |
| Offline or the load fails | nothing | last time, as today |

- **Order of prefill:** a load kept by a running timer, then one the climber set by hand (`touched`), then the target, then last time. The target beats last time, or it would never move after the first session.
- The chip and the weight sheet do not change. The target is a prefill, never a lock.
- The 80% in `repeatersLoad()` goes: `test_repeaters_7_3` gets `target_pct: 80`, and `RepeatersHint` becomes the one hint for every step with a target.

### 4. What is stored

One column. No table, no `run_set` change, no new route, no fifth dependency.

`00034_exercise_target_pct.sql`:

```sql
ALTER TABLE exercise ADD COLUMN target_pct smallint NULL CHECK (target_pct BETWEEN 1 AND 150);
```

`exercise` has its `touch_updated_at()` trigger already. Template and run bodies are JSON and take the field through `ExerciseFields`.

### 5. Not in this cut

- An explicit link (`max_from`) or a per-exercise typed max. Add the link the day a second test of one shape ships.
- Edge-size or grip scaling (a 20 mm max turned into a 10 mm target).
- Targets for `reps_and_sets` (weighted pull-ups from the 2RM test). Same field, later, in `SetsPlayer`.
- A different percentage per set, or a ramp across sets.
- Raising the target from how the last session went. The next test moves it.
- A "your max is N weeks old" warning in the player. Today's retest row covers it.
- A link from the player's "no test yet" line to the test session. Not mid-session.
- Any norm, and any coach's percentage table. The catalog's figures are ours; librarian sets them.

### Files

- Server: `server/db/migrations/00034_exercise_target_pct.sql`, `server/db/exercise.go` (struct, `Clean`, insert, update), `server/api/exercise.go`, `catalog/catalog.go`, `server/cmd/catalogcheck`, then `make openapi`.
- Client: `exercise.ts` (`target_pct` on `Exercise`), `tests.ts` (`maxFor`, `targetLoad`; drop `repeatersLoad`), `sideLoad.ts` (target in the prefill order), `RepeatersHint.svelte` renamed `TargetHint.svelte`, `TimerPlayer.svelte`, `ExerciseForm.svelte`, `StepEditor.svelte`, `BodyweightCard.svelte`.
- Catalog: `test_repeaters_7_3.yaml` (`target_pct: 80`, and its note loses "take off your body weight"), `max_hangs_20_mm_edge.yaml`, `repeaters_7_3_20_mm_edge.yaml`. Not the feet-on-floor isometric hangs.
- Docs: `docs/CATALOG_FORMAT.md` (the key), `readme.md` (the feature), `GLOSSARY.md` (**Target load**: a share of the total load of the newest max hang test).

### Tests

- Go: `Clean` refuses 0, 151 and a `target_pct` on a non-timed kind; create, read and update round-trip it; a template step and a run body keep it; the catalog loader reads the key and `catalogcheck` refuses a bad one.
- Vitest, `tests.test.ts`: `maxFor` picks the newest result, not the best; a two-arm step ignores a sided test and the reverse; a sided result with one side missing gives no max; a result with no body weight gives the "add your body weight" case.
- Vitest, `targetLoad`: half-kilo rounding; a negative added load; today's body weight beats the test's; equal sides give one load, unequal sides a Left and a Right.
- Vitest, `sideLoad.test.ts`: the order timer, hand, target, last time.
- Vitest, `unsaved.test.ts` or the form's test: a save sends `target_pct` back unchanged (the same trap as `test`).
- The line's text for each row of the table above.

### Slices, in build order

1. **Field, end to end.** Migration, `ExerciseFields`, `Clean`, loader, `catalogcheck`, openapi, client type, the number field in both forms. Nothing reads it yet. Ships alone.
2. **Two-arm target.** `maxFor` and `targetLoad`, `TargetHint` with the two-arm lines and both empty cases, the prefill order in `TimerPlayer`, `BodyweightCard`'s condition. `test_repeaters_7_3` moves to `target_pct: 80` and the constant goes.
3. **Sided target.** Left and Right from the one-arm test, the split prefill, the per-side line.
4. **Catalog and docs.** Librarian sets `target_pct` on the two 20 mm training movements and rewrites their load notes in our words; scribe and the glossary entry.

Review after each: qa (1), pixel and copy (2, 3), librarian (4), scribe (4).

### Risks

- **Wrong edge or grip.** A climber may set a target on a small-edge or two-finger hang and get a 20 mm number. The line names the test, the form's hint says which test is used, and the load is a prefill. If it bites, that is the day for `max_from`.
- **Step copies.** A session made before a movement gained `target_pct` keeps its old copy. Check how shipped sessions pick up a changed movement before slice 4; the assessments ticket has the same open risk.
- **The test's rule.** `target_pct: 80` on the repeaters test states the load it already used, so it is not a changed protocol. Librarian confirms.
- **Private catalogs** that use `target_pct` need the new server, as unknown keys stop the load.
- **The catalog's figures are unverified.** I have not checked what percentage suits a 10 s hang against a 7 s max; librarian picks, or the two training movements ship with none and the climber types one.
- **All-time read on each timed step.** `GET /sets?test=true` from 2000 runs when a step with a target opens. Small today; cache it in the run state if it shows.

## Unblocks

Backlog item 12. The numbers in the catalog's "load it lightly" notes (librarian). A later target for weighted pull-ups from the 2RM test.

## Answer

Option A as recommended: `target_pct` on the exercise (a step may override it), the max is the newest timed `load` test result with the same arms, no edge or grip matching, one migration (00034). The lead decided with Fable's design. Catalog percentages for the two 20 mm training movements are picked by librarian after slice 1 lands; `test_repeaters_7_3` keeps today's 80%. The owner's untracked one-arm movements get no `target_pct` in this cut.
