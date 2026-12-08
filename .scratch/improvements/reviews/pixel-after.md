# Pixel review: after the improvements

Looked at: today, progress (time, climbs, strength; phone light/dark, laptop), run-bodyweight, run-test-set, timer-sided(+sheet+split), exercise-sides, library-exercise, profile, history-session dark, run-step3. Climb-player screens (run-step3..8) have not been re-captured yet: run-step3 is the Grip Routine timer, not the climbs player. Not reviewed.

## Must-fix
None found in the screens captured. Nothing clipped, nothing broken at phone or laptop, dark mode reads well.

## Should-fix
1. phone-light-exercise-sides.png, `ExerciseForm.svelte`: Sides segment "Left, then right" wraps to two lines, so the segment is uneven and taller than "Both arms" / "Alternate". Fix: shorten to "One, then other" or "L, then R", or `whitespace-nowrap` with a shorter label.
2. phone-light-exercise-sides.png, `ExerciseForm.svelte`: Switch time (disabled) shows "Rep rest" centred inside a filled well. It reads as a value, not a placeholder. Fix: drop the placeholder and hide the field when Sides is Both arms (or show it as "Same as rep rest" in a muted left-aligned line).
3. phone-light-library-exercise.png / exercise-sides: fields are mixed. Name, Source, Labels, Sets etc. are white with an outline; Type is a filled well. A `.input` on a card should be one look. Check the `.input` class on the `Select` against the text fields. Existed before, but it is the most visible inconsistency on this form.
4. Native `confirm()` (see verdict below): about ten calls (PeriodGoalSheet, TimeOffSheet, TemplateEditor, dayActions, journal.ts, unsaved.ts, exercises/[id], templates/[id], runState.discardRun, profile signOut) are the only unthemed UI left in the app.
5. phone-light-progress-time.png vs laptop: the 10 weeks pill and date sit below the 4-week tiles, which is per the amended rules, but the gap between the tile grid and the pill (about 28 px) is larger than between pill and date. Nit-level; tighten to 16 px if it is easy.

## Nit
- phone-light-progress-grades.png is byte-identical to progress-time (md5 same). The capture did not switch tabs: re-take. Same check for laptop-light-progress-strength.png, which shows the Time view; use the -full shot.
- laptop Sessions 34 vs phone 33 on Time: the run in progress changes the count between shots. Not a bug, but note it when comparing.
- phone-light-progress-strength.png: Tests card has two secondary lines ("Tested this week", "First test") left, and the figure and chevron right. Reads fine; the unit "reps" sits under the 9, aligned with the figure's right edge, not the chevron column. OK, matches the Best set rows.
- timer-sided-sheet-split.png: Left kg / Right kg show a lone dash when empty; the dash is faint. Fine for the run player, but a 0 or placeholder "kg" would be clearer.
- run-bodyweight.png: Body weight card is a well inside a card inside a card, three levels deep at 18 px. It matches the run player's cards. The hint "Tests show as a share of this. Kept with this session." is two facts; fine.
- Back pill: "Exercises" and "History" pills got wider (more side padding) than the before shots. Consistent across pages, good.

## Do the new screens belong?
Yes. Tests card uses the same card, figure, chevron and info button as Best set; Body weight card, sided sheet and Add weight pill use the run-player's dark well, lime toggle and round buttons. Today tiles (4 weeks) match Progress tiles exactly. Climbs and Time cards share the stat row (label over `figure`, info at right). Same shade of green, same dashed second line.

## confirm() verdict
Yes: move them to a Sheet, as one shared confirm sheet (title, one line on what is lost, a danger `Button` with a word such as "Discard" or "Log out", and Cancel), not two special cases. Reasons: the rules say a Sheet rises on phone and is a dialog from `lg`; native confirm cannot be themed (it is light in dark mode, and a PWA on iOS shows the origin); it cannot carry the unsent-changes count with formatting; and the run player is dark, where the browser dialog clashes hardest. The Sheet's primary button should be the safe one (Keep going); the destructive one goes second, in `danger`. Do the run-discard and sign-out first, since they lose data; unsaved.ts can follow. Add the part to "Style a screen" when built.
