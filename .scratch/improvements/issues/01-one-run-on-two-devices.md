# Is one running session on two devices supported?

Type: grilling
Status: resolved

## Question

Should Passion support the same unfinished session open on two devices or tabs at once (phone in the gym, laptop or a second tab left open), or is "one device per running session" the rule?

Today nothing enforces either. `PUT /runs/{id}` replaces the whole body and then deletes every set and climb whose step the body lacks, with no check that the sender had the latest copy. An old copy can delete what the other device logged, with no error.

## Options

1. **Revision check (409 on stale).** The body PUT carries the run's `updated_at` or a counter; a stale one is answered 409, and the client refetches and replays its queue. Both devices work; the later one adapts. Size M. Touches the offline queue's replay, which needs care and tests.
2. **Never prune on a body PUT.** Sets and climbs are only deleted by an explicit skip or delete. Simple on the server, but a step removed on purpose leaves orphan rows to clean some other way.
3. **Single device, enforced.** A run remembers the device that opened it; another device sees it read-only with "Take over". Clear to the climber, but new UI and a new concept.
4. **Leave it.** Accept the risk as rare for one owner with one phone.

## Recommendation

Option 1. It closes the only path where the server destroys logged data without saying so, it costs no new UI, and it also protects a single phone whose PWA and browser tab both hold the run.

## Unblocks

Backlog item 1.


## Answer

Option 1 as recommended. Consulted: qa (reliability report), Fable (backlog). Why: it is the only path where the server destroys logged data without a word, and it needs no new UI.
