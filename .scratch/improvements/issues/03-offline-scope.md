# How much of Passion must work with no signal?

Type: grilling
Status: resolved

## Question

The run queue protects a session already open. Two gaps remain: the app cannot cold-start offline (no service worker), and Start needs the network (`POST /runs`, never retried). How far should offline go, and do we accept a service worker's costs?

Sub-questions:

- Add a service worker at all? It brings an update flow: a climber can be on an old build until the new worker takes over.
- Offline Start for which sessions: only ones planned or in the library and already cached on the phone, or also an open (blank) session?
- Is offline Today enough (the plan as last seen), or should History and Progress also read from a cache?
- Keep `POST /runs` for other API clients beside a new `PUT /runs/{id}`, or replace it?

## Options

1. **Shell + Start.** Service worker precaches the build and serves the shell; Start becomes an idempotent `PUT /runs/{id}` with a client id, queued like every other write; Today shows the last plan it loaded. History and Progress say "No signal". Two M items.
2. **Idempotent Start only.** No service worker. Start survives a flaky signal and retries safely, but a cold launch with no signal still fails.
3. **Full offline.** Everything cached and readable. Large; the whole-history fetches make this the opposite direction from paging (backlog item 35).
4. **Leave it.**

## Recommendation

Option 1, with offline Start for any session whose template is on the phone plus a blank session, and `POST /runs` replaced (one client exists). The worker should take over on the next launch, never mid-session. If the owner's gyms always have signal, option 2 is the cheaper honest choice.

## Unblocks

Backlog items 4 and 5; shapes item 35.


## Answer

Option 1: a service worker, offline Start for any template on the phone plus a blank session, and POST /runs replaced by a client-id PUT. The worker takes over on the next launch, never mid-session. Consulted: product, qa, Fable. Why: the owner has not said the gyms always have signal, and a lost session costs more than the worker. The owner can overrule to option 2.
