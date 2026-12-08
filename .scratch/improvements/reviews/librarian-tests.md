# Librarian review: test catalog entries

Reviewed: movements/test_*.yaml (5), blocks/test_max_hang, test_one_arm_hang, test_pulling, sessions/finger_test, pull_test. (Only two test sessions are new and untracked besides the owner's abrahangs_one_arm, which I did not touch.)

## Changed
- test_max_pull_ups.yaml: name "Pull-Ups" -> "Pull-ups", to match the shipped "Weighted Pull-ups".
- test_weighted_pull_up_2rm.yaml: name "Pull-Up" -> "Pull-ups", same reason.

## Checked, no change needed
- Paid-content rule: notes are our own words; no coach or programme named; no source attribution. Protocols are facts (20 mm edge, 7 s / 5 s hangs, 2RM, rest times) and match assessments.md rows 1, 3, 7, 8, 11. The set is five generic, widely used tests, not a copy of a Lattice, Crimpd, Power Company or Intentional Climber battery or session order. The 2RM pull-up and 7 s / 20 mm hang are the closest to Lattice, but they are doses, not prose.
- Format: `test: load|reps` valid; `sides: sequential` with side_switch_seconds on the one-arm test is correct (numbers count per arm); style timed_reps only for hangs; pull tests reps_and_sets; menu `pick: 0` skips as documented. Each file has an id. `go test ./server/catalog/...` passes.
- Safety: no heavy defaults; pain-stop and warm-up notes present; one-arm test is flagged for climbers who hang well on two arms.

## Notes for the owner
- Max hang says "pulley" to take weight off; fine.
- Hanging leg raise and max pull-up have no peer-reviewed source in assessments.md (secondary only); acceptable as a self-comparison test.
- Nothing needs to move to the private catalog.
