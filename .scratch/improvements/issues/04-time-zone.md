# How should the account's time zone change?

Type: grilling
Status: resolved

## Question

The zone is set once at sign-up and decides each run's date, "today", the week edges and the stale-run cutoff. There is no way to change it. What should happen when the climber moves or travels?

Sub-questions:

- A Profile field only, or also a prompt when the device's zone differs from the account's?
- On a trip: should the account follow the device automatically, or stay on home time until told?
- When the zone changes, do past runs keep the date they were logged on? (Each run stores its own zone and local date.)
- Do planned sessions and repeats keep their calendar days?

## Options

1. **Profile field only.** Smallest. The climber must know to look.
2. **Field plus a one-time prompt** on Today when the device zone differs: "You seem to be in Lisbon. Use Lisbon time?" with "Not now". Cheap and discoverable.
3. **Always follow the device.** No setting. A laptop left on another zone, or a VPN, silently shifts days.

## Recommendation

Option 2. Past runs keep their dates; planned sessions keep their calendar days.

## Unblocks

Backlog item 6.


## Answer

Option 2: past runs keep their dates; planned sessions keep their calendar days. Consulted: qa, Fable. Why: dates the climber already saw must not move.
