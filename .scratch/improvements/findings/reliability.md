# Reliability, correctness and test gaps

Method: read-only survey. `make test` could not run here: Go DB tests fail with "TEST_DATABASE_URL is not set" (needs the nix shell + `make db-up`), and `npx vitest` fails with ERR_MODULE_NOT_FOUND (client `node_modules` not installed). Non-DB Go packages (grades, password, token, web) pass. No test failures were observed; the suite was not run end to end, so treat green as unverified.

### Account time zone is fixed at sign-up
- **Kind:** product
- **Evidence:** server/api/api.go:43-46 (only `GET /accounts/me` and `PUT .../grades`, no way to change timezone); server/db/account.go:72-85; server/db/run.go StartRun computes `local_date` from `a.timezone`; client/src/lib/plan.ts:109 `localToday(account.timezone)`; client/src/routes/(auth)/signup/+page.svelte:38 captures the browser zone once.
- **Problem:** A climber who moves, signs up on a laptop with a VPN/wrong zone, or travels for a trip gets every run's `local_date`, "today", week boundaries, stale-run cutoff (4am rule) and Today/Plan highlighting computed in the wrong zone, with no fix. A late-evening session lands on the next/previous day, which moves it across week buckets in Progress and across cycle days. Wrong numbers, silently.
- **Proposal:** Add `PUT /api/v1/accounts/me/timezone` (validated with `knownTimezone`) and a Profile field. Decide separately whether `local_date` of already-stored runs is recomputed (it is stored per run, so old rows stay correct for their zone, which is the right default). Test: run started at 23:30 local before/after change.
- **Size:** S
- **Impact:** high, wrong dates/weeks for anyone whose zone differs from sign-up, and no recovery path.
- **Open question:** Should the app also warn when the device zone differs from the account zone?

### Stale whole-body PUT can delete logged sets (two tabs or two devices)
- **Kind:** implementation
- **Evidence:** server/db/run.go UpdateRun (`prune(... "run_set"...)`, `prune(... "climb"...)` after replacing `body`); client/src/lib/runState.svelte.ts load() 78-100 and #queue/flush 449-533; no version/ETag on `PUT /runs/{id}`.
- **Problem:** The body PUT replaces the entire run and then prunes sets/climbs for steps absent from the body. The phone copy wins on load if it has unsent writes, and the queue is per-tab memory plus a shared localStorage key. If the same run is open in a PWA and a browser tab, or on phone and laptop, a stale tab's body (older sections, e.g. before a step was added) can delete sets and climbs logged from the other. Also `load()` while writes empty does `this.writes = []` after the await (line 96), wiping a write queued during the GET.
- **Proposal:** Cheap guard: send `updated_at` (or a revision counter) with the body PUT and answer 409 when stale; client refetches and re-applies queue. Alternative: do not prune when the step still exists on the server run and was written by sets (only prune steps the stale body dropped on purpose via an explicit removed list). Also snapshot `this.writes` before the GET in load. Tests: Go test with two bodies in sequence; vitest test "write queued during load GET survives".
- **Size:** M
- **Impact:** high, this is the one path where logged data is destroyed server-side without an error.
- **Open question:** Is multi-device simultaneous use of one running session a supported case, or is single device the rule?

### A refused (404/422) queued write is dropped, with only a text message
- **Kind:** implementation
- **Evidence:** runState.svelte.ts flush 497-515: 404/422 remove the write and set `refused`; only SessionJournalForm.svelte:73 reads `refused` (at finish).
- **Problem:** During the session a refused sets/climb write is thrown away; the phone copy still shows the set, the server does not. The climber only learns at Finish (and only the last message). If the cause is transient-looking server validation (e.g. body not yet containing the step because a body write was refused first), every dependent set write 404s and is dropped, so a whole exercise could be shown locally but never saved, and Finish then reports only an error string after `settle()` returns true.
- **Proposal:** Keep refused writes in a `refusedWrites` list instead of deleting; surface them in `SaveStatus` ("2 sets did not save") with Retry/Discard; on 404 for a set/climb write, re-queue the body write once before dropping. Test in runState.test.ts: body 422 then sets 404 should not lose sets silently.
- **Size:** M
- **Impact:** high, silent loss of logged sets in an edge case, undetectable mid-session.
- **Open question:** None.

### Starting a session offline is impossible, and never retried
- **Kind:** product
- **Evidence:** runState.svelte.ts startRun 520-527 (`POST /runs`, "never retried"); server `POST /runs` has no client-chosen id (compare PUT-with-id writes elsewhere); api `request` has no timeout on that call.
- **Problem:** In a gym with no signal the climber cannot press Start, which is the case the offline queue was built for. A POST that times out after the server created the run duplicates on retry, which is why it is not retried, so the user is left guessing.
- **Proposal:** Make start idempotent: `PUT /api/v1/runs/{id}` with a client uuid (as climbs and journal already do), so the client can create the run locally, queue it, and retry safely. Add the api test "same PUT twice yields one run" (the QA checklist already requires retry-safe client-id writes).
- **Size:** M
- **Impact:** high, offline start is the most common real-world failure for a climbing app (basements, crags).
- **Open question:** Keep POST for API clients too, or replace it?

### Untested handlers and logic
- **Kind:** implementation
- **Evidence:** No `climb_test.go` or `set_test.go` in server/api (climbs/sets are covered only inside run_test.go: TestClimbs, TestReplaceSets, TestListClimbs, TestListSets). No dedicated tests for: FinishRun status backfill when the body has a step with sets but status null, finishing twice, `finish` on someone else's run (TestSomeoneElsesRunIsOutOfReach may cover reads; verify finish/sets/climbs routes); repeat top-up across timezone and DST (server/db/repeat.go TopUpRepeats uses `localToday` + `built_until`); `unsaved.ts` guard (unsaved.test.ts exists, but the `agreed` redirect path is worth confirming); `wakeLock.ts` and `audio.ts` visibility paths (audio.test.ts exists, wakeLock none); TimerPlayer leave/back (`leftAt`) logic lives in the component and is only covered through timeline.test.ts helpers, not through the visibilitychange wiring; `isStale` around DST and the 04:00 cutoff (check run.test.ts); `goals.ts` month boundaries.
- **Problem:** The highest-stakes paths (finish, step status backfill, timer resume after phone sleep, top-up of repeating sessions that never run out) have the thinnest direct tests.
- **Proposal:** One QA ticket: (1) Go: FinishRun table test (set-only step -> done, unreached -> skipped, idempotent finished_at, cross-owner 404); owner-scope test for every `/runs/{id}/...` route; (2) Go: TopUpRepeats across a DST week and an account in UTC+13; (3) vitest: extract the TimerPlayer leave/back clock handling into timerStore/timeline so it can be tested with a fake `Date.now` (sleep 30 min mid-hang, expect hold after prep); (4) vitest: isStale at 03:59/04:00 and DST change nights; (5) wakeLock re-acquire on visibility.
- **Size:** M
- **Impact:** medium, these guard the data-loss and wrong-number paths above.
- **Open question:** None.

### Timers use wall-clock `Date.now()`, so a clock change shifts them
- **Kind:** implementation
- **Evidence:** TimerPlayer.svelte:35,41,53,62,83 (200 ms `setInterval` of `Date.now()`); timerStore.ts stores `endsAt` epoch ms; audio cues in audio.ts:28 use `setTimeout`.
- **Problem:** The design (end times, not counters) correctly survives sleep and reload. But it follows the phone's wall clock: an automatic network time correction, DST (not an issue for epoch) or manual change can jump a hang or rest; and cues scheduled with `setTimeout` do not fire while the tab is backgrounded or the screen locked, so a rest-end beep is missed (the visual is right on return). `readTimers` has no schema check, so a timers blob from an older build with a different shape is cast and used.
- **Proposal:** Use `performance.timeNow` offset only for display smoothing, keep epoch for persistence; for locked-screen alerts schedule a local notification (Capacitor) or accept and document; validate the parsed `Timers` shape in `readTimers` (drop on mismatch, as `readStored` does for runs).
- **Size:** S (validation) / L (notifications)
- **Impact:** medium, wrong rest/hang time is annoying but nothing is lost; missed rest cue is a core-use annoyance.
- **Open question:** Is the Capacitor wrapper shipped, so native notifications are available?

### localStorage run copy: no cap, no schema version, one parse risk
- **Kind:** implementation
- **Evidence:** runState.svelte.ts readStored 40-47 (`JSON.parse` cast to `Stored`, only a catch-all), #store 421-440 swallows quota errors silently; storedRuns() is read on Today.
- **Problem:** A full or blocked storage silently stops the phone copy being updated (the comment accepts this), so the "gym with no signal loses nothing" promise is false after that point and nothing tells the climber. A copy written by an older/newer build with different field names is trusted. Unfinished runs of days past are never evicted on their own (only discard/finish/sign-out).
- **Proposal:** Track `storageFailed` in OpenRun and show it in SaveStatus; add `v: 1` to `Stored` and drop unknown versions; list stale stored runs (isStale) on Today with a one-tap discard (it partly exists).
- **Size:** S
- **Impact:** medium, low-probability but total loss when it hits.
- **Open question:** None.

### Smaller correctness nits (group)
- **Kind:** implementation
- **Evidence:** `load()` fetches the server copy even when the phone copy has no writes, dropping `this.#openedAt` only if absent (OK) but not reconciling `finish` flags; flush on a 401 sets `stalled` and navigates to /login while the queue stays in localStorage (good) but the next sign-in as another account would flush the old account's writes until `clearRunStorage` runs only on explicit sign-out; `dates.ts yearSpan` uses `Date.parse` of date-only strings (UTC, fine) but `ExerciseHistory.svelte:47` uses the device-zone `new Date().getFullYear()` to decide when to show a year (wrong around New Year in another zone); `progress.ts:44` ISO round-trip check is fine. `discardRun` confirms with `confirm()` (blocked in some webviews).
- **Problem:** Several small mismatches between device zone and account zone, plus the expired-token-then-other-account path.
- **Proposal:** Clear `pendingPrefix` entries on any `clearToken()` caused by 401 when a different account signs in (store the account id in `Stored`); use the account zone for the year check.
- **Size:** S
- **Impact:** low
- **Open question:** None.

## Top 3
1. **Stored-write drop on 404/422 and the stale body PUT pruning** (findings 2 and 3): the only paths that lose logged sets without telling the climber; fix with a refused-writes list plus a revision check.
2. **Idempotent offline start** (`PUT /runs/{id}`): makes the offline story complete where climbers actually have no signal.
3. **Account time zone editable** (plus a QA ticket for FinishRun/top-up/timer-resume tests): cheap, and it fixes wrong dates and weeks for anyone who moves or signed up in the wrong zone.
