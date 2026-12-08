# One-arm catalog review (Emil Abrahamsson files)

Reviewed only; nothing edited. Files: catalog/sessions/abrahangs_one_arm.yaml, catalog/blocks/one_arm_hangs.yaml, catalog/movements/one_arm_isometric_hang*.yaml (6 files).

## 1. CLAUDE.md paid-programme rule

**Is the method public and free?** Mostly yes. "Abrahangs"/"no-hangs" was published free by Emil (YouTube; press write-ups) and is the subject of an open-access paper (Gilmore, Klimek, Abrahamsson, Baar, Sports Medicine - Open, Nov 2024). I found no evidence it is a paid programme. Caveat: I could not open the paper or his videos (PMC and Springer blocked fetches), so I could not confirm the licence/pricing of his own materials, or whether he sells a separate paid plan. Worth the owner confirming once.
- Gripped, Feb 2021: https://gripped.com/?p=39210 (10 s on / 50 s off, six grips, feet on floor, 3,3,1,1,1,1 sets)
- Mr Climb review: https://mrclimb.com/emil-abrahamssons-no-hang-hangboarding-routine-review/
- Lattice listing: https://latticetraining.com/workout/1832c13b-14c1-444c-82a2-e72b22a6fb13/abrahangs-protocol
- Entralpi summary: https://entralpi.com/help/train/no-hangs/daily-low-intensity-hangs
- Paper: https://pmc.ncbi.nlm.nih.gov/articles/PMC11576708/

**Notes in our words?** Yes. Notes are short and original; no copied phrasing found. Rule allows `source:` to name him.

**Does the block copy a paid programme's selection/order?** No paid programme is involved. The six grips are the publicly published routine, so selection is public. Our order (open-hand grips first, F2 before M2, then half crimps) differs from the published order (half crimp 4-finger, F3 drag, M2, F2, then crimps/back-3), so it is not a copy anyway. Risk: low.

**Is the name "Abrahangs" OK?** It is the community and paper's own name for the method, used by Lattice and the paper. Fine as a descriptive name with `source:`. It is not a registered brand that I found. The session "Abrahangs: One Arm" implies Emil publishes a one-arm version, which is the problem below.

## 2. Accuracy problem (the main finding)

The public Abrahangs is **two-arm, feet on the floor, very low load**. No source I found describes a one-arm version of the routine.
- Gripped (2021): "dead hang with your feet touching the floor"; one-arm vs two-arm "not specified" in the routine. https://gripped.com/?p=39210
- Mr Climb: one-arm hang figures (0.5 s to 14 s right, 7 s left) appear only as test results, not in the routine.
- Gripped's one-arm article (https://gripped.com/?p=42183) is a different, unattributed max-style protocol (3 x 10 s, 2-5 min rest, edge progression), not Abrahangs.

So `source: Emil Abrahamsson` on one-arm movements, plus a session named "Abrahangs: One Arm", misattributes a variant to him. Recommend: rename session to something like "One-Arm Isometric Hangs", and either drop `source:` or say in notes "adapted from the two-arm Abrahangs routine". CLAUDE.md says do not attribute inventions to a real person ("worse than copying"); this comes close.

Also: the existing two-arm `isometric_hang*` files and `abrahangs.yaml` session already cover the method. The one-arm set is a full duplicate with `per_side: true`.

## 3. Dose and safety

- Published routine: 10 s on / 50 s off (original), or 10 s / 20 s in the 2024 study; first grip 3 sets, later grips 1 set. Our files: 10 s / 20 s rest, reps 6 (grip 1, F3) and 2 (others), sets 1. Doses are facts, fine. But reps 6 vs 2 per side with only 20 s rest: with one arm resting the other, 20 s of rest is moot; under alternate mode the effective rest is 10 s hang then 10 s other arm... check the timer yields sensible rest.
- Load: one arm at bodyweight is far from "light". Notes say "load lightly, feet on floor", ok, but the Abrahangs loads (30-80% of lift-off) were for two hands. Feet-assisted one-arm ok; add a scaling note (use a pulley/feet to unload). Safety wording good. Missing "stop if a joint complains" on F3 and `one_arm_isometric_hang` (inconsistent with the other four).
- Note on `one_arm_isometric_hang`: "18-22 mm edge" matches Entralpi's description.

## 4. docs/CATALOG_FORMAT.md check

- All keys valid (id, name, style, tags, notes, source, per_side, sets, reps, rep_seconds, rep_rest_seconds, prep_seconds; block items; session items). `timed_reps` correct for isometric hangs. `per_side: true` correct.
- Ids present. Verify with `make catalog-ids` that they were generated, not hand-written, and `go test ./catalog/`.
- Block `one_arm_hangs`: items are movements with no menus; fine. Name "One-Arm Hangs" vs movements "One-Arm Isometric Hang": ok. Naming "One-Arm" hyphen vs others use "One Arm Lockoff 90°" (no hyphen) per librarian conventions: inconsistent; pick one.
- Session has `color`, `icon`, `tags`, `source`: all allowed. `source:` on a session is fine.
- Movement notes use block scalar `|-` fine. Movement name with colon quoted, fine.
- Prep time 6 s: ok.

## 5. Second question: alternate vs all reps on one hand

Public descriptions of Abrahangs do not say anything about one-arm alternation: no source I found specifies alternating hands, or all reps on one hand, because the published routine is two-armed. The only one-arm material is (a) Emil's test results, reported per hand (https://gripped.com/?p=39210, Mr Climb), and (b) Gripped's separate one-arm guide, which times each hand separately and gives no order (https://gripped.com/?p=42183). Neither supports "alternate" nor refutes it.

Practical view: with 10 s hang and 20-50 s rest, alternating (L, R, L, R...) with the other arm's hang as the rest is a reasonable design, and natural for the 20 s rest default, but it is our design decision, not "how the method is publicly described". Do not describe it as Emil's. Reps value should then mean hangs per side (6 per side = 12 hangs), and the notes should say so. Note the loaded arm rest becomes 10 s hang + transitions of the other arm, i.e. about 10-20 s; for max-style one-arm hangs this is short, but loads here are light.

## Summary of suggested fixes (for owner)
1. Rename session; drop or soften `source:` on one-arm files (not published by him as one-arm).
2. Add "adapted from" wording if keeping attribution.
3. Make "Stop if a joint complains" consistent; add scaling line.
4. Decide hyphen style; confirm ids via make catalog-ids; run go test ./catalog/.
5. Confirm Emil's own materials are free (could not verify).
