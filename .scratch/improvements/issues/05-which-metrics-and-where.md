# Which new metrics, and where does each one show?

Type: grilling
Status: resolved

## Question

The owner's complaint is that History and Progress "are just stats". Discovery found many figures we can compute from data already stored. Which ones does the owner want, and on which screen does each live?

Candidates (all from existing data):

- A. Climbs and tries per session; tries per climb; tries per send; share of sends on try 1, 2, 3, 4+.
- B. Send rate and median tries per grade; a "limit grade".
- C. Hang work: weekly time under tension, best load at a target time, sessions since the last best, left against right.
- D. Consistency: sessions a week, streak of weeks, days since the last session, a 12-week strip.
- E. Volume by grade zone (easy, hard, limit) per week.
- F. Journal numbers: RPE and energy trend, one plain flag.
- G. Board and angle breakdowns.

Also to settle:

- Naming: Climbs = rows, Tries = goes, Sends = sent rows, with n shown beside every rate. Does "Every go / Once a session" stay as a switch, or become two named figures?
- Places: Progress views (Time, Climbs, Grades, Strength), the 4-week `TrendTile`s, History's rows and tiles, a finished session's own summary, Today. Is a fifth Progress view acceptable, or must each figure fit one of the four?
- A session summary: should a finished session show its own figures against the climber's usual (tries per send this session against the 4-week average)?

## Options

1. **Small first cut:** naming and n, then A on the Climbs view and in a session's summary, B under the pyramid in Grades, C in Strength. D, E, F later.
2. **Everything A to F**, with a new Progress view for D and F.
3. **Session summary first:** put the new figures on the finished session, where the owner looks right after training, and leave Progress alone for now.

## Recommendation

Option 1, with D as two `TrendTile`-style figures on Today rather than a new view. G last. This is a UX question with real layout cost on a phone; a prototype of the Climbs and Grades views should follow the answer before any spec.

## Unblocks

Backlog items 13 to 19 and 45; feeds tickets 06 and 07.


## Answer

Option 1, with D as two TrendTile figures on Today, and G last. Consulted: metrics, scout, Fable. Why: it is exactly the owner's ask (attempts per climb, climbs per session) from fields we already record. A prototype of the Climbs and Grades views comes before any spec.

## Prototype review (lead)

Prototype: `.scratch/improvements/prototypes/metrics/`. Picks:

- **Today:** Sessions a week plus **Climbs a session** (the owner's own words), not Longest rest. A rest tile's arrow has no clear good or bad direction and needed a sentence to explain it. Rest days move to Progress > Time.
- **Climbs:** variant A (tiles for Per session and Per climb, then Sends by try). Fixes: hide a "4th+" share of 0%; single space in "Sent of 146 climbs".
- **Grades:** variant B (rows of sent/tried with rate and tries to a send).
- **"Sends fall under half at G" rule:** G is the easiest grade with at least 5 climbs and a send rate under 50%. A row with fewer than 5 climbs shows its numbers in `text-ink-2` with "few climbs", and never sets G. With the seed: boulders 7a (7/18), routes 7a+ (1/7). Reason: an honest, simple rule; smoothing hides the real 39% at 7a.
- Climbs | Tries switch wording and n beside every rate: accepted.

Ready to build after builder C finishes (it owns the route files).
