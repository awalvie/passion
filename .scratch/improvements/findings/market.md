# Market research: hang timers (A) and climbing analytics (B)

Method note: web search is thin on in-app behaviour (store listings and release notes only). Where I could not confirm a behaviour I say so. Nothing here was verified by running the apps.

## A. Hang / one-arm / left-right timers

### What the others do (confirmed from store listings and release notes)
- **Tindeq Progressor app**: tests are Max strength ("Peak Force"), Endurance, Repeaters (shows the weight to add per work level), Critical Force (with W'), RFD (auto-onset once the pull is stable). Custom Session has multiple blocks, each with its own max (typed in or taken from the Peak Force test). It has an adjustable left/right switch time in Custom Session. Two Progressors can measure left and right at once. Left/right can be swapped on a saved pull. Auto-start exists only for RFD.
- **Frez**: the timer has a toggle for alternating hands and a separate hand-switch prep time (v4.11.0). Downloaded programs default to alternating and say which hand's measurement is needed (v4.12.0). Targets are per hand (v4.14.1). Before a program starts it lists which grips to measure first (v5.3.1). Tests: max strength, RFD, Critical Force. A min/max target weight band with tones is only with a connected Dyno. Weaker-side-first training is a listed feature to reduce imbalance. Also a "finger battery" (load and recovery forecast).
- **Force Board**: per-hold hand selector (both, split, left, right). "Split sets" give four left then four right on one hold. Imbalance is shown as LSI. Load x Seconds metric. Target line on the chart. Start/stop force threshold.
- **Crimpd**: phase-aware timer, 10 s beep before rest ends, Lock Screen and Dynamic Island. No confirmed left/right option; side switching is written into the workout (sloper hang "switch sides between hangs"). Reviewers say load is manual and cannot be changed mid-workout. Not a model to copy.
- **hang!, a climbing log app, HangFlow**: a left/right mode and an "Alternate Hands" mode (half the set one hand, short switch rest, other half) exist. Details unconfirmed beyond the listings. HangFlow records grip, left/right finger setup, edge and added weight.
- **Lattice, Grip Gains, Climbro, Beastmaker**: could not confirm timer models. Lattice assessments compare you to a population. I will not guess.

### The pattern that wins
1. **Alternating is a mode, not a boolean.** Frez and Tindeq make the switch (alternate or not) and the switch time two separate settings. Alternating (L rep1, R rep1, L rep2...) lets one arm rest while the other hangs, so you do not need a separate rest; sequential (all L, then all R) needs a switch time. These are different protocols with different fatigue.
2. **Switch time is its own number**, not the rep rest.
3. **Targets and loads are per hand.** Left and right max differ, so a target of 80% of max is a different kg each side.
4. **Load is derived from a stored max** (Tindeq: per-block max; Frez: per-grip, per-hand baseline). The person sets a percentage, the app shows the kg.
5. **Tests feed the plan.** Max strength and critical force results become the references that sessions use.
6. **Auto-start on load, and auto-adjusting rest** need a force sensor. Nobody I could confirm does these without hardware. Not relevant for a phone-only log.

### Where our model falls short
Evidence: `client/src/lib/timeline.ts:57-72`, `client/src/lib/timerStore.ts:14-22`, `client/src/lib/TimerPlayer.svelte:30-36,229-237`, `client/src/lib/StepEditor.svelte:34-37`, catalog `per_side: true` in `catalog/movements/one_arm_isometric_hang_*.yaml`.

- `per_side` is a boolean. `timeline()` always runs all Left reps, then all Right reps, per set. No alternating order exists.
- The switch from Left to Right uses `rep_rest_seconds` (timeline.ts:69). There is no switch time, and no prep before the Right hang (prep is added once, with side `sides[0]`). With a 10 s hang and 20 s rest the other arm is not recovered more or less, it is just the same.
- Left always goes first. Frez offers weaker-first.
- One `weight` per timed step (`timerStore.ts` `Timed.weight`, applied to both rows in `timedRows`). One-arm work needs a different load each side (e.g. different assist or added kg).
- No target: no `%` of a max, no per-exercise stored max to derive from. The catalog note says "load it lightly", so the timer cannot prefill a weight. (Check if the Library has anything like a "best" per exercise; the weight is only prefilled from the last logged set, TimerPlayer.svelte:43.)
- Logging: one row per side block, which is right (keeps L and R separate). Keep it.
- The progress side has no left/right imbalance view (Force Board shows LSI, Frez shows per-hand targets).

### Model to adopt
Replace `per_side: boolean` with `sides: 'none' | 'sequential' | 'alternate'` (migrate `true` -> `sequential`), plus `side_switch_seconds`, plus `first_side` (default Left, optional "weaker first" later). `timeline()` changes in one place:
- `sequential`: as now, but the L->R boundary uses `side_switch_seconds` and adds a short prep before the first Right hang.
- `alternate`: loop rep outermost, side innermost; rest between hangs of the same arm is the other arm's hang plus the switch time, so no rep rest on the side change; rest only after R.
Per-side weight: `weight: {left, right}` in `Timed`, with the stepper showing a Left/Right pair only when the step has sides (single value if the person never splits). Logged rows already carry `side` order by block, so the row's weight is just the side's weight.
Then, optional and later: a per-exercise "max" reference (kg per side) with a target % so the timer prefills the kg.

### Findings

### Side mode and switch time instead of a Per side checkbox
- **Kind:** product
- **Evidence:** timeline.ts:57-72; StepEditor.svelte:34-37; Tindeq listing (adjustable left/right switch time) https://apps.apple.com/ca/app/tindeq-progressor/id1380412428 ; Frez listing (alternate toggle, hand-switch prep, v4.11.0) https://apps.apple.com/us/app/6730120024 ; Force Board split sets https://apps.apple.com/us/app/force-board/id1575849276
- **Problem:** Only one-order L-then-R exists. The switch rest is the rep rest. Alternating protocols (common for one-arm hangs) cannot be built, and the owner already thinks the timers are not the best.
- **Proposal:** Add `sides` (none/sequential/alternate) and `side_switch_seconds` to the exercise/step model and timeline(); in StepEditor show a Segmented (Off / One then other / Alternate) and a switch-time field only when on. Add a prep (the existing 6 s) before the first Right hang in sequential mode. Migrate per_side true to sequential. Update timeline tests. Run `make openapi`.
- **Size:** M
- **Impact:** high, this is the owner's stated complaint and it changes what a one-arm session can be.
- **Open question:** Does the Right-hand prep reuse `prep_seconds` or the new switch time? Should alternate mode default to switch 0 s (the other arm's hang is the rest)?

### Per-side load on the timer
- **Kind:** product
- **Evidence:** timerStore.ts:14-22 (one `weight`), TimerPlayer.svelte:32-43,331-332, Frez per-hand targets https://apps.apple.com/us/app/6730120024
- **Problem:** One kg for both arms. Left and right differ for most climbers, and one-arm hangs are usually done with assistance or added weight that differs per side.
- **Proposal:** On a sided step, the weight sheet shows two Steppers (Left, Right) each prefilled from the last logged row of that side. `timedRows` writes each block's own side weight. The chip shows "L +5 / R +7.5".
- **Size:** M
- **Impact:** high, makes one-arm logs truthful and gives a real left/right history.
- **Open question:** Is a single shared weight with an "Different per side" toggle better than always two steppers?

### Target load from a stored max (percent of max)
- **Kind:** product
- **Evidence:** Tindeq Custom Session per-block max https://apps.apple.com/ca/app/tindeq-progressor/id1380412428 ; Frez baseline per grip/hand https://apps.apple.com/us/app/6730120024 ; our catalog notes "load it lightly" with no number.
- **Problem:** The timer cannot tell the climber what to hang with. They remember or guess.
- **Proposal:** A per-exercise, per-side "max" (kg, set from a logged max test or typed). A step can carry `target_pct`; the weight chip prefills `max * pct` and shows how it was derived. No sensor needed.
- **Size:** L (new table or column, migration, test flow, editor field)
- **Impact:** medium. Valuable for fingerboard users, nothing for the rest. Consider a simpler version first: "last session's weight, +/- stepper", which we have.
- **Open question:** Is a max-hang test a first-class session type, or just an exercise whose best set is the max?

### Left/right imbalance on Progress
- **Kind:** product
- **Evidence:** Force Board LSI https://apps.apple.com/us/app/force-board/id1575849276 ; Frez weaker-side feature https://apps.apple.com/us/app/6730120024
- **Problem:** Even with per-side rows we show no L vs R comparison for a lift.
- **Proposal:** In an exercise's Strength view, two lines (L, R) with a single figure "R is 6% weaker". Dashed second line already fits the chart rules in CLAUDE.md.
- **Size:** S to M after per-side weight lands
- **Impact:** medium
- **Open question:** Show as % or kg difference?

### Not worth building (phone-only)
Auto-start on load, rest auto-adjust, real-time target bands, critical force and RFD tests need a force sensor (Tindeq, Frez Dyno, Force Board). Without one they are gimmicks. If the owner owns a Progressor, Bluetooth is a separate, large decision (the server must stay at four dependencies, so it would be client-only). Not recommended now.

## B. Analytics climbers value

### Confirmed offerings
- **Kaya Pro Performance**: ascent pyramid, session intensity zones from your top logged grade (Warmup 0-70%, Hard 70-90%, Limit 90-100%), volume by zone, workload (volume x intensity), "velocity" (attempts or sessions per send at a grade), session score. https://support.kayaclimb.com/en/articles/16101414-kaya-pro-performance-analytics-explained , https://kayaclimb.com/blog/intensity-zones , https://kayaclimb.com/blog/whats-kaya-pro
- **Crimpd**: redesigned Analytics, peer comparison on strength and endurance tests, exports. https://apps.apple.com/us/app/crimpd/id1252333138
- **Frez**: Frez Score (training load and readiness), finger battery with recovery forecast. https://apps.apple.com/us/app/6730120024
- **Force Board**: Load x Seconds, LSI, global comparison. https://apps.apple.com/us/app/force-board/id1575849276
- **Lattice**: population-normalised assessments. https://latticetraining.com/blog/lattice_data_finger_strength_grades
- TopLogger, Vertical-Life, 27 Crags, Moon/Kilter: my searches returned nothing. Not claimed.
- **ACWR**: no climbing study validates a threshold. Climbing evidence says high intensity, bouldering, reduced finger strength, crimp grip, prior injury and high chronic load associate with overuse injury; volume evidence conflicts. https://pmc.ncbi.nlm.nih.gov/articles/PMC10756908 , https://pmc.ncbi.nlm.nih.gov/articles/PMC11848689/

### Valued (low cost, high use)
Grade pyramid; hardest send by discipline and over time; sent/tried ratio and attempts-to-send at a grade; sessions and volume per week; max-strength trend per exercise (we have this). Most of this exists in Passion's Progress already (CLAUDE.md "Style a screen").

### Gimmicks or premature
- ACWR / CTL / ATL / TSS: borrowed from running, no validated climbing threshold, and needs a reliable load per session. Showing "1.6, danger" would be false precision.
- A single composite "readiness" or "Frez Score": opaque; a solo climber cannot act on it.
- Peer percentile comparison: needs a population; not a solo-log value.
- Session score points: gamification.

### Findings

### Grade-zone intensity (hard / limit share) per session and week
- **Kind:** product
- **Evidence:** Kaya intensity zones https://kayaclimb.com/blog/intensity-zones
- **Problem:** Weekly volume says how many climbs, not how hard. A climber cannot see "did I climb near my limit enough this week".
- **Proposal:** On Progress, stack the weekly tries/sends by zone relative to the hardest send in the last 8-12 weeks: Easy (<70%), Hard (70-90%), Limit (90%+). Use the existing Time chart with three fills; one `Info` explains. Needs a grade-to-number scale per discipline (we have grades; check the server's grade ordering).
- **Size:** M
- **Impact:** medium, it is the one Kaya metric that changes what a climber does tomorrow.
- **Open question:** Is zone relative to the all-time hardest or to a recent window? (Recent window is less misleading after a break.)

### Attempts per send at a grade ("velocity")
- **Kind:** product
- **Evidence:** Kaya Pro Performance explainer https://support.kayaclimb.com/en/articles/16101414-kaya-pro-performance-analytics-explained
- **Problem:** Grades alone hide progress: the same grade going from 8 tries to 2 is real improvement.
- **Proposal:** In Grades, per grade show median tries-to-send over the range, as one number under each pyramid bar.
- **Size:** S
- **Impact:** medium
- **Open question:** Do we log tries per climb reliably enough (flash/redpoint vs attempts)? Check first.

### Do not build ACWR or a readiness score
- **Kind:** product
- **Evidence:** https://pmc.ncbi.nlm.nih.gov/articles/PMC10756908 (no validated climbing threshold; volume evidence conflicting)
- **Problem:** Tempting after TrainingPeaks, but would present guesses as science.
- **Proposal:** Keep the journal RPE trend. If anything, add one plain flag: "RPE 9+ for 3 sessions" or "hangboard days in a row". Cheap and explainable.
- **Size:** S
- **Impact:** low to medium
- **Open question:** Does the owner want any warning at all?

## Top 3
1. **Side mode + switch time** (sequential / alternate): the owner's stated complaint, matches Tindeq and Frez, changes one function (`timeline()`) and the editor.
2. **Per-side load on the timer:** makes one-arm logs truthful and unlocks imbalance reporting. Do together with 1 since both touch `Timed`.
3. **Grade-zone intensity on Progress:** the only analytics idea that changes climbing decisions, cheap on the existing chart; skip ACWR and readiness scores.
