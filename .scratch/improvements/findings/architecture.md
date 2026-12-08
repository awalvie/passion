# Architecture findings (implementation quality)

Scan only; no grilling. No GLOSSARY.md or docs/adr/ exists in the repo, so nothing here contradicts an ADR. Terms follow the codebase-design vocabulary: module, interface, seam, depth, locality, leverage. Server stays at four direct dependencies (pgx, goose, yaml, x/crypto); none of the proposals below needs a fifth.

### Whole-history runs list is fetched on every tab change, and again on three pages
- **Kind:** implementation
- **Evidence:** client/src/routes/(app)/(tabs)/+layout.ts:9-13 (reads `url.pathname` on purpose so it re-runs on every navigation, then GET /api/v1/runs); history/+page.ts:12; history/progress/+page.ts:17; server/db/run.go:219-235 (ListRuns has no limit or range).
- **Problem:** The layout needs only "is a run open" but downloads every run the account ever logged, on every tab switch, and Today/History/Progress fetch the same list again in parallel. Cost grows linearly with years of use and is paid on a phone on gym wifi. History also loads every climb and set from the first session to today (history/+page.ts:21-27).
- **Proposal:** (1) Add a narrow `GET /api/v1/runs/open` (or `?finished=false`) for the layout's live bar; (2) add `from`/`to` and a limit to GET /runs with a cursor for History's list, which is already scrolled in pages; (3) have History's "what happened" load climbs/sets only for rows near the viewport or per page. Keep ListRuns' ordering index-friendly (owner, local_date).
- **Size:** M
- **Impact:** high - removes the one cost that scales with account age, on the hottest navigation path.
- **Open question:** Is offline History (everything cached on the phone) a goal? If yes, a cache is the answer rather than paging.

### Stats live only in the client, as one shallow-interface file plus a 700-line route
- **Kind:** implementation
- **Evidence:** client/src/lib/progress.ts (479 lines: spans, buckets, trends, filters, pyramid, hardest send); history/progress/+page.svelte (695 lines, 30 `$derived`); history/progress/+page.ts:12-50 (load orchestrates 5 requests then slices in memory); server has no stats module (grep: no aggregation outside list endpoints).
- **Problem:** The Progress module has a wide interface (about 25 exports) and its real bugs hide in how the route calls it: the range clamping, `first`, the 4w/8w windows and `done`/`ran` filters are re-derived in +page.ts and again in +page.svelte (`passed`, `full`, `now`, `picked`). Tests cover the pure functions (progress.test.ts, 592 lines) but not the composed result, so locality is poor. Today's tiles, History's rows and Progress each build their own windows with `trendWeeks`/`tenWeeks`.
- **Proposal:** Deepen into one `progressView(input: {runs, climbs, sets, url params, today}) -> ViewModel` module returning the buckets, charts' series, trends and labels the page needs; the route becomes display only. Seam: the fetch (an adapter that returns arrays) vs the view model. Test through that single interface with fixture arrays. Do not move to the server yet; see next finding.
- **Size:** M
- **Impact:** medium - makes the busiest recently-changed area (progress.ts is the #2 hot file in git log) cheaper and safer to change.
- **Open question:** Should this be server-side aggregates eventually (see next finding)? That changes where the seam sits.

### Aggregation by client means whole-history downloads for long ranges
- **Kind:** implementation
- **Evidence:** history/progress/+page.ts:25-30 fetches every climb and set in the span as full rows; server/api/climb.go:201 and server/db/climb.go:271 return rows, no counts; progress.ts buckets/counts/pyramid reduce them in the browser.
- **Problem:** A "custom" span or cycle of years downloads thousands of climb rows (each with goes arrays, notes) just to draw bars and a pyramid. Fine today; will not be at a few years of daily use.
- **Proposal:** Do nothing yet beyond the paging above; add one server-side `GET /api/v1/stats/climbs?from&to&bucket=week|month` returning per-bucket counts by discipline, send/flash counts, and pyramid per scale once any span exceeds a threshold. Keep the row endpoints for the History detail. This keeps four dependencies (plain SQL GROUP BY).
- **Size:** L
- **Impact:** medium - only matters at scale; do after measuring a real account (prod is queryable via psql on stone).
- **Open question:** Measure first: how many climb rows does the largest real account have? If under about 5k, skip this.

### Run state: a 533-line store, a 790-line route and a 280-line helper all know the run's shape
- **Kind:** implementation
- **Evidence:** client/src/lib/runState.svelte.ts (queue, localStorage, drafts, timers, journal); client/src/routes/(app)/run/[id]/+page.svelte:52-336 (toggle, choose, pick, shift, grab/follow/drop drag, addSection, sectionMenu all inline); client/src/lib/run.ts (stepsOf, currentStop, sectionMarks, isStale); RunView.svelte 277 and RunPage.svelte 247.
- **Problem:** The store (runState) is a decent deep module with 840 lines of tests, but the run page re-implements section/step editing and drag reorder in the route, so those paths are untestable without a browser. `mark`, `caption`, `landed` duplicate `sectionMarks`/`SectionMark` already in run.ts. Interface of RunView/RunPage vs the page is wide (props for every action).
- **Proposal:** Move step/section edit operations (toggle, choose, shift, add section, reorder) into runState.svelte.ts as methods that go through `openRun`, and extract the pointer drag into `drag.svelte.ts` (it already exists for Plan) so the route only renders. Delete the duplicated `mark` in favour of `sectionMarks`.
- **Size:** M
- **Impact:** medium - the "never `request`, always `openRun`" rule becomes enforced by the interface instead of by convention.
- **Open question:** None.

### Handler boilerplate repeats across ~15 files
- **Kind:** implementation
- **Evidence:** server/api/run.go:269-290 (list: DB call, `s.failed`, hand-copy struct to body), set.go:80-110 (decode, convert, check, switch on sentinel errors), climb.go:201-220, plus `toXBody`/`toXBodies` pairs in each file; `s.failed(w, err)` and `errors.Is(..., db.ErrNoRun) -> writeNotFound` switch repeated.
- **Problem:** Each handler hand-maps errors to statuses with its own `switch`, and each list handler hand-copies db structs into near-identical body structs (runSummaryBody mirrors RunSummary field by field). A new error sentinel means editing every handler; mapping drift is easy (e.g. one handler forgets ErrNoStep).
- **Proposal:** One `mapError(err) (status, code)` table in errors.go that `s.failed` consults for all known `db.Err*` sentinels and `StepProblem`; handlers then reduce to decode, call, `failed`, write. Generics helper `mapList(list, toBody)` for the list conversions. No new dependency.
- **Size:** S
- **Impact:** medium - shrinks the 586-line run.go and 400-line session_template.go and makes error behavior uniform.
- **Open question:** None.

### Validation duplicated between db and client, and inside the server
- **Kind:** implementation
- **Evidence:** client/src/lib/run.ts:74 `cleanSet` vs server/db/run_set.go:41 `CheckSets`; client climb fields vs server/db/climb.go:80 `Clean`; server/db/session_template.go:93-206 and run_body.go:66-127 and run_set.go:160-177 each walk sections -> items (-> choice options) by hand.
- **Problem:** Four separate traversals of the same `Sections/Items/Choice` tree in db means each new step kind (e.g. the recent hang blocks) must be added in several walkers. The client copies server limits for sets (rep counts, seconds) by hand.
- **Proposal:** Give `RunBody` an `Each(func(*Step))`/`Steps()` iterator (module in run_body.go) and rewrite the walkers on it. Publish validation limits once (a `limits` object in GET /grades or a new /meta response) so the client reads them instead of duplicating constants. Note: Climb `sent` is already computed once on the server and sent; that is the right pattern to copy.
- **Size:** S
- **Impact:** medium - locality: a new step kind touches one place.
- **Open question:** None.

### N+1-style reads: GetRun fires three queries, is called per request
- **Kind:** implementation
- **Evidence:** server/db/run.go:397-409 (`withLog`: run row, then runSets, then runClimbs); run_set.go:131-160 (`lockRunBody` re-reads the whole body each set write).
- **Problem:** Not a true N+1 (ExerciseHistory in history.go batches with `ANY($3)` correctly), but each set save through replaceSets locks and re-reads the full run body, which a phone sends on every set while training. Fine at this size; flag for when a run holds hundreds of rows.
- **Proposal:** Leave as is; only add a benchmark in run_set_test if saves ever feel slow. Do not optimise now.
- **Size:** S
- **Impact:** low - recorded so nobody "fixes" it by accident.
- **Open question:** None.

### Test seams are thin on the client where routes hold logic
- **Kind:** implementation
- **Evidence:** vitest covers lib/*.ts (runState.test.ts 840, progress.test.ts 592, audio.test.ts 346) but nothing under client/src/routes; Today page (routes/(app)/(tabs)/+page.svelte, 515 lines, 22 `$derived`) has todayLoad.test.ts only for the loader.
- **Problem:** Logic in route files cannot be tested through any interface. The two largest routes (run/[id] 790, progress 695) are where the logic sits.
- **Proposal:** Falls out of the two moves above: extract view-model modules (progress, run edits, today) so the `.svelte` files hold none. Add a size lint (warn above 400 lines) so it stays that way.
- **Size:** M (combined with the above)
- **Impact:** medium - test surface grows without a browser or component harness.
- **Open question:** Is a component test harness (vitest browser mode) wanted, or keep to pure modules?

### Shallow pass-through modules to delete
- **Kind:** implementation
- **Evidence:** client/src/lib/id.ts, haptics.ts, wakeLock.ts, tabs.ts and tabs.test.ts, Section.svelte/Checkbox.svelte/Stepper.svelte (candidates; not read in depth); api layer's `toRunBody` in run.ts:176.
- **Problem:** Unverified by the deletion test; listed so the lead can decide. Several are single-function modules whose interface is the whole implementation.
- **Proposal:** Run the deletion test on each; inline those used in one place. Low priority nit group.
- **Size:** S
- **Impact:** low - tidiness only.
- **Open question:** None.

## Top 3
1. **Whole-history runs list on every tab change** - the only finding where cost grows with account age and lands on the most-used path; a small open-run endpoint is cheap.
2. **Run state edits out of the run route into runState/drag modules** - turns the `openRun` rule into an interface and puts the largest untestable file behind a test surface.
3. **Progress view-model module** - the hottest recently changed code; one interface to test the whole computed view instead of 25 exports plus a 700-line route.
