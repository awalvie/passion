Labels: wayfinder:map

# Passion improvements

## Destination

A ranked backlog of product and implementation improvements for Passion. Each item has a concrete proposal, a size, and its open decisions. The key decisions are settled by the lead with the team. Then the team builds them on this branch.

## Notes

- Priority lens: the owner's own training first. Other climbers come second.
- Ranking rule: first anything that can lose data or show wrong numbers, then value against size. Design issues are grouped by style rule, one ticket per rule.
- Team: Sonnet agents do discovery and research. Fable does one synthesis and ranking pass, plus large decisions only.
- Discovery findings: `.scratch/improvements/findings/*.md`.
- The ranked backlog is `.scratch/improvements/backlog.md`. It marks each item Verified or Unverified against the code, and lists what the reports got wrong.
- Skills: grilling and domain-modeling for decisions, research for facts, prototype for "how should it look".
- Branch: `wayfinder/improvements`. Commit only when the owner asks.
- Execution is in scope (owner, 2026-12-02): after a decision closes, the team builds it on this branch. The owner named two build streams: design fixes on desktop and mobile views, and assessments (benchmark tests like the ones in Lattice, Crimpd and The Intentional Climber).
- The lead makes the calls with the team. Fable gives a second opinion on big decisions only. The owner hears about taste splits, money and accounts.
- Parallel builders get disjoint file sets. One working tree, no worktrees, no commits.

## Decisions so far

- Destination: a ranked backlog with settled decisions (2026-12-02); the owner later added the build.
- A Bluetooth force gauge (Tindeq-style) is out of scope. The timer model must leave room for it.
- [One run on two devices](issues/01-one-run-on-two-devices.md): a stale whole-run PUT must not delete sets or climbs logged elsewhere.
- [Writes that cannot be saved](issues/02-writes-that-cannot-be-saved.md): keep refused writes visible with Retry; warn on Log out with pending writes; say when phone storage fails.
- [Offline scope](issues/03-offline-scope.md): service worker plus offline Start; Start becomes a client-id PUT.
- [Time zone](issues/04-time-zone.md): editable; past runs and planned days keep their dates.
- [Which metrics and where](issues/05-which-metrics-and-where.md): per-session and per-climb averages first; prototype the views before spec.
- [What new data to record](issues/07-what-new-data-to-record.md): optional fields remembered from the last entry.
- [Hang timer side model](issues/08-hang-timer-side-model.md): sides none/sequential/alternate, own switch time, load per side; alternate for one-arm.
- [Style rule amendments](issues/10-style-rule-amendments.md): 12 rules settled; pixel words them into CLAUDE.md.
- [Assessments decision](issues/assessments-decision.md): tests are their own catalog exercises; results are ordinary sets; `run.bodyweight_kg` and `exercise.test` (load|reps) are the only new columns; six tests in three small sessions; no grade norms. Fable second opinion, accepted by the lead. ADR: docs/adr/0001-assessments-as-sets.md.
- [Which metrics and where, prototype](issues/05-which-metrics-and-where.md): Today gets Sessions a week and Climbs a session; Climbs view A; Grades view B; "under half at G" needs 5+ climbs.
- [Per-side load control](issues/09-per-side-load-control.md): one load with a "Different per side" switch, on when last time differed.
- [Faster climb logging](issues/12-faster-climb-logging.md): "Send, next climb" with Undo; 17 to 11 taps for six climbs.
- [Account data and recovery](issues/11-account-data-and-recovery.md): CLI password reset and JSON export.

- [Where stats are computed](issues/06-where-stats-are-computed.md): in the browser, through one `progressView` module; the tabs layout fetches only open runs. Prod counts not measured.
- [Target load from a tested max](issues/13-target-load-from-a-tested-max.md): `target_pct` on the exercise; the newest max hang test with the same arms gives the max.

- Build: waves 1-4 built on the branch; status per backlog item is at the top of backlog.md, file ownership in builds.md.

## Not yet specified

- Timer cues with the screen locked: tones are skipped while the app is hidden. A fix needs a notification path, and it is not known whether a native wrapper ships.
- First run for a new climber: setup card, pounds, "Start a session" on an empty Today. Second to the owner's own training.
- Catalog growth: which sessions to add in our own words, within the paid-programme rule.
- Cycles: copy or repeat a cycle, deload weeks.
- Sharing and reminders: a calendar feed, a read-only link for a coach.
- Injury detail: body area, a badge on planned hangs.
- Offline History and Progress: a cache on the phone, or "No signal". Follows the offline scope decision.

## Out of scope

- Bluetooth force-gauge integration: hardware work beyond this backlog. The timer redesign leaves a seam for it.
- Features that need a force sensor: auto-start on load, live target bands, critical force and RFD tests.
- Acute:chronic load ratio, readiness or "battery" scores: no validated threshold for climbing.
- Peer percentiles and session score points.
- Photos on climbs: needs file storage the server does not have.
- Web push notifications.
- A component test harness: logic moves into plain modules instead.
