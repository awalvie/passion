# QA review of builder A (backlog 1, 2, 3, 7, 8)

Own DB: `passion_test_qa`. Run: `TEST_DATABASE_URL=postgres:///passion_test_qa?host=$PWD/.pgdata go test -count=1 ./server/...` and `cd client && npx vitest run src/lib/runState.test.ts`.
Tests only added (server/db/run_test.go, server/api/run_test.go, client/src/lib/runState.test.ts). Failing ones are named `QA GAP` (client) or flagged below.

## Gaps (all currently failing tests)

| # | Gap | Test | Severity | Suggested fix |
|---|-----|------|----------|---------------|
| 1 | A revision above int4 (3000000000) makes `UpdateRun` fail to encode: API answers 500 | db `TestUpdateRunHugeRevisionIsStaleNotAnError`, api `TestUpdateRunRefusesAnImpossibleRevision` | nit (500 for caller error) | In `UpdateRun` (or `runRequest` validation) treat a revision outside 0..MaxInt32 as `ErrStaleRun`/422. |
| 2 | A refused write stays in `refusedWrites` after the same url is sent again and accepted. SaveStatus keeps its count; Log out warns about changes the server has | client `QA GAP (wrong state): a refused write stays in the list...` | wrong state | In `flush`, on success drop `refusedWrites` with the same url. |
| 3 | Discard drops the write but the phone still shows the refused set | client `QA GAP (wrong state): Discard leaves the phone showing a set...` | wrong state | `dropRefused` should re-GET and merge (or remove the refused sets/climbs locally). |
| 4 | `readStored` deletes a copy whose `v` is not 1 (an older cached build after a newer one wrote it, or a rollback) with its unsent writes | client `QA GAP (loses data): a copy of a newer version is deleted by a plain read` | loses data | Delete only corrupt JSON. Leave an unknown version in place and treat the run as not stored. |
| 5 | `unsentWrites()` reads that copy as empty, so Log out does not warn and `clearRunStorage` wipes it | client `QA GAP (loses data): an unreadable copy with unsent writes is not counted...` | loses data | Count keys with an unknown version as at least 1, or parse `writes` without the version check. |
| 6 | After a failed `setItem` the old stored copy stays. Once the queue flushes, a reload replays its older writes over newer ones (set 8 reps reverts to 5) | client `QA GAP (loses data): after storage fails, the old copy replays...` | loses data (rare) | In `#store` catch, `removeItem` the key as well as setting `storageFailed`. |
| 7 | Two tabs share one `passion-pending:<id>` key; the last `#store` overwrites the other tab's queue. Offline, closing one tab loses its sets | client `QA GAP (loses data): two tabs offline keep one queue...` | loses data (needs offline, two tabs) | Re-read the stored queue and merge before writing, or listen to the `storage` event and reload. |

## Found by reading, not tested

- Finish form (`SessionJournalForm.svelte`) clears only `openRun.refused` (the text), then `forget()` drops `refusedWrites`. An earlier refused set is lost silently on Finish. Fix: block Finish, or ask, when `openRun.refusedWrites.length`.
- Sets and climbs carry no revision. Two devices logging the same step replace each other's sets (pinned by `TestSetWritesDoNotMoveTheRevision`). An old client sending no revision is unprotected, by design.
- `mergeServer` restores a step the phone deleted on purpose if the server still has it. Documented in its comment.

## Coverage that passes

- db `TestUpdateRunTwoBodiesFromOneRevisionOnlyOneWins` (concurrent bodies from one revision: one wins).
- db `TestStaleBodyAfterFinishIsRefused` (Finish bumps revision; FinishRun locks the row, so it cannot interleave with a body write).
- db `TestUpdateRunWithoutRevisionIsAcceptedAndBumps`, api `TestUpdateRunWithoutRevisionIsAccepted` (absent and null revision).
- api `TestUpdateRunStaleAnswersInTheErrorShapeAndHidesOthersRuns` (409 shape, 404 for another's run).
- client: two devices on a fake revision-checking server converge; 409 merge with a server-only step and phone-only queued sets; stored copy with no revision; 409 forever stalls and keeps the write; Retry refused again keeps the list; quota on the first write still reaches the server.
