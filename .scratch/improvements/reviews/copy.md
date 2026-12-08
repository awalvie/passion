## Copy Review: improvements branch (working tree)

Paths are under client/src unless stated. Line numbers are from the working tree now.

### Decisions to settle first (terms)
- **try / go / attempt.** The glossary says "attempt". The app already says "try" (Sent / Tried, Tries a climb) and "go" (Every go). Keep "try" in all copy, drop "go" from user text, and add "try" to the glossary as the app word for attempt. Only "send" stays for a top-out.
- **load / weight / added load.** User-facing: "added load" for kg on top of bodyweight, "bodyweight" (two words) for the person. Never bare "load" in UI. "Load" stays only in test notes as "added load".
- **side / arm.** Use "side" for the setting and results (Sides, L / R). "Arm" only inside a hang name (One-Arm Hang). Fix SidesField.

### SaveStatus (lib/SaveStatus.svelte)
1. :9 "Not saved yet. It is kept on this phone." -> "Not saved yet. Kept on this phone." (shorter; matches the app's terse lines)
2. :16 "{n} changes were not saved." -> "1 change not saved." / "{n} changes not saved." (one line on a phone beside two pills; drop "was/were")
3. :20/21 Pills "Discard" + "Retry": fine verbs. But a refused write's reason (`openRun.refused`) is never shown. If the server said why, show it as a second line; otherwise the person cannot act.
4. :27 "This phone cannot keep a copy. Stay online." -> "This phone cannot keep a copy of your changes. Stay online until they save." ("Stay online." alone does not say for how long.)

### Offline (lib/Offline.svelte)
5. :8 title "No signal" -> "You are offline" (no signal is wrong on wifi with a failed request). Text "Reconnect to see {what}." is good. Callers' `what`: "this page", "the plan", "past runs", "your sessions": change "past runs" to "past sessions" (user-facing word is session; "run" only for the record in History).
6. Button "Retry" here; +error.svelte uses "Try again" (+error.svelte:~26). Pick one: use "Retry" in both.

### Profile
7. profile/+page.svelte:126 confirm "1 change has not reached the server. Log out and lose it?" -> "Log out? 1 change has not reached the server and will be lost. This cannot be undone." / plural "Log out? {n} changes have not reached the server and will be lost. This cannot be undone." (house format: consequence + "This cannot be undone.")
8. :227 "Log out" matches login ("Log in"). Keep.

### Run: ClimbsPlayer
9. ClimbsPlayer.svelte (button, ~line 300) "Send, next climb" -> "Send and next". The comma reads as two labels; "Send and next" fits 14 rem with the chevron and does not repeat "climb" (the card already says climb). If you want the noun: "Send, then next climb" is longer; do not.
10. Undo toast, lib/climbSend.ts:~12 `${grade ?? 'Climb'} sent` -> `${grade} sent` when graded, else "Sent". "Climb sent" is fine as a fallback but "Sent" is shorter. Action "Undo" fine.
11. "Add climb" (new) is correct.

### Run: per-side load sheet (TimerPlayer.svelte, lib/sideLoad.ts)
12. TimerPlayer.svelte:~390 Stepper "Left kg" / "Right kg" -> "Left kg" is too long for a stepper; keep "Left kg" and "Right kg" but make the single one (line ~392) "Added kg" is NOT needed: sheet title is already "Added load". Keep as is.
13. TimerPlayer.svelte:~383 the toggle row text (switch that splits the load). Check it reads "Different on each side" (not "Split" / "Per side"). If it says "Split load", change to "Different on each side".
14. sideLoad.ts:~45 `L +5 / R +10 kg` ok (L/R is used in History: "L 8 / R 7 reps"). Number format: data convention is `70kg` no space; this and TestsCard use "5 kg" with a space. Fix everywhere: "+5kg", "L +5 / R +10kg", "0", fallback "Add weight" -> "Added load" is the sheet title, so the empty chip "Add weight" is fine (action).
15. TimerPlayer aria-label `Added load ${weightLabel}` fine.

### Exercise form: SidesField (lib/SidesField.svelte)
16. :38 mode labels come from exercise.ts:41: "None" / "One, then other" / "Alternate" -> "Both" ... careful: meaning of none is "one number for the exercise". Replace: none -> "None", sequential -> "Left, then right", alternate -> "Alternate". "One, then other" is vague.
17. hint (sequential) "The numbers are for each side. All the reps on the left, then the right." -> "Sets and reps are for each side. Left first, then right."
18. hint (alternate) "A rep on the left, then one on the right. The other arm rests while one hangs." -> "Left and right reps take turns. One side rests while the other hangs." ("arm" -> "side")
19. hint (none) "The numbers are for one side, or for both together." -> "Sets and reps are as written, for one side or both together."  Shorter: "One set of numbers, for one side or both."
20. label "Switch time (seconds)" -> "Switch time (s)" (matches "Rep time (s)", "Prep time (s)" in exercise.ts:94-97). Placeholder "Rep rest" -> "e.g., 20" is the house form, but here a placeholder naming the default behaviour is intentional; leave but sentence-case: "Rep rest" is OK.
21. exercise.ts:122 hint uses an em dash: "Each rep runs a countdown timer — good for holds…" (pre-existing). New hints in this diff use no dash. Replace anyway: "Each rep runs a countdown. Good for holds, stretches and timed intervals."

### Today
22. +page.svelte tiles: "Sessions a week", "Climbs a session" ok and match Progress. Labels are sentence case. ok.
23. +page.svelte Info: "Sessions a week is the average over the last 4 weeks. Climbs a session is the climbs in a session that had any. The change is on the 4 weeks before, shown as the dashed line. Each bar is a week." ->
   "Each figure is an average over the last 4 weeks. Climbs a session counts only sessions with climbs. The change is on the 4 weeks before, which the dashed line shows. Each bar is a week."
24. "Your first week" heading: fine.

### Progress (history/progress/+page.svelte)
Time
25. :413 "The most days off in a row in a {per}, from your first session's. Days after today are not counted." -> "The most days off in a row in a {per}. Counts from your first session. Days after today are not counted."
Climbs
26. :484 "A climb is one boulder or route in a session. A try is every go on it, sent or not, so three goes on one boulder are one climb and three tries. The charts count what the switch says. {perInfo}" ->
   "A climb is one boulder or route in a session. Each attempt on it is a try, sent or not: three tries on one boulder are one climb and three tries. The charts count what the switch above shows. {perInfo}"
   (go -> try; "switch says" -> says where it is. Only one noun for the attempt.)
27. :513 "Of the graded climbs you tried, the share you sent (solid line), and the share you sent on the first try (dashed). Each climb counts once, however many tries it took. Limit work sends few; a rate near 100% means the climbs were easy." ->
   "Of the graded climbs you tried, the share you sent (solid line) and the share you sent first try (dashed). Each climb counts once, however many tries it took. A rate near 100% means the climbs were easy."  (drop "Limit work sends few": jargon, unclear.)
   Term: "Flash rate" is a send first try with beta; onsight is without. If tries are not split by beta, "Flash rate" is fine; ask scout only if you want onsight.
28. :520 "Your climbs by where you climbed them, counted as the Climbs chart counts them." -> "Climbs by where you did them, counted as the Climbs chart counts them." ("where you climbed them" repeats the verb)
29. :549 "Tries a climb is every go over the climbs. Tries to a send counts to the first send, over the climbs you sent." -> "Tries a climb is the tries over all climbs. Tries to a send counts tries up to the first send, over the climbs you sent."
30. :559 "Sends by try" heading ok. :561 "The try each climb was first sent on. A climb sent twice counts once, on its first send." -> "The try each climb was first sent on. A climb sent twice counts once, at its first send."
Grades
31. :596 "Hardest send" + :599 "Your hardest send each week, at its grade." -> "The hardest send each week." (grade is the axis)
32. :606 "Sent of tried" -> "Sent of tried" is clear enough; keep. :611 "Each climb counts once, at its grade. A grade with under {fewClimbs} climbs is too few to say where sending stops, so it is faded and never sets the grade above. Tries to a send counts to the first send." ->
   "Each climb counts once, at its grade. A grade with under {fewClimbs} climbs is too few to judge, so it is faded and never sets your limit." (cut the stray "Tries to a send" line: it is explained under Climbs, and "the grade above" is unclear.)
33. :640 Empty "No graded climbs" / "Give a climb its grade as you log it to see your grades here." -> text "Grade your climbs as you log them to see them here." (shorter, imperative)
34. :470 Empty "No climbs" / "Log climbs in a session to see them here." ok. :468 "No climbs match" / "None of this range's climbs fit the filter." -> "No climbs match" / "Try a wider range or fewer filters."
35. :687 Empty "No sets" / "Log sets of a strength exercise in a session to see them here." ok.
36. :364 Empty "No sessions yet" ok. Button "Start a session" ok.
Tiles
37. :239-242 "Hours a week", "Climbs a week", "Send rate", "Flash rate": consistent. :348 Info "Each figure is a week on average over the last 4 weeks, and its change is on the 4 weeks before. The bars are the last 4 weeks, and the dashed line is the 4 weeks before." -> "Each figure is a weekly average over the last 4 weeks. Its change is against the 4 weeks before. The bars are the last 4 weeks; the dashed line is the 4 weeks before."
38. :284 label="Count" (Segmented, Every go / Once a session in CLAUDE.md): "Every go" uses "go". Change the item label "Every go" -> "Every try" (find in the file; same for aria). Also "Sent / Tried" stays.

### TestsCard (lib/TestsCard.svelte)
39. :63 Info "A load test is the heaviest set you held for its full time. It shows as a share of your bodyweight: your weight plus the load you added, over your weight. The kg beside it is that total. Your weight is the one typed in that run, else the last one typed before it, {date} for the latest. A reps test is the most reps in one set." ->
   "A load test is the heaviest set you held for its full time. It shows as a share of your bodyweight: bodyweight plus added load, over bodyweight. The kg below is that total. Bodyweight is the one typed in that session, else the last one typed before it. A reps test is the most reps in one set." (run -> session; load -> added load; the date clause is dense on a phone: drop it or show "Latest: 5 Jan" as a separate line)
40. :72 "Tests" heading ok. Rows: "Tested this week" / "Tested 3 weeks ago" ok. "First test" ok.
41. small(): `${total} kg`, "kg added", "reps": ->  `${total}kg`, "kg added" -> "added kg"? Keep "kg added" but write rows with no space for numbers: "72kg", "+5kg" per data format. Same in change(): `+2.5 kg` -> `+2.5kg`; label(): `${v} kg` -> `${v}kg`. Sided row: `${a} / ${b} kg` -> `${a} / ${b}kg`.
42. Minus sign "−" (U+2212) in change() vs "-" elsewhere (sideLoad "-5"): use one. Prefer "−" everywhere or "-" everywhere; app negatives elsewhere use hyphen.

### BodyweightCard (lib/BodyweightCard.svelte)
43. :39 label "BODYWEIGHT" is uppercased by hand: matches other run cards? If those are uppercased in CSS, fine; type it "Bodyweight" and let the style uppercase. Term "Bodyweight" two words: matches TestsCard. Good.
44. :49 placeholder `${last} kg` / 'kg' -> `${last}kg` / "kg" (format). "e.g., 70kg" is the house placeholder; use `e.g., ${last}kg` is wrong because last is a real value: keep `${last}kg`.
45. :53 button "Use {last}" -> "Use {last}kg"
46. :57 hint "A test shows as a share of this. It stays with this session." -> "Tests show as a share of this. Kept with this session."

### Catalog (catalog/)
47. movements/test_hanging_leg_raises.yaml: name "Test: Hanging Leg Raises" ok. Note last paragraph "Count only reps you would count the last time." -> "Count a rep only by the rule you used last time."
48. test_max_hang_20_mm.yaml name "Test: Max Hang (20 mm Edge)": other names use "20mm"? Data format says no space for weight, not length; keep "20 mm". Note: "Hang for 7 s" and "the 7 s" -> "7s" (duration format), and "rest 2-3 minutes" -> "rest 2–3 minutes" (en dash, as in "18–22 mm" in the one-arm file); "feet off the floor, arms long" ok; "weight you added, or took off with a pulley" ok but use "added load (negative if a pulley takes weight off)". Also "Type your bodyweight in the run" -> "in the session".
49. test_one_arm_hang_20_mm.yaml: "arm" appears as intended (the exercise is one-arm); but "for each arm" -> "for each side"? Keep "arm", it is the exercise. "Log added load as a positive number." good. "5 s" -> "5s". "Type your bodyweight in the run" -> "in the session".
50. test_weighted_pull_up_2rm.yaml: "Log the weight added to your body." -> "Log added load." and "in the run" -> "in the session". Name "2 Rep Max" -> "2RM"? Keep spelled; fine.
51. test_max_pull_ups.yaml: "Do it fresh, after a rest day and a warm-up" ok. Note says "Do not change this exercise's grip, rep rule or rest later. A changed test is a new test, so give it a new file." The user never sees "file": -> "give it a new name" is wrong; use "make it a new test." Same line appears in the hang and hangboard notes: "so give it a new file" -> "so make it a new test." (user-facing notes must not say "file".)
52. blocks/test_one_arm_hang.yaml notes "Skip it until you hang well on two arms." ok ("arms" there is right).
53. sessions/finger_test.yaml notes "Test after a rest day. Your results build a line on Progress, so keep the grip and edge the same each time." ok. needs: "A hangboard with a 20 mm edge, and a way to add weight" ok.
54. sessions/pull_test.yaml notes "Test fresh, with the weighted test first. Keep the same bar and grip each time." ok.
55. movements/one_arm_isometric_hang*.yaml: uses `per_side: true` while the new schema is `sides:` (the test hang uses `sides: sequential`). Check the key is not stale (not copy, but it will drop the Sides setting). Notes: "Load it lightly, so you only feel a small strain in the forearm." ok, our words. "Stop if a joint complains." -> "Stop if a joint hurts." (calm, plain)
56. CLAUDE.md rule: `source: Emil Abrahamsson` on abrahangs is allowed only if the words are ours: they are. Session name "Abrahangs: One Arm" fine.

### Must fix
1. try/go/attempt: Progress Info 26, 29, 38 ("Every go").
2. Sign-out confirm (7) needs "This cannot be undone." form.
3. Offline title "No signal" (5); "Retry" vs "Try again" (6); "past runs" (5).
4. kg spacing everywhere: TestsCard, BodyweightCard, sideLoad (14, 41, 44, 45).
5. "run" / "file" leaking into user text: TestsCard Info (39), catalog notes (48-51).
6. SidesField labels and hints (16-19, 20).
7. SaveStatus does not show the refusal reason (3).

### Against GLOSSARY.md
Applied: try (no go/attempt), send, session (no run), bodyweight one word, added load, sides, switch, total load. Rewrites above use these. Where I wrote "Added load" for the sheet title, the sheet "Added weight" is a rename (TimerPlayer.svelte:~370) and chip "Add weight" -> "Add load".

Glossary entries I think are wrong or incomplete:
- **Flash** says "sent on its first try". The climbing meaning is first try WITH beta; onsight is first try without. Progress shows "Flash rate" and the Info says "sent on the first try", so as written it is really "first-try send rate". Fix the entry: "Flash: a climb sent on its first try, with prior beta. Onsight: first try, no beta" or rename the stat "First-try rate". Pick one; ask scout.
- **Session** avoids "run" "in user-facing text", but the app voice defines "run" as the session's record, and Offline/RecentRuns use "past runs". Fine to ban in UI: fix RecentRuns "past runs" -> "past sessions" (Offline `what`). Also the entry reads "one training day's run of a template"; reword to "one go at a template" ("go" is avoided elsewhere).
- **Sides** "None (both arms together)" conflicts with SidesField's hint "one side, or both together", and the first segmented label "None" reads as no sides. Suggest label "Both" or "One set". Also "hand" is avoided but one-arm hang notes use "hand" (grip text, "open hand"); allow "hand" for grips.
- **Added load** avoids "weight", but a weighted pull-up or squat set is a plain weight in the strength view ("Best set a session", Stepper "kg"). Scope the term to hangs and body-loaded exercises, or those screens will read oddly.
- **Test / Assessment**: sessions are named "Finger Test" and "Pull Test" in catalog, not "assessment". Either rename them "Finger Assessment" (clumsy) or drop "Assessment" as UI vocabulary; recommend dropping. Test entry also should say "its result is an ordinary set" is internal, not for UI.
- **Climb** avoids "route (as the general word)", yet Progress Info says "one boulder or route"; that is fine as the definition of the two kinds.
- Missing: **Limit** (hardest climbs sent on few tries), **Hardest send**, **Pyramid**, **Switch time** vs **Rep rest**.

## Lead decisions

- Accept must-fix 1 (try, not go/attempt), 3 (sign-out consequence), 5 (glossary terms), 6 (SidesField labels), 7 (show the refusal reason).
- 2: keep the title "No signal" (the Offline rule in CLAUDE.md names it, and the app says it elsewhere). Accept "past sessions" and one verb for the button: "Retry" (SaveStatus already uses it).
- 4: rejected. The app writes "70 kg" with a space everywhere (RunView, progress); keep the space.
- Glossary: "Body weight" is two words, as the app already writes it. Sides "None" is labelled "Both arms". "Assessment" is replaced by "Test session". Flash stays "sent on its first try": the app cannot tell beta from none.

## Applied

Done: 1 (go to try in comments; Progress Infos 26, 29), 2 (past sessions, "Last 3 sessions", Retry in +error.svelte; title "No signal" kept), 5 (TestsCard Info 39, catalog notes 48-51 session/test/added load), 6 (SidesField labels "Both arms" / "Left, then right", hints 17-19, "Switch time (s)"), 9 ("Send and next"), 10 (inlined: "{grade} sent" else "Sent"), 21, 23, 25, 27, 28, 30-34, 37, 46, 47.
Skipped: 3 and 7 (SaveStatus, profile: Builder A's files), 4 (rejected), 45 (kg spacing), 12-15, 38 (the strip already reads Climbs / Tries), 55 (owner's one-arm files), glossary edits.
