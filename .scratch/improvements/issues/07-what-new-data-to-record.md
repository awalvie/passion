# What new data should a session record?

Type: grilling
Status: resolved
Blocked by: 05

## Question

Some figures cannot be computed because the data is not captured. Every new field costs a tap in the gym, a migration, and a place in the offline queue. Which are worth it?

Candidates:

- **Bodyweight** (Profile, or a dated log): relative strength, hang load as % of bodyweight.
- **Edge size and grip on a hang set:** a 20 mm hang and a 15 mm hang at the same load are not the same.
- **A climb's identity across sessions** (a label or a project): tries and sessions to send a project.
- **Label on a climb** ("green, door wall") and the **centre** a session happened at.
- **Stars or feel per climb:** the column exists, with no input.
- **Seen it before** (onsight against flash).
- **Time of each go:** rest between tries, pace. The largest change; `goes` is a plain array.
- **Style tags** (crimp, sloper, slab…): "what am I weak at".
- **Pain or finger-health flag** per session.

## Options

1. **Hang-first:** edge size and grip on a set, bodyweight on Profile. Serves the hang timer work and the Strength view.
2. **Project-first:** a label that links a climb across sessions, plus stars and the centre.
3. **Both 1 and 2,** nothing else.
4. **None now:** ship the metrics that need no new data and see what is missed.

## Recommendation

Option 3, each field optional and remembered from the last entry so it costs no tap when unchanged. Leave per-go times, style tags and the pain flag until a metric that needs them is asked for.

## Unblocks

Backlog items 21 and 40; parts of 16.


## Answer

Option 3: each field optional and remembered from the last entry. Per-go times, style tags and a pain flag wait for a metric that needs them. Bodyweight is decided in the assessments decision. Consulted: metrics, scout, Fable.
