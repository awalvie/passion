# QA review: Wave 5

Result: Go all packages pass (own DB passion_test_qa). Client: 387 tests, svelte-check 0 errors.

## Findings (ranked)
1. Low, fixed. `targetLoad` `half()` rounded negative quarter kilos toward zero-plus (-1.25 -> -1.0) but positive ones away (1.25 -> 1.5). Now symmetric. Test: `targetLoad rounds a quarter kilo the same way above and below zero` (tests.test.ts), `half` in tests.ts.
2. Low, not fixed. TimerPlayer: "Different per side" toggle and the Right stepper do not set `touched`, so a target or last-time load arriving after the toggle can overwrite what was set. Only the weight chip tap sets it.
3. Low, not fixed. `added` is rounded apart from `total`, so with a body weight that is not a half kilo, total != body + added by up to 0.25 kg (text shows both).
4. Info. `startLoad` non-sided: a logged set with null weight falls through to the target (`??`). TimerPlayer does not pass a target when logged rows exist, so unreachable today.

## Checked, no gap
- Old layout `runs`: Today, Journal (list and [id]), Library templates layout and History load their own runs. Nothing reads `data.runs` from the tabs layout. Library `/exercises` never reads runs. `live`/`stale` still come from the layout; the offline path uses `storedRuns()` as before. The api GET cache is cleared on any write, so `?finished=false` cannot go stale after a run write.
- Climb label: trimmed and nulled in `setNote`, 40-char input maxlength (server counts runes, stricter-or-equal), `putClimb` sends fields whole through the queue and the stored copy; `resume`/draft default `label: null`. Server trim, null and length tested.
- Sided max with one side missing: `maxFor` drops the result and falls back to an older complete one or `none` (tested). Run body weight beats test weight (tested). Negative added load tested.
- Restored running timer: target effect returns when `timed` is set, so it never overrides a restored weight.
- progressView vs the old route: picked week, filter, unique, from=/ and range naming match. Changes: the tile list now drops tiles with a null current value; `pyramid=tried` is gone with the Pyramid component; the `suggested`/`running` code was already unused.

## Applied
2: "Different per side" now sets `touched` (the sheet only opens from the chip, which already set it, so this was a guard). 3: `targetLoad` now rounds added to the half kilo and total = body weight + added; test added in tests.test.ts.
