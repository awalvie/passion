# Passion improvements: ranked backlog

One list, merged from the six discovery reports in `findings/`. Ranked by the map's rule: lost data and wrong numbers first, then value to the owner's own training against size. Design issues are one item per style rule.

How to read an item:

- **Size**: S = hours, M = a day or two, L = a week or more.
- **Verified**: "Verified" means the synthesis step (or the lead) read the code and the mechanism is there. "Unverified" means it is still only a report's claim. Verified does not mean the failure was reproduced; nothing was run.
- **Next**: "Ready to spec", or "Decision needed" with the ticket in `issues/`.
- **From**: the reports that raised it.

Corrections to the reports, found while checking, are at the end.

---

## Build status (2026-12-03, waves 1-6, branch wayfinder/improvements, not committed)

Built and tested: 1, 2, 3, 4, 5, 6, 7, 8, 9 (QA added tests), 10, 11, 12 (target load from a tested max, issues/13), 13, 14, 15, 16 (time under tension; Left and Right lines), 17 (rest days on Time), 18 (tries by zone), 19 (How hard it felt and Energy before on Time), 20 (`progressView`), 22, 23, 27, 28, 35 (first step: the tabs layout fetches only open runs), 36, 37, 38, 39 (CLI reset, export, Profile), 40 (first part: stars and a label on a climb), plus assessments slices 1-4 (ADR 0001), a shared confirm Sheet in place of every `confirm()`, and GLOSSARY.md.
Partly built: 24-34 (design rules written; Pill, Page, Offline, figure, well-ground applied; remaining nits in reviews/pixel-c.md and pixel-after.md).
Not built: 21 (beyond stars and label), 35 (beyond the first step), 40 (a centre on the run) and Tier 3.
Reviews: .scratch/improvements/reviews/.

## Tier 0: data safety and wrong numbers

### 1. A stale run body can delete sets and climbs logged elsewhere
- **Kind:** implementation
- **Problem:** `PUT /runs/{id}` replaces the whole body, then `prune` deletes every set and climb whose step the body does not hold (`server/db/run.go` UpdateRun, `run_set.go` prune). There is no revision check, so an older copy of the run (a second tab, a laptop) silently deletes what the phone logged.
- **Proposal:** Send the run's `updated_at` (or a revision counter) with the body PUT; answer 409 when stale; the client refetches and replays its queue. Go test: two bodies in sequence must not lose sets.
- **Size:** M · **Verified:** Verified (mechanism; not reproduced) · **From:** reliability
- **Next:** Decision needed: [01](issues/01-one-run-on-two-devices.md)

### 2. A write the server refuses is thrown away
- **Kind:** implementation
- **Problem:** A queued write answered 404 or 422 is removed from the queue; only the last message survives in `refused` (`runState.svelte.ts` flush). The phone still shows the set, the server does not have it. If a body write is refused, every set write for its new step then 404s and is dropped too.
- **Proposal:** Keep refused writes in their own list, show a count in `SaveStatus` with Retry and Discard, and re-send the body once before giving up on a 404 set or climb write. vitest: body 422 then sets 404 keeps the sets.
- **Size:** M · **Verified:** Verified (lead) · **From:** reliability
- **Next:** Decision needed: [02](issues/02-writes-that-cannot-be-saved.md)

### 3. Log out wipes unsent writes of an unfinished run
- **Kind:** product / implementation
- **Problem:** `signOut()` calls `clearRunStorage()` without looking at the queue (`profile/+page.svelte:128`). Logging out with no signal deletes exactly what the queue exists to protect.
- **Proposal:** Before signing out, count the stored unsent writes. If there are any, try a flush, then warn or block (see the ticket).
- **Size:** S · **Verified:** Verified (lead) · **From:** product, reliability
- **Next:** Decision needed: [02](issues/02-writes-that-cannot-be-saved.md)

### 4. A session cannot be started without signal
- **Kind:** product / implementation
- **Problem:** Start is `POST /api/v1/runs`, with a server-made id, and is never retried because a second POST would make a second run (`runState.svelte.ts` startRun). In a basement gym the Start button fails, and a timed-out POST leaves the climber guessing.
- **Proposal:** `PUT /api/v1/runs/{id}` with a client id, as climbs and journal entries already work. The client makes the run locally, queues the PUT and retries safely. API test: the same PUT twice gives one run. `make openapi`.
- **Size:** M · **Verified:** Verified · **From:** reliability, product
- **Next:** Decision needed: [03](issues/03-offline-scope.md)

### 5. The app cannot open without signal
- **Kind:** product / implementation
- **Problem:** There is no service worker. The run queue only helps if the app was already loaded; a cold launch of the home-screen app with no signal shows nothing.
- **Proposal:** Add SvelteKit `src/service-worker.ts`: precache the build and fonts, serve the shell for navigations when offline. Pairs with item 4.
- **Size:** M · **Verified:** Verified (lead) · **From:** product
- **Next:** Decision needed: [03](issues/03-offline-scope.md)

### 6. The account's time zone can never be changed
- **Kind:** product
- **Problem:** The zone is taken from the browser at sign-up and there is no route to change it (`server/api/api.go` has only `me` and `grades`). A run's `local_date`, "today", week edges and the stale-run cutoff all use it, so after a move or a trip sessions land on the wrong day and week.
- **Proposal:** `PUT /api/v1/accounts/me/timezone`, validated, plus a Profile field. Stored runs keep their own date. Test a 23:30 run before and after a change. `make openapi`, DEPLOY/readme as needed.
- **Size:** S · **Verified:** Verified · **From:** reliability, product
- **Next:** Decision needed: [04](issues/04-time-zone.md)

### 7. The phone's copy of a run can fail or go stale without a word
- **Kind:** implementation
- **Problem:** `#store()` swallows a full or blocked storage, so the "loses nothing" promise ends silently. `readStored` and `readTimers` cast whatever JSON they find, so a copy from another build's shape is trusted.
- **Proposal:** Track `storageFailed` on `OpenRun` and show it in `SaveStatus`. Add `v: 1` to `Stored` and to `Timers`; drop a copy of an unknown version.
- **Size:** S · **Verified:** Verified · **From:** reliability
- **Next:** Ready to spec (the wording of the notice follows [02](issues/02-writes-that-cannot-be-saved.md))

### 8. A change queued while a run reloads is dropped
- **Kind:** implementation
- **Problem:** `load()` sets `this.writes = []` and replaces `this.run` after its GET returns (`runState.svelte.ts`). A write queued while that GET is in flight is lost, with its change. `load` runs again on every visit to Today while a run is live, so the window exists, but it is narrow.
- **Proposal:** After the GET, if writes were queued meanwhile, keep the local run and queue. vitest: "a write queued during load's GET survives".
- **Size:** S · **Verified:** Verified (mechanism; narrow window) · **From:** reliability
- **Next:** Ready to spec

### 9. Tests for the paths where data is lost or dated wrong
- **Kind:** implementation
- **Problem:** Finish, step-status backfill, owner scope on every `/runs/{id}/...` route, repeat top-up across DST, the 04:00 stale cutoff and the timer's leave-and-return clock have thin direct tests. The full suite was not run during discovery.
- **Proposal:** One QA ticket: FinishRun table test; cross-owner 404 on every run route; TopUpRepeats over a DST week and UTC+13; `isStale` at 03:59/04:00; pull TimerPlayer's leave/back clock into `timeline`/`timerStore` and test it with a fake clock.
- **Size:** M · **Verified:** Unverified (gaps listed by the report; tests not run) · **From:** reliability, architecture
- **Next:** Ready to spec

---

## Tier 1: the owner's asks

### Hang timer

### 10. Side order and switch time for one-arm work
- **Kind:** product
- **Problem:** `per_side` is a boolean. `timeline()` always runs all Left reps then all Right, the change of side uses the rep rest, and prep runs once, before Left only. Alternating protocols cannot be built.
- **Proposal:** Replace `per_side` with `sides: none | sequential | alternate` (true becomes sequential) plus `side_switch_seconds`. `timeline()` changes in one place; StepEditor gets a `Segmented` and a switch-time field. Migration, catalog format doc, timeline tests, `make openapi`.
- **Size:** M · **Verified:** Verified (current model) · **From:** market
- **Next:** Decision needed: [08](issues/08-hang-timer-side-model.md)

### 11. A load for each side
- **Kind:** product
- **Problem:** A timed step has one `weight` (`timerStore.ts` Timed), written to both the Left and the Right row. One-arm hangs usually differ per side, so the log is not true and no left/right history exists.
- **Proposal:** `weight: {left, right}` on a sided step, each prefilled from that side's last logged row. `timedRows` writes each block's own weight. Leaves the seam for a force gauge: the load is a per-side value whatever fills it.
- **Size:** M · **Verified:** Verified (current model) · **From:** market
- **Next:** Decision needed: [08](issues/08-hang-timer-side-model.md), then [09](issues/09-per-side-load-control.md)

### 12. Target load from a stored max
- **Kind:** product
- **Problem:** The timer cannot say what to hang with; the climber remembers or guesses. Catalog notes say "load it lightly" with no number.
- **Proposal:** A per-exercise, per-side max (typed, or the best set of a test) and an optional `target_pct` on a step; the weight prefills from it and says how.
- **Size:** L · **Verified:** Unverified (no max exists today; not searched exhaustively) · **From:** market
- **Next:** Decision needed: [08](issues/08-hang-timer-side-model.md) (in or out of the first cut)

### Advanced metrics

### 13. Say what is counted: climbs, tries, sends, and how many
- **Kind:** product / implementation
- **Problem:** "Climbs a week" counts every go by default, while send rate and flash rate count rows, so one view mixes units. Rates leave out ungraded climbs and show no sample size: a week of 2 climbs draws the same 50% point as a week of 40.
- **Proposal:** One vocabulary in `progress.ts` and in labels: Climbs = rows, Tries = goes, Sends = sent rows. Show n beside every rate ("62% of 41"), and fade weeks under a minimum n.
- **Size:** S · **Verified:** Verified (`climbCount`, `percent`, `graded`) · **From:** metrics
- **Next:** Decision needed: [05](issues/05-which-metrics-and-where.md)

### 14. Per-session and per-climb averages
- **Kind:** product
- **Problem:** Nothing divides. There is no climbs per session, tries per climb or tries per send, which are the figures the owner named.
- **Proposal:** From `goes` and finished runs: climbs and tries per session, tries per climb, tries per send (index of the first send), and the share of sends on try 1, 2, 3, 4+. Boulders and routes apart.
- **Size:** S · **Verified:** Verified (fields exist, figures absent) · **From:** metrics, market
- **Next:** Decision needed: [05](issues/05-which-metrics-and-where.md)

### 15. Send rate by grade, and where it stops
- **Kind:** product
- **Problem:** The pyramid shows counts only. It does not say which grade is warm-up, which is the limit, or how many tries a grade costs.
- **Proposal:** Per grade: sent/tried and median tries to send, under each pyramid bar. A "limit grade" (hardest grade with 3 or more tried and half sent). Expose `grade_rank` in the climb JSON so grades compare by rank, not `indexOf`.
- **Size:** S-M · **Verified:** Unverified (pyramid internals not read) · **From:** metrics, market
- **Next:** Decision needed: [05](issues/05-which-metrics-and-where.md)

### 16. Hang metrics: time under tension, load, left against right
- **Kind:** product
- **Problem:** Strength takes only the best set per session. Weekly time under tension, load progression and a left/right comparison are not computed.
- **Proposal:** Weekly TUT for hang exercises, best load at a target time, "sessions since the last best", and Left and Right as two lines (the second dashed) once item 11 lands. Copy step kind and tags onto `run_set` at write time so a retagged exercise does not split history.
- **Size:** M · **Verified:** Unverified · **From:** metrics, market
- **Next:** Decision needed: [05](issues/05-which-metrics-and-where.md); needs item 11 for left/right

### 17. Consistency: sessions a week, streak, rest days
- **Kind:** product
- **Problem:** No view answers "am I turning up". Session dates and time off are stored but only counted as hours.
- **Proposal:** Sessions per week, weeks in a row with a session (time off does not break it), days since the last session, and a 12-week strip from `run.local_date`.
- **Size:** S-M · **Verified:** Unverified · **From:** metrics
- **Next:** Decision needed: [05](issues/05-which-metrics-and-where.md)

### 18. How hard the week was: volume by grade zone
- **Kind:** product
- **Problem:** Weekly volume says how many climbs, not how near the limit they were.
- **Proposal:** Stack weekly tries by zone against the hardest send of a recent window (easy, hard, limit), with one `Info`. Needs `grade_rank` from item 15.
- **Size:** M · **Verified:** Unverified · **From:** market, metrics
- **Next:** Decision needed: [05](issues/05-which-metrics-and-where.md)

### 19. Use the journal's numbers
- **Kind:** product
- **Problem:** Sleep, energy and RPE are asked for in every session journal and no chart reads them.
- **Proposal:** A weekly RPE and energy trend, and at most one plain flag ("RPE 9 or more, 3 sessions running"). No load ratio (see Rejected).
- **Size:** S-M · **Verified:** Unverified · **From:** metrics, market
- **Next:** Decision needed: [05](issues/05-which-metrics-and-where.md)

### 20. One module that builds the Progress view
- **Kind:** implementation
- **Problem:** `progress.ts` has about 25 exports and the 695-line Progress route re-derives ranges, windows and filters around them. Each metric above adds to both; the composed result has no test.
- **Proposal:** `progressView({runs, climbs, sets, params, today})` returns everything the page draws; the route only displays. Test through that one interface. Do this before items 14 to 19.
- **Size:** M · **Verified:** Unverified (sizes not checked) · **From:** architecture, metrics
- **Next:** Decision needed: [06](issues/06-where-stats-are-computed.md) (it sets where the seam sits)

### 21. New things to record, for metrics that need them
- **Kind:** product
- **Problem:** Some wanted figures have no data: bodyweight (relative strength), edge size and grip on a hang set (comparable max hangs), a climb's identity across sessions (projects), onsight against flash, per-go times (rest between tries), style tags.
- **Proposal:** Pick per the ticket. Each is a nullable column or small table, an input, and the offline queue carrying it. `climb.stars` already exists with no input.
- **Size:** M each, L for per-go times · **Verified:** Verified that the fields are absent and `stars` has no input · **From:** metrics, product
- **Next:** Decision needed: [07](issues/07-what-new-data-to-record.md)

### Design consistency (one item per style rule)

### 22. Pills: one component for the header and filter pill
- **Kind:** design
- **Problem:** The surface pill is typed out as a class string in many files (the report says 15; a grep for `rounded-full bg-surface` finds 19), each with its own padding, gap and shadow. `Button.svelte` is full-width only, so none can use it.
- **Proposal:** A pill variant on `Button` or a small `Pill.svelte`, then migrate NavBar, FormBar, page headers, filter pills and Empty's Clear. One `lg` shadow rule.
- **Size:** M · **Verified:** Verified (spread; details not) · **From:** design
- **Next:** Decision needed: [10](issues/10-style-rule-amendments.md)

### 23. Type scale: sizes outside the rule
- **Kind:** design
- **Problem:** 13, 14, 16, 17, 18, 22, 26 and 28 px are in use with no rule; stat figures are 22 px in one place and 26 in another; 32 px is hand-typed instead of `page-title`.
- **Proposal:** A `figure` utility for stat figures, `page-title` for every 32 px, snap the rest to the scale, and either write down the run player's own scale or bring it in.
- **Size:** M · **Verified:** Unverified · **From:** design
- **Next:** Decision needed: [10](issues/10-style-rule-amendments.md)

### 24. Cards: 18 px padding and 24 px corners, with named exceptions
- **Kind:** design
- **Problem:** Cards use 10 to 16 px padding and 16 to 22 px corners in many places. Some are meant (calendars, tiles); nothing says which.
- **Proposal:** Write the exceptions and one radius for a well inside a card, then fix the rest (TemplateEditor, SectionEditor, JournalSheet, Select and ExercisePicker panels).
- **Size:** S · **Verified:** Unverified · **From:** design
- **Next:** Decision needed: [10](issues/10-style-rule-amendments.md)

### 25. Bold: write the rule the buttons follow
- **Kind:** design (rule)
- **Problem:** The pixel agent's rule says "bold only for titles", yet every button, pill and segment is bold. A reviewer cannot tell a breach from the norm. Real outliers: auth labels, GoalList, a Profile row, `font-extrabold` off titles.
- **Proposal:** Amend the rule, then fix the outliers.
- **Size:** S · **Verified:** Verified (the rule lives in `.claude/agents/pixel.md`, not CLAUDE.md) · **From:** design
- **Next:** Decision needed: [10](issues/10-style-rule-amendments.md)

### 26. Dark mode: colours that skip the tokens
- **Kind:** design
- **Problem:** Hard-coded rgba halos and shadows, a raw hex run card, and `bg-well dark:bg-surface` typed six times where a token should decide. The "done" mark string is typed three times.
- **Proposal:** Tokens for the lime halo, the bar shadow and the run card, each with light and dark values; one class for the done mark; settle wells on ground.
- **Size:** S-M · **Verified:** Unverified · **From:** design
- **Next:** Decision needed: [10](issues/10-style-rule-amendments.md) (wells on ground)

### 27. Page frame: gutters and bottom space
- **Kind:** design
- **Problem:** Desktop gutters are 24, 32 or 40 px by page and bottom padding is 24, 32 or 80 px or missing, so edges jump between pages. No rule covers either.
- **Proposal:** A `Page` wrapper or `.page` utility (`wide`/`narrow`) holding the gutter, the bottom padding and the max width; migrate the ten wrappers; add the rule.
- **Size:** M · **Verified:** Unverified · **From:** design
- **Next:** Decision needed: [10](issues/10-style-rule-amendments.md)

### 28. Empty and "No signal": one way each
- **Kind:** design / copy
- **Problem:** About ten empty states are bare sentences rather than `Empty`, and the offline notice is written four ways with three wordings.
- **Proposal:** Use `Empty` for card-level empties, add an inline variant for inside a card, and one `Offline` part. Copy agent on the wording. Add the rule for a failed load.
- **Size:** S-M · **Verified:** Unverified · **From:** design
- **Next:** Decision needed: [10](issues/10-style-rule-amendments.md) (Retry or not)

### 29. Lone note fields: one class
- **Kind:** design
- **Problem:** The free-text note field has four paddings, two edges, and in several places no visible focus state.
- **Proposal:** A `.note-field` class in `app.css` with the focus ring; use it in the six places.
- **Size:** S · **Verified:** Unverified · **From:** design
- **Next:** Ready to spec

### 30. Rows and hairlines: use `list-row`
- **Kind:** design
- **Problem:** 13 hand-typed inset hairlines and a `border-t` stand in for `list-row`, so the line differs and the press and hover fill is missing.
- **Proposal:** Move the row cases to `list-row`; add a `hairline` utility for dividers that are not rows.
- **Size:** S · **Verified:** Unverified · **From:** design
- **Next:** Ready to spec

### 31. Chevrons: one size, one weight, hidden where a pane opens
- **Kind:** design
- **Problem:** Row chevrons come in seven sizes and three strokes, and some rows in pane layouts keep theirs from `lg`.
- **Proposal:** `lib/Chevron.svelte` (one size, `lg:hidden` option), replace the 30 or so hand-typed ones, then list rows that open a page without one.
- **Size:** S-M · **Verified:** Unverified · **From:** design
- **Next:** Ready to spec

### 32. Headings and repeated controls
- **Kind:** design / implementation
- **Problem:** The heading over a group of cards is hand-typed about a dozen times, with and without `tracking-tight`; a segmented control is rebuilt by hand in BlockLength and Progress; the players each retype their eyebrow.
- **Proposal:** A `Heading` part (main and pane), `Segmented` in BlockLength, an `eyebrow` utility for the players.
- **Size:** M · **Verified:** Unverified · **From:** design
- **Next:** Ready to spec

### 33. Field labels: one gap
- **Kind:** design
- **Problem:** Labels sit 4 px or 6 px above their field depending on the form.
- **Proposal:** A `Field` part or `field-label` utility; migrate the forms.
- **Size:** S · **Verified:** Unverified · **From:** design
- **Next:** Ready to spec

### 34. Hover wash and touch size nits
- **Kind:** design
- **Problem:** The hover wash stops short in cards that do not set `--flush`; the run field's clock pill may be a 36 px control.
- **Proposal:** Default `--flush` for 18 px cards; extend the pill's hit area if it is tappable.
- **Size:** S · **Verified:** Unverified · **From:** design
- **Next:** Ready to spec

---

## Tier 2: other high value

### 35. Every tab change downloads every run ever logged
- **Kind:** implementation
- **Problem:** The tabs layout re-runs on each navigation and fetches the unbounded `GET /api/v1/runs` only to know whether a run is open; Today, History and Progress fetch it again. History then pulls every climb and set from the first session to today.
- **Proposal:** First step, cheap: `GET /api/v1/runs?finished=false` (or `/runs/open`) for the layout. Then `from`/`to` on the list and History's row figures loaded per page.
- **Size:** S for the first step, M for the rest · **Verified:** Verified · **From:** architecture, metrics
- **Next:** First step ready to spec; the rest follows [06](issues/06-where-stats-are-computed.md)

### 36. Faster climb logging
- **Kind:** product
- **Problem:** A flash on a new grade is three actions and a scroll, with "Add climb" out of thumb reach. A bouldering session is 20 to 40 climbs.
- **Proposal:** A "Send, next" action that logs the go and opens a fresh card on the same grade; one-tap harder and easier beside the grade.
- **Size:** S · **Verified:** Unverified (tap counts not walked) · **From:** product
- **Next:** Decision needed: [12](issues/12-faster-climb-logging.md)

### 37. Run edits behind `openRun`, not in the route
- **Kind:** implementation
- **Problem:** The run page (about 790 lines) holds step and section editing and drag reorder inline, untestable, so "change a run through `openRun`" is a convention, not an interface.
- **Proposal:** Move toggle, choose, shift, add section and reorder into `runState.svelte.ts`; reuse `drag.svelte.ts`; delete the duplicated `mark`.
- **Size:** M · **Verified:** Unverified · **From:** architecture
- **Next:** Ready to spec

### 38. One walker for a run's steps
- **Kind:** implementation
- **Problem:** Four places in `server/db` walk sections, items and choice options by hand, so a new step field (items 10 and 11 add some) must be added in each.
- **Proposal:** `RunBody.Steps()` iterator and rewrite the walkers on it. Do it before the timer model change.
- **Size:** S · **Verified:** Unverified · **From:** architecture
- **Next:** Ready to spec

### 39. Your data: export, change password, reset without email
- **Kind:** product
- **Problem:** The account API is sign up, sign in, me, grades, sign out. A forgotten password ends the account, and there is no way to take the data out.
- **Proposal:** Change password on Profile; `passion resetpassword <email>` CLI documented in DEPLOY.md; a JSON export of everything.
- **Size:** M · **Verified:** Verified (routes) · **From:** product
- **Next:** Decision needed: [11](issues/11-account-data-and-recovery.md)

### 40. Remember a climb by more than its grade
- **Kind:** product
- **Problem:** No label ("green, door wall"), no stars input, and a run is not tied to the centre it happened at.
- **Proposal:** Ship the stars control, an optional label, and a centre on the run.
- **Size:** M · **Verified:** Verified for stars; rest unverified · **From:** product, metrics
- **Next:** Decision needed: [07](issues/07-what-new-data-to-record.md)

---

## Tier 3: later

Each is real but ranks below the above for the owner's own training. All unverified unless noted.

| # | Title | Kind | Proposal in one line | Size | From | Next |
|---|---|---|---|---|---|---|
| 41 | Server-side stats endpoint | implementation | `GET /api/v1/stats` with per-session and per-week aggregates, if measuring says it is needed | L | metrics, architecture | Decision [06](issues/06-where-stats-are-computed.md) |
| 42 | One error table for handlers | implementation | `mapError` in `errors.go` for every `db.Err*`; a generic list mapper | S | architecture | Ready to spec |
| 43 | Publish validation limits once | implementation | The client reads set and climb limits from the API instead of copying constants | S | architecture | Ready to spec |
| 44 | A `finished_run` view | implementation | One SQL view so a new aggregate cannot forget `finished_at IS NOT NULL` | S | metrics | Ready to spec |
| 45 | Board and angle breakdowns | product | Send rate and tries per send per board and angle, within one board only | M | metrics | Decision [05](issues/05-which-metrics-and-where.md) |
| 46 | Repeat or copy a cycle | product | "Copy last cycle" in step 1 and "Repeat this cycle" on a finished one | M | product | Not yet specified |
| 47 | Catalog sessions | product | Limit boulders, volume, endurance, strength day, in our own words only (CLAUDE.md: no paid-programme content or structure) | M | product | Not yet specified |
| 48 | First run and pounds | product | A setup card (scales, kg/lb) and "Start a session" on an empty Today | M | product | Not yet specified |
| 49 | Calendar feed and shared links | product | An `.ics` feed of the plan; a read-only link to a session | M | product | Not yet specified |
| 50 | Injury detail | product | Body area on an injury and a badge on a planned hang; a prompt, not advice | M | product | Not yet specified |
| 51 | Copy fixes | copy | "Check first", "Climb 3 / Now", sign-up error hint, "V scale", the word "go" | S | product | Ready to spec (copy agent) |
| 52 | Account-zone year in exercise history | implementation | `ExerciseHistory.svelte:47` uses the device's year, not the account zone's (Verified; wrong only around New Year) | S | reliability | Ready to spec |
| 53 | Timer cues with the screen locked | product | Needs a notification path; tones are skipped while hidden by design | L | reliability | Not yet specified |
| 54 | Small modules to inline | implementation | Run the deletion test on `id.ts`, `haptics.ts`, `tabs.ts` and the like | S | architecture | Ready to spec |
| 55 | Journal search, measurable goals, rest-day mark | product | Grouped small gaps | S each | product | Not yet specified |

---

## Rejected

- **Acute:chronic load ratio, CTL/ATL, a readiness or "battery" score.** metrics.md proposed it; market.md shows no climbing study validates a threshold. It would show a guess as science. Item 19 keeps the plain RPE trend.
- **Peer percentiles and session score points.** Need a population, or are gamification. Not a solo log's value.
- **Force-sensor features**: auto-start on load, live target bands, critical force and RFD tests, Bluetooth gauge. Out of scope per the map; items 10 and 11 leave the seam.
- **Optimising `GetRun`'s three queries and the per-set body lock.** The architecture report itself says leave it; recorded so nobody "fixes" it.
- **Clearing the run queue on a 401 for fear of another account sending it.** Checked: a 401 stalls the queue and keeps it, and a run id from another account answers 404, so nothing crosses accounts. The real loss on sign-out is item 3.
- **Photos on climbs.** Needs file storage the server does not have; not worth it against the four-dependency rule now.
- **Web push for "session today".** A calendar feed (item 49) covers reminders with no push service.
- **A component test harness (vitest browser mode).** Items 20 and 37 move logic into plain modules instead.

---

## Corrections to the reports

Found when checking claims against the code:

1. **reliability.md, refused writes:** "only SessionJournalForm reads `refused`" is wrong. `SaveStatus.svelte` shows "Not saved: …" with OK during the session (on `RunPage`). The write is still dropped and only the last message shows, so item 2 stands.
2. **product.md, sign-out risk:** "or whose session expires" is wrong. An expired token (401) only clears the token (`api.ts:75`); the stored run and its queue stay. Only the Log out button wipes them.
3. **reliability.md, nits:** "the next sign-in as another account would flush the old account's writes" does not happen in practice: the queue is per run and a foreign run id 404s. And "audio cues in audio.ts:28 use setTimeout" cites the wrong code: line 28 is the sound toggle's clean-up; `tone()` deliberately skips tones while the app is hidden.
4. **metrics.md, climbs and tries:** the labels are not wholly silent; an `Info` on Progress says "Every go counts each try… so three tries on one boulder are three climbs". The mixed units and missing n are real (item 13).
5. **design.md, bold rule:** CLAUDE.md has no "only titles are bold" rule. It is in `.claude/agents/pixel.md:50`. The amendment (item 25) belongs there and, if wanted, in "Style a screen".
6. **design.md, pills:** 19 files match `rounded-full bg-surface`, not 15. Same finding, wider.
7. **metrics.md proposed ACWR; market.md argues against it.** The reports conflict; market's evidence wins (see Rejected).
