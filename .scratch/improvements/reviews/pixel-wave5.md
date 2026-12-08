# Pixel + copy, Wave 5 (read-only review, no screenshots)

1. ClimbsPlayer.svelte:506 and :456 -- glossary: Try, avoid "attempt" in labels. Sheet row reads "Attempts" while the card says "Tries" (:447). Fix: `count('attempt', 'Tries', ...)`; keep the Sends row "Sends".
2. ClimbsPlayer.svelte:508-511 -- Stars Segmented has only an aria-label; every sibling field (Label, Focus, Note) shows a text-xs caption. Fix: wrap in `<div class="flex flex-col gap-1.5"><span class="text-xs font-semibold text-ink-2">Stars</span><Segmented .../></div>`, as the Grade block at :500 does. Optional: segment text "1", "2", "3" with the caption "Stars" (shorter on a 375 px sheet).
3. ClimbsPlayer.svelte:426 -- row shows "★★" glyphs; RunView.svelte:~245 shows "2 stars". Same fact, two forms, and the glyph is text, not an Icon. Fix: use `${c.stars} ${c.stars === 1 ? 'star' : 'stars'}` in both.
4. progress/+page.svelte:249 -- flag sentence is bare `text-[15px] font-semibold` under the dots, nothing says it is a warning. Tone/wording: progressView.ts:173 "How hard it felt was 9 or more in 3 sessions in a row, to 12 Nov." Fix: "Three sessions in a row felt 9 or more out of 10, up to 12 Nov." (needs n spelled: `${s.n} sessions in a row felt ${hardRpe} or more out of 10, up to ${date}`). Add `text-ink` is fine; no new colour (no orange).
5. progress/+page.svelte:237-246 -- two near-identical cards inside an each with an inline object array: fine, but the "out of {e.of}" line plus Info repeats; drop the `out of` dd? Observation only. Info text OK; fix "A {per} with no ratings has no mark" -> "A {per} with no ratings shows no dot." (the chart is Dots).
6. tests.ts:207 noMaxText -- "No max hang test yet. Load by feel." OK, but glossary says Test; fine. tests.ts:209 noBodyweightText: "Add your body weight to a test session to see a target." Body weight is entered on a session (glossary), not only a test session. Fix: "Add your body weight to this session to see a target."
7. tests.ts:199 targetText -- "60% of your max hang: 81 kg total load, 12 kg added" matches glossary (Total load, Added load). OK. "taken off" OK.
8. TargetField.svelte -- label "Target (% of max)" and hint ok; field has .input and label. OK. TargetHint.svelte:42 `text-(--fg2)` is a run-player token, correct on the dark run field.
9. ExerciseForm.svelte -- Type label changed from label to span+div: confirm Select inside has its own aria-label, else the field loses its name. Add Media is now a Pill: good (fixes hand-typed pill).
10. readme -- "Log the weight for each side" good; "A climb takes fewer taps to log" is vague: "Logging a climb takes fewer taps."

No violations found: tokens, .input, radii, Bars/Dots card padding (px-[18px] pt-4 pb-[18px] matches the sibling), Info use.

## Applied
All findings applied. Items 3, 8 and the Stars wording were partly in place; Tries label, aria-labels ("One try less/more"), Try button, Stars caption with 1/2/3 segments, "N stars" at :426, flag wording, "shows no dot", "this session", readme. Type Select already has aria-label="Type".
