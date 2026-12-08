# What should the climber see when something logged cannot be saved?

Type: grilling
Status: resolved

## Question

Three cases lose or risk logged data today, and each needs a decision on what the climber sees and may do:

1. **The server refuses a write (404/422).** The write is dropped; `SaveStatus` shows "Not saved: <last message>" with OK. The set stays on screen but is not on the server.
2. **Log out with unsent writes.** `clearRunStorage()` deletes them without a word.
3. **The phone's storage is full or blocked.** The local copy stops updating silently.

For each: do we warn, block, or offer a choice? And is a per-item list ("2 sets did not save") wanted, or one line?

## Options

**Refused writes**
- a. Keep them in a list; `SaveStatus` shows a count with Retry and Discard. Honest, but adds a small flow in the middle of a session.
- b. Keep today's one-line notice, but also take the refused set off the screen, so the phone never shows what the server lacks. Simpler; the climber re-enters it.
- c. As today.

**Log out with unsent writes**
- a. Try to send first; if that fails, confirm: "N changes have not reached the server. Log out and lose them?"
- b. Block log out until they are sent.
- c. Log out but keep the run's storage, tied to the account id, and send it at the next sign-in by the same account.

**Storage failed**
- a. A standing notice in `SaveStatus`: "This phone cannot keep a copy. Stay online."
- b. Nothing (as today).

## Recommendation

Refused: a. Log out: a (b can trap someone on a shared phone with no signal; c is the most code). Storage: a. One wording pass by the copy agent over all three.

## Unblocks

Backlog items 2, 3 and 7.


## Answer

Refused: a. Log out: a. Storage: a. Copy agent does one wording pass over all three. Consulted: qa, product, Fable. Why: no option traps a climber on a shared phone, and a is the least code.
