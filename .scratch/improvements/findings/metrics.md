# Advanced training metrics

Owner's complaint: History and Progress "are just stats". They show counts and rates but not the
questions a climber asks: how many tries does a send take, how much do I climb a session, am I
getting stronger on the hangboard, where does my sending stop.

## 1. What is recorded today (raw fields)

Per session, table `run` (server/db/migrations/00008_run.sql):
started_at, finished_at, local_date, timezone, elapsed_seconds, place (free text), template,
name, plan/body (jsonb), and the journal columns sleep (1-5), energy (1-5), rpe (1-10), focus
(strength/endurance/technique/projects/general), setting (indoor/outdoor), went_well,
next_focus, notes.

Per climb, table `climb` (00010, 00020, 00023, 00028): one row per boulder/route, not per go.
discipline (boulder/sport/trad), setting, board (kilter/moon/tension/spray/custom), angle (0-90,
board only), rope_style (lead/top_rope/auto_belay/auto_belay_rope/follow), grade + grade_system
(font/v/french/yds) + grade_rank, `goes text[]` (ordered 'attempt'|'send'), seconds (time on the
climb), stars (1-3), focus (free text), notes, position (order in the session), created_at.
`sent` is derived (server/db/climb.go:41): graded AND any go is 'send'. Ungraded climbs are never
a send.

Per set, table `run_set` (00009, 00022): run, step, number, exercise, reps, seconds (one time for
every rep), rep_seconds[] (ladder), weight_kg (negative = assistance, 0 = bodyweight).
exercise.per_side marks unilateral work. The step (name, kind, tags) lives in run.body jsonb.
Catalog hangs also carry rep_seconds, rep_rest_seconds, set_rest_seconds, prep_seconds, but these
are plan values, not logged.

Not stored anywhere: bodyweight, per-climb timestamp (only created_at, which is when it was
saved), edge size, hold type, grip, wall/section/route name, rest between climbs, beta seen
before the go (so onsight cannot be told from flash), fall/hangdog marker, pain.

## 2. What is shown today

- Progress (client/src/routes/(app)/(tabs)/history/progress/+page.svelte, lib/progress.ts):
  - Time view: hours per week bars, hours by session type.
  - Climbs view: boulders/routes counted per week (Every go vs Once a session), send rate and
    flash rate lines per week, "Where you climbed" mix.
  - Grades view: hardest send per week, pyramid (sent or tried) per discipline.
  - Strength view: per exercise, best set per session (kg, else seconds under load, else reps),
    latest value and change since the first session.
  - Four 'Last 4 weeks' TrendTiles: hours/week, climbs/week, send rate, flash rate.
- History list: a row shows top send, number sent, climb count, length; three thumbnail tiles
  (Time, Climbs, top grade) over 10 weeks.
- Exercise history page: every set per session, headline best, ExerciseHistory chart.
- Journal fields sleep, energy, rpe, focus, went_well are stored and shown on the session and in
  the journal, but no chart or tile reads them. climb.stars has no input in the UI (ClimbsPlayer
  passes the old value through, line 111) and is never read. angle is shown on the card only.

Gaps against the owner's complaint: nothing divides. There is no per-session figure at all
(climbs per session, attempts per send, duration per climb), no per-grade rate, no hang load
or time-under-tension total, no consistency view.

## 3. Metrics derivable from data we already have

Notation: a "climb" is one row of `climb`. tries = max(1, goes.length) (the existing `tries`
helper, progress.ts). sent = grade_system != null AND 'send' in goes. A session means a finished
run (finished_at not null); all existing endpoints already filter on that.

### Climbs per session
- **Kind:** product
- **Formula:** unique climbs / finished sessions that logged any climb, over the range.
  Also tries per session = sum(tries) / the same sessions. Split boulders and routes.
- **Fields:** climb.run, climb.goes, climb.discipline; run.finished_at.
- **Evidence:** progress.ts:155-160 and :250-260 (`counts`) already counts per week; nothing
  divides by sessions. History rows show the count per row only.
- **Size:** S. **Impact:** high, it is one of the two things the owner named.

### Attempts per climb and per send
- **Formula:** attempts per climb = sum(goes.length) / count(climbs). Tries per send =
  sum(goes.length of sent climbs) / count(sent climbs). Average goes to send for a first send
  = mean(index of first 'send' + 1) over sent climbs. Report by discipline and by grade band.
- **Fields:** climb.goes, grade_system, grade_rank, discipline.
- **Note:** `goes` is the only place attempts live, so this is exact. A climb done in loops has
  many 'send' entries; use the index of the first send for effort-to-send, and count every
  'send' for volume.
- **Size:** S. **Impact:** high, the other named item. It is the single best limit-work gauge.

### Flash and onsight rate (corrected)
- **Formula:** flash rate = graded climbs with goes[0]=='send' / graded climbs. This exists
  (`flashRate`). Tries-to-send distribution: share of sends on try 1, 2, 3, 4+.
- **Caveat:** what we call flash cannot be split into onsight (no prior beta) and flash. See
  section 4.
- **Size:** S. **Impact:** medium. A stacked 1/2/3/4+ bar per week tells more than one line.

### Send rate by grade, and the grade where it drops under 50%
- **Formula:** for each grade g in a scale, sent(g) / tried(g) over the range, using
  `pyramid()` (already computes tried and sent per grade). Find "limit grade" = the hardest g
  with tried >= 3 where rate >= 50%, and the "project grade" = lowest g where rate < 50%.
  Smooth with a trailing window of 90 days so a single failed session does not move it.
- **Fields:** grade, grade_system, goes, discipline.
- **Evidence:** progress.ts `pyramid` already has tried/sent/flash per grade; Pyramid.svelte
  draws counts only, no rate.
- **Size:** S-M. **Impact:** high, it tells a climber what to project and what is warm-up.

### Volume by grade band
- **Formula:** share of climbs (or tries) per session in bands relative to current limit:
  below limit-3, limit-2..limit-1, at limit, above. Limit = hardest grade sent in the last 6
  weeks. This reads as "warm-up / volume / hard / projects" and gives a pyramid shape check
  (wide base, narrow top).
- **Fields:** grade_rank (ordered integer, works across systems within a discipline), goes.
- **Size:** M (needs a limit definition). **Impact:** high.

### Hardest send trend that is not a single outlier
- **Formula:** the existing `grades()` takes the hardest send each bucket. Add the 3rd
  hardest distinct send (or the grade sent at least twice) per bucket; "repeatable grade".
- **Size:** S. **Impact:** medium. One lucky send currently drives the line.

### Time on climbs, density and pace
- **Formula:** climbing density = sum(tries) / (elapsed_seconds / 3600) per session. Mean
  climb time = mean(climb.seconds). Climbs per hour trend. Tries per hour at the limit.
- **Fields:** run.elapsed_seconds, climb.goes, climb.seconds.
- **Caveat:** climb.seconds is optional; report n. Elapsed includes warm-up and strength blocks,
  so density is only fair for sessions whose steps are climbing; the body jsonb step kinds
  can restrict it.
- **Size:** M. **Impact:** medium.

### Consistency, streaks and rest
- **Formula:** sessions per week (finished runs / weeks), weeks in a row with >= 1 (or >= the
  goal's target) session, longest gap between sessions, current rest days = today - last
  local_date, days trained in the last 28. Heat strip of the last 12 weeks from run.local_date.
  Exclude time_off spans from a streak (time_off table exists; time off must not break it).
- **Fields:** run.local_date, finished_at; time_off.
- **Size:** S-M. **Impact:** high, cheapest way to make History feel alive and motivating.

### Training load: RPE x minutes (session-RPE)
- **Formula:** session load = rpe * elapsed_seconds / 60. Weekly load = sum. Acute:chronic =
  load of the last 7 days / mean weekly load of the last 28. Flag a ratio above ~1.5.
- **Fields:** run.rpe (1-10), elapsed_seconds. rpe is optional so cover only sessions that
  have it and say so.
- **Evidence:** rpe captured in SessionJournalForm.svelte:147; no reader.
- **Size:** M. **Impact:** medium-high. Gives the journal fields a payoff, which also lifts
  journal completion.

### Hang metrics: time under tension and load progression
- **Formula:** time under tension (TUT) per set = sum(rep_seconds) or reps * seconds
  (`setValue(x,'s')` already does this). Weekly TUT = sum over sets of hang exercises.
  Max load: best weight_kg for a given exercise with seconds >= target (e.g. a 10 s hang).
  Load x TUT = weight_kg * seconds, "kg-seconds", sums loaded work. Per-exercise
  progression line by week (already in the Strength view). Add: add-on load as % of the
  first-seen load, and "sessions since last PR".
- **Fields:** run_set.exercise, reps, seconds, rep_seconds, weight_kg; the step kind/tags
  (hangboard, fingers) to pick hangs.
- **Evidence:** `lifts()` (progress.ts) takes only the best set; weekly TUT and tonnage
  are not computed. Hang catalog entries (catalog/movements/one_arm_isometric_hang_*) are
  loaded via weight_kg and rep_seconds.
- **Size:** M. **Impact:** high for the finger-strength audience.

### Strength volume and relative strength (when bodyweight exists)
- **Formula:** tonnage = sum(reps * weight_kg) per exercise per week, plus estimated 1RM
  (Epley: w*(1+reps/30)) for rep-based lifts. Weighted pulls as w + bodyweight when known.
- **Fields:** run_set.reps, weight_kg. Relative strength needs bodyweight (section 4).
- **Size:** S for tonnage and e1RM; relative needs capture. **Impact:** medium.

### Setting, board and angle breakdowns
- **Formula:** send rate and tries/send per board and per angle (0-90 in steps of 5); share
  of climbs per rope_style. Compare indoor vs outdoor.
- **Fields:** climb.board, angle, rope_style, setting.
- **Evidence:** angle is stored (00028) and shown on the card, never aggregated. Board
  grades are not comparable between boards, so only compare within one board and angle.
- **Size:** M. **Impact:** medium, mostly board users.

### Rating of the session and what predicts good days
- **Formula:** mean sleep, energy, rpe by week; send rate on days with energy >= 4 vs <= 2.
- **Fields:** run.sleep, energy, rpe, focus.
- **Size:** M. **Impact:** low-medium; needs enough sessions for the comparison to mean anything.

### Focus split
- **Formula:** share of sessions and hours by run.focus (strength/endurance/technique/projects/
  general), per cycle. `bySession` already shows hours by template name; focus gives the
  training-intent view.
- **Size:** S. **Impact:** low-medium.

## 4. Metrics that need new data capture

1. **Onsight vs flash.** Add `climb.beta` boolean or enum (`none|watched|tried`) at first go.
   Without it, flash = send on go 1 and onsight cannot be claimed. Capture: one toggle on a
   new climb card ("Seen it before"), default off. Migration adds a nullable column.
2. **Bodyweight** (profile field, optionally a dated log). Needed for relative strength,
   weighted-hang as %BW and grade-per-kg. Capture: account.weight_kg and a dated
   `bodyweight` table, prompted on Profile or in the session journal.
3. **Per-go timestamps / rest between goes.** goes is an ordered array without times. Store
   `go_times timestamptz[]` parallel to goes, or a `go` table. Unlocks rest time between tries,
   real session pace and "attempts in the first/last hour" fatigue curve. Larger change; the
   sync model (offline phone writes) must carry times.
4. **Hold / edge size and grip for hangs.** run_set has weight only. Add `edge_mm` and a grip
   (open/half crimp/full crimp/…) on a set (many catalog exercises already encode grip in the
   name, e.g. front_2_half_crimp). Needed to compare max hangs: 20 mm at +10 kg is not 15 mm
   at +10 kg. Capture: two optional fields on the set row, remembered from the last set.
5. **Climb style tags** (crimp, sloper, pinch, overhang, slab, dyno). `climb.focus` is free
   text today and cannot be grouped. Add a small enum array `climb.styles text[]`. Gives the
   "what am I weak at" chart.
6. **Fall or hangdog marker and lead falls.** goes only holds attempt|send. Add a third go
   kind ('fall', 'rest') or a flag. Needed for route-endurance (falls per lead) and honest
   redpoint vs hangdog.
7. **Route/problem identity.** Nothing links a repeated problem across sessions, so "projects",
   "sends after N sessions" and "tries to send a project over weeks" are not computable. Add
   an optional `climb.project` id or name (centre + label) and a Projects view. Highest-value
   new capture for outdoor and board climbers.
8. **Perceived effort per climb** (feel 1-5) to separate "sent at limit" from "sent easy".
   Stars exists on the model but has no input.
9. **Pain / finger health flag** per session or per hang set. Needed for injury-risk
   views. Journal has free-text notes only.
10. **Warm-up and rest-between-climbs targets** are plan data; nothing records whether they
    were met.

## 5. Implementation problems in how stats are computed

### All stats are computed in the browser from raw rows, over unbounded ranges
- **Kind:** implementation
- **Evidence:** history/+page.ts:18-24 fetches every climb and set from the first run to
  today into the client, for the row summaries. progress/+page.ts:25-31 fetches the range's
  climbs and sets, plus a second 8-week climbs fetch (+page.ts:26-31) which overlaps the first.
  /api/v1/runs (+page.ts, History and Progress) is unpaginated. Server has no aggregate
  endpoint (server/db/history.go is only per-exercise).
- **Problem:** payload and CPU grow with every session logged; each new metric proposed above
  multiplies client code over the same arrays. A 1-year range already pulls every set. It also
  makes the numbers hard to test against SQL and impossible to reuse for exports.
- **Proposal:** a read-only server endpoint `GET /api/v1/stats?from&to&filter` that returns
  per-session aggregates (climbs, tries, sends, flashes, per-grade tried/sent/flash, TUT,
  tonnage, hours) and per-week rollups. The client keeps only formatting. Keep `climbs`/`sets`
  for drill-down. Do `make openapi`.
- **Size:** L. **Impact:** high, unblocks every metric above without bloating the client.
- **Open question:** ship the endpoint first, or compute new metrics in progress.ts first and
  move later? The latter ships sooner but the move is real work.

### Two different meanings of "climb" in the same cards
- **Kind:** implementation / product
- **Evidence:** progress.ts:213-218 (`tries`, `climbCount`, `counts`): Every go counts each go,
  attempts included, as a climb; Once a session counts rows. `climbs` in TrendTile "Climbs a
  week" uses `counts(...)` with `unique` flag, and sendRate/flashRate count rows.
- **Problem:** "Climbs a week" with Every go is really tries a week. The owner's ask for
  "average climbs per session" and "attempts per boulder" depends on this split; the labels
  today do not say which is which. Send rate (per row) and climb count (per go) mix units
  on the same view.
- **Proposal:** name the figures once: Climbs = rows, Tries = goes, Sends = sent rows. Make
  Every go read "Tries" in labels. Then add tries per climb as a stat. Share one definition
  in progress.ts.
- **Size:** S. **Impact:** medium.

### Ungraded climbs are dropped from rates and from tries per grade
- **Evidence:** progress.ts:197-203 `graded()`; `sent` requires grade_system (db/climb.go:41).
- **Problem:** an ungraded climb with a send entry is not counted as sent, so a send rate
  silently excludes them but "climbs a week" includes them. Rates and counts have different
  denominators. Outdoor and board sessions often have ungraded rows.
- **Proposal:** show n on every rate ("62% of 41") and a footnote when ungraded climbs are
  excluded. Do not change the sent rule.
- **Size:** S. **Impact:** low-medium.

### Rate figures hide their sample size
- **Evidence:** `percent()` progress.ts:195 returns null only for 0 climbs; a week with 2
  climbs gives a 50% point beside a week with 40.
- **Proposal:** show n beside every rate and fade or hide weeks with n < 5 in the line chart;
  the trend tiles need a minimum n too.
- **Size:** S. **Impact:** medium.

### Grade ordering is looked up in the client by indexOf, not by stored grade_rank
- **Evidence:** progress.ts `rank()` :302 uses scale.grades.indexOf(c.grade!); the server stores
  grade_rank (climb.go:167) and never sends it to the stats (ClimbFields has it internal
  `rank`). A grade not in the loaded scale (scale changed, an old label) silently drops.
- **Proposal:** expose grade_rank in the climb JSON and compare across systems of the same
  discipline by rank. Needed for the 'limit grade' and 'band' metrics anyway.
- **Size:** S. **Impact:** low-medium.

### Unfinished runs
- **Evidence:** ListClimbs (climb.go:277), ListSets (run_set.go:241) and ExerciseHistory
  (history.go:34) all filter finished_at IS NOT NULL, as CLAUDE.md requires. progress/+page.ts
  :23 re-filters runs client-side. No leak found. Each new aggregate endpoint must copy the
  filter; a single SQL view (`finished_run`) would make that hard to forget.
- **Size:** S.

### Hang detection leans on string tags in jsonb
- **Evidence:** progress.ts:`loaded()` excludes warmup/cooldown/mobility by tag and kind !=
  'open'; ListSets reads the step name, kind, tags from run.body jsonb per row.
- **Problem:** a hang metric will filter on tags (`hangboard`, `fingers`) read from a jsonb
  snapshot, so a renamed or retagged catalog entry splits history. Slow for large ranges as
  the jsonb is parsed per row.
- **Proposal:** copy tags/kind onto run_set at write time (like exercise already is, 00009),
  or index with a generated column.
- **Size:** M.

### Timezone and week edges
- **Evidence:** weeks are Monday to Sunday (mondayOf, dates.ts) while local_date is per-run
  timezone; a run logged in a zone ahead of the account can be dated after today
  (history/+page.ts comment). Averages take full weeks only, which is right, but streak and
  rest-day figures need the same care.
- **Size:** S. Flagging only.

## Top 3

1. **Per-session and per-climb averages** (climbs per session, tries per climb, tries per
   send, tries-to-send mix, climbs per hour). All from `goes`, run and elapsed_seconds, S size,
   directly what the owner asked for. Fix the Climb vs Try wording at the same time.
2. **Send rate by grade with a "limit grade" and a band view** from `pyramid()` data. It turns
   the pyramid from a count into advice. S-M.
3. **Consistency and load: streaks, rest days, sessions per week and session-RPE load**
   (RPE x minutes, acute:chronic). Cheap, uses data already collected but unread, and gives
   History life. Then hang TUT and load progression as the next batch; and decide on a
   server-side stats endpoint before the second wave of metrics lands.
