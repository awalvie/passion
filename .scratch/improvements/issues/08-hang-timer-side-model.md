# What is the model for one-arm and left/right timed work?

Type: grilling
Status: resolved

## Question

Today a timed exercise has `per_side: true|false`. The timer runs every Left rep, then every Right rep, in each set; the change of side uses the rep rest; prep runs once, before Left; one weight is logged for both sides. What should the model be?

Decide:

1. **Order.** Sequential only (as now), or also alternate (L rep 1, R rep 1, L rep 2…)? In sequential, is a side a block within a set (as now), or all sets Left then all sets Right?
2. **Switch time.** Its own number (`side_switch_seconds`)? In alternate mode, is the default 0 s plus a short prep, with the other arm's hang as the rest?
3. **Prep before the second side.** Reuse `prep_seconds`, use the switch time, or none?
4. **Which side first.** Always Left, a per-exercise setting, or "weaker first"?
5. **Load.** One per side? (How it is entered is ticket 09.)
6. **Targets.** Is a stored max per exercise and side, with a step asking for a percentage of it, in this cut or later?
7. **Where it lives.** On the exercise (as `per_side` is), with a session step able to override the order?
8. **Force-gauge seam.** The map requires room for it. Is it enough that load and hold time are per-side values on a row, whatever fills them?

## Options

A. **Mode + switch time + per-side load** (`sides: none | sequential | alternate`, `side_switch_seconds`, `weight {left, right}`); Left first; no stored max yet. Two M items. Matches what Tindeq and Frez do, per the market report (store listings, not hands-on).
B. **A plus first side and stored max with target %.** Complete, but an L item on top and a new concept (a max test).
C. **Minimal:** keep the boolean, add only the switch time and the per-side load. No alternating.

## Recommendation

A. Migrate `per_side: true` to `sequential`; the switch gets its own time and a short prep; alternate defaults to no extra rest. Put the stored max (item 12) in a later cut, since last session's weight already prefills. Check the answer against the owner's real one-arm session before the spec.

## Unblocks

Backlog items 10, 11 and 12; ticket 09; the left/right part of item 16.


## Answer

Option A, with two changes. (1) The owner's own one-arm session (6 x 10 s per arm, 20 s rest) is the alternate pattern, so alternate is the default for one-arm movements, and the other arm's hang counts as the rest. (2) The stored max and target % come from the assessments stream (a tested max hang), not a new concept here: a later cut once assessments ship. Answers: 1 sequential (side block within a set) and alternate; 2 own side_switch_seconds, alternate default 0 s plus a short prep; 3 prep before the second side uses the switch time; 4 Left first; 5 one load per side; 6 later, via assessments; 7 on the exercise, a step may override the order; 8 yes, per-side values on a row are the seam. Consulted: scout (market), Fable. Migrate per_side: true to sequential, then set the owner's one-arm movements to alternate.
