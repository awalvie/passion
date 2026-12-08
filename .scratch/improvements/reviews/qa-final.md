# QA final: wayfinder/improvements

Run 2026-12-03. App on :8090 (rebuilt, reseeded with -reset). Phone viewport 390x844 @2x, Playwright/Chromium.
Screenshots: `.scratch/improvements/screens-after/e2e-*.png`.

## 1. Suites
- Go `go test -p 1 -count=1 ./...` on fresh DB `passion_test_final`: all 11 packages with tests ok, 0 failures (279 top-level tests pass).
- Client `pnpm check`: 442 files, 0 errors, 0 warnings.
- Client `pnpm test`: 25 files, 366 tests, all pass (before my change 25 files / 366; I changed one existing test, added no new one).

## 2. Browser checks
| | Check | Result | Evidence |
|---|---|---|---|
| a | Service worker | PASS | Worker activated, page controlled. Cache `shell-<version>` holds 133 shell entries, 0 under /api. Offline `/api/v1/accounts/me` fetch fails, `caches.match` of it is false. Offline reload of /profile and /plan loads the shell (app shows its "No signal" state). e2e-a-offline-deeplink.png. Minor: the tab title reads "Something went wrong" on that state. |
| b | Offline start | PASS after fix (see bug 1) | Offline: Start Lead from Today, Send a climb, log shoulder-rotation sets, Done. Online: runs 58 -> 59, one Lead run, 1 climb, 4 set rows, steps On-Wall Warmup and Seated Shoulder Rotations done. e2e-b-*.png. Before the fix the first PUT was 422 and the climb PUT 404 forever. |
| c | Worker update | PASS | Build version 1796254961912 -> 1796255745218, service-worker.js bytes changed. Mid-session (on a run page, update check forced): new worker `waiting`, old stays active and controlling, both caches present, page not reloaded. After closing all pages and opening a new one: new worker active, old cache deleted. e2e-c-*.png. |
| d | Two tabs, one run | PASS | Same context, offline, set logged in each tab (Shoulder Rotations in tab 1, Hammer Curl in tab 2), back online: server has both (4 + 2 rows), both steps done. e2e-d-*.png. |
| e | Refused write on Finish | PASS | Queued write with reps -4 (server answers 422 "cannot be negative"). Finish > Finish shows the Sheet "1 change did not save" with Retry, Discard and finish, Cancel. e2e-e-*.png. |
| f | Export | PASS | Download `passion-export-2026-12-03.json`, `version: 1`, 59 runs = API run count, 359 run_sets, 251 climbs, no password data in `account`. |
| g | Time zone | PASS | Oslo -> Pacific/Auckland: account zone saved, all 59 runs keep their `local_date`, History text identical (Sun 29 Integrated Strength stays on the 29th although 17:30 Oslo is the 30th in Auckland). Restored to Oslo. |
| h | Assessment | PASS | Finger Test, body weight 78, Max Hang with +20 kg, 7 s. After finishing, Progress > Strength shows Tests card "Test: Max Hang (20 mm Edge)" 125.6% / 98 kg ("First test"). Endurance Test repeaters step shows "80% of your last max hang: 78.5 kg total, 0.5 kg added" (80% of 98 = 78.4, rounded to the half kilo). e2e-h-*.png. Note: the test also appears in "Best set a session" (1 x 20 kg). |
| i | One-arm alternate, per-side load | PASS | Custom exercise (sides alternate, 2 reps, 3 s). Timer order: LEFT rep 1, rest, RIGHT rep 1, rest, LEFT rep 2, rest, RIGHT rep 2. Sheet "Different per side" L 5 / R 10; saved as two rows, row 1 weight 5, row 2 weight 10, 2 reps each. e2e-i-*.png. |

## 3. Bugs found
1. HIGH, fixed. Starting a scheduled session from Today (every Today Start) queued its first write `PUT /runs/{id}` with both `template` and `scheduled`. The server rejects that pair (422 "template comes from the scheduled session, so leave it out"). Result: the run never reached the server, every later set/climb write 404'd and ended "N changes not saved"; online or offline. Cause: `runState.svelte.ts` `made` object; the existing test asserted "sends both ids" and only checked `scheduled`, so it hid it.
2. LOW, not fixed. Offline state page title is "Something went wrong" although the content says "No signal".
3. LOW, not fixed. Send on a climb with no grade is stored `sent:false` (goes ["send"], no grade system). Looks by design.

## 4. Fixes I made (production code)
- `client/src/lib/runState.svelte.ts`: `made` now sends only `scheduled` when the run comes from a scheduled session, else `template`:
  `run.revision === 0 ? (run.scheduled ? { scheduled: run.scheduled } : { template: run.template }) : {}`.
- `client/src/lib/runState.test.ts`: the scheduled-start test now also asserts the body has no `template`. Verified it fails without the fix and passes with it.
- Slip to disclose: while proving the test I ran `git stash -- runState.svelte.ts` and popped it straight back; the working tree is intact (diff unchanged apart from my line).

## State left
App on :8090, reseeded, no live run. Scratch scripts in the session scratchpad (`ea`..`ei1.cjs`, `n2.sh`, `restart_noseed.sh`, `reseed.sh`).
- QA scratch exercise 'QA Alt Hang' and template 'QA Alt' were retired after check i (they cannot be deleted).

## Minor fixes

1. Ungraded climb stored `sent: false`: intended, no change. `Climb.Sent()` (server/db/climb.go) is "graded and has a send go"; it has been so since commit 03c32a8, before this branch. An ungraded climb is a note; its send go is still kept in `goes`.
2. Offline page: the tabs error route already showed `Offline`; the root `client/src/routes/+error.svelte` (run, journal, templates, auth pages) did not. It now shows `Offline` ("No signal", Retry) when the error message is `No signal`, with the title "No signal".
3. Tests in Strength: `loaded()` in progress.ts now drops sets with `test` set, so `lifts()` omits them (DatedSet gained optional `test`). Vitest case added to the `lifts` test (a `maxhang` load test is not listed). check and test green; no server change.
