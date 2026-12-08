# Performance assessments (benchmark tests)

Scope: what the climbing world tests, how, and what a phone-only Passion can capture.
Confidence key: **[confirmed]** read in a primary/near-primary page this pass; **[secondary]** only seen via a
search snippet or a third party; **[unconfirmed]** could not verify. Several sites (PMC, thecrag, Crimpd, Lattice
app, Intentional Climber) refused fetches or returned no text, so some app detail is unconfirmed on purpose.

## Part A. The tests

| # | Test | Measures | Protocol | Unit / normalisation | Predicts | Used by |
|---|------|----------|----------|----------------------|----------|---------|
| 1 | Two-arm max hang | Max finger strength | **Lattice** [confirmed, rung PDF]: 20 mm edge, half crimp OR 4-finger open (pick one, keep it), 4-8 sets of 7 s dead hang, 2 min rest, first set moderate, each set heavier, max = heaviest full 7 s with no finger shift. After a rest day, warmed up. "Recommended for V5/7b+ climbers who fingerboard." | Total load / BW x 100 = **% bodyweight** (e.g. 80 kg total at 70 kg BW = 114.3%). Also stored: added kg. | Finger strength; best-supported single climbing correlate. Correlations of relative finger strength with climbing performance reported r = 0.42-0.79 [secondary, Saeterbakken 2024 review]. | Lattice (My Fingers), Crimpd finger strength test (exact protocol unconfirmed; one third-party page says "Strength & Power > Finger Strength" holds a Finger Strength Test and Pinch Test), Power Company, Tindeq app |
| 2 | Max hang, 10 s | Same, longer | 20 mm edge, 10 s, added load (Power Company "Max Hang", "20mm edge with weight for 10 seconds") [confirmed]. A forum framing calls the 10 s max the "1RM" [secondary, anecdotal]. | Power Company's normalisation unstated on the page; lbs added. | As above | Power Company, many coaches |
| 3 | One-arm 5 s hang | Max finger strength, per arm | 20 mm edge (+-0.1 mm), 5 s, one arm, load added/removed [confirmed, Lattice 9c article]. Example 132% BW (+18 kg at 57 kg). | % BW per arm | Lattice: a 9c redpointer "expected" at 111% BW. Sample size not stated. | Lattice analysis, Climb 9c app (a 5 s 20 mm hang) [secondary] |
| 4 | 9c test (crowd test) | Mixed: 20 mm hang 5 s as % BW, max pull-up(s), core, dead hang | Four exercises; hang scored 1 point at 100% BW up to 7 at 160% in 10% steps; points map to a grade (3 = 6b ... 20 = 7c+, 21 = 8a, 30 = 8c, 40 = 9c) [secondary, thecrag snippet; per-exercise thresholds unconfirmed] | Points | Marketed as grade predictor; validity is debated, ignores edge/grip/height [secondary, Climb On] | thecrag, Climb 9c app |
| 5 | Critical force (CF), 4-min all-out | Finger endurance / sustainable force | Giles et al. 2021, IJSPP 16(7):942-949 [confirmed title, secondary detail]: instrumented **20 mm rung**, 7 s on / 3 s off, 4 min all out (24 cycles by arithmetic, not stated in sources I read), start with a max-effort contraction, force decays to a plateau; **CF = end-test force**. Needs an MVC test first to express as %MVC. | N (or kg), as % of MVC or % BW; also W' (impulse above CF) | Sustainable intensity for routes / board circuits. Reliability (McClean 2023, n=13) says a practicality/precision trade-off. A 2024 EJAP study (n=12) validates it as a sustainable-intensity boundary [secondary]. | Tindeq app (beta critical force mode) [secondary]; Lattice does NOT need a sensor for its own variant (below) |
| 6 | 7:3 repeaters to failure (no sensor) | Local endurance | Giles 2019: time to failure on 7:3 s intermittent contractions at 45/60/80% MVC, 20 mm rung [secondary]. Lattice trains "anaerobic capacity" as 6 sets of 5 x (7 s on / 3 s off) at 80% of your max hang total load, 2.5 min rest [confirmed]. | Reps/sets completed at a fixed % of max-hang load | Endurance of the fingers | Lattice (AnCap score; the 9c article cites AnCap 30%+ for short hard routes, 20-25% for long sport routes; formula not published) |
| 7 | Weighted pull-up, 2RM (or 1RM) | Pulling strength | Lattice: 2-rep max, reported % BW [secondary, forum quote: +40 kg = 157%, i.e. total/BW]. Power Company: "Weighted Pull-Up" (rep scheme unconfirmed). | Total load / BW (Lattice style) or added kg | Pulling strength; weaker predictor than fingers in several studies | Lattice, Power Company, Crimpd "Pull-up Strength" (secondary) |
| 8 | Max pull-ups / consecutive pull-ups, bent-arm hang | Strength endurance | Max reps to failure, strict, chin over bar; bent-arm hang = time at chin-over-bar. Pull-up count and bent-arm hang duration were among the strongest predictors in some studies [secondary, search summary; study not identified]. | Reps / seconds | Grade (self-report and route) | 9c test, many coaches |
| 9 | Bodyweight repeaters | Pull endurance | Power Company metric, protocol not on page [confirmed name only] | Reps | Power endurance | Power Company |
| 10 | Campus max reach | Contact strength / power | Common form: from a ladder, one-hand moves from a start rung to the highest reachable; recorded in rungs/cm. **Protocol unconfirmed this pass** (no source fetched). | Rung count or cm | RFD-adjacent power | Coaches; not seen in an app |
| 11 | Core: front lever progression, hanging leg raise | Trunk/pull strength | Grade the progression reached (tuck, adv tuck, straddle, full) and hold seconds; toes-to-bar reps. 9c test includes a core exercise [secondary]; scoring unconfirmed. | Level + seconds (ordinal) | Weakly validated; judged by body proportions [secondary, Climb On] | 9c test, Crimpd Pull/Core (unconfirmed) |
| 12 | Hip/shoulder mobility | Flexibility | Crimpd has a "Flexibility test" [secondary snippet]; exact moves unconfirmed. Resilient Climber / Climbing Doctor publish 5 movement challenges [theclimbingdoctor.com link in search results, not read]. | Pass/fail or cm | Injury screening, not performance | Crimpd, Resilient Climber |
| 13 | Grade self-report | Performance | Hardest send per discipline in last 12 months, flash vs redpoint, IRCRA scale (Draper et al. 2015 is the standard research instrument [secondary]). | Grade | It is the outcome the other tests try to predict | Everyone; Passion already has ticks |

Notes on the evidence:
- Test standardisation is poor. A review counted "almost 230 different ways" to run finger tests (hold depth 6-60 mm, one vs two hands, grip, rest) [secondary, Springer s40798-024-00793-7]; another found no uniform procedures, so no meta-analysis. Results only compare within one protocol.
- A 2024 RCT (Saeterbakken et al.) found finger strength gains did not improve bouldering performance [secondary]. Tests are a diagnostic and a progress gauge, not a promise.
- A Leuven study found shallow-edge force tracks fingertip soft tissue more than strength [secondary]; one reason to fix the edge at 20 mm.
- Draper 2011 and a "120% BW on 19 mm" elite number could not be pinned to a primary source this pass. Do not quote them.

## Part B. Comparing to grade, and the legal line

**Who does it, and from what data**
- **Lattice**: compares your max hang and pull-up to its own assessment dataset, shown relative to climbers at your grade (standard deviations from the mean, per a user writeup, not percentiles) [secondary]. Dataset is proprietary and size undisclosed. Mountain Project users dispute that it rates people as weak because the sample over-represents people who train hard [secondary].
- **Power Company Climbing "Metrics for Climbers"** [confirmed]: tables for Max Hang, Weighted Pull-Up, Bodyweight Repeaters by max outdoor grade (V-grade and YDS, male and female). Each cell is mean +- 1 SD, ~68% of climbers at that grade. Source: 600+ client assessments plus public submissions; n = 15 to 60+ per grade; "not peer-reviewed"; updated Oct 2022. The tables are images, not text.
- **Crimpd Peer Insights** (Crimpd+, v5.3.0 [secondary]): compares your finger, pull-up and flexibility test results with "climbers like you", calculation undisclosed.
- **Lattice 9c article** [confirmed]: one published sample figure (111% BW for a 9c redpointer); the article calls its comparison lighthearted.
- **9c test / thecrag**: community points table.

**Legal position (our judgement, not legal advice)**
- Individual published numbers are facts, but a compiled table is a database/compilation: Power Company's, Lattice's and Crimpd's tables are their own selection and arrangement, built from client data. Copying the table, even re-typed, is the same trap CLAUDE.md names for programmes. Do not ship them. Do not scrape.
- Safe: (1) protocols and doses as facts, in our own words; (2) the formulas (total/BW x 100, 7:3 rhythm); (3) a few cited, peer-reviewed group means from open-access papers (mean and SD of a named group on a named protocol), cited with DOI, which are facts about a study; (4) **our own users' data**, computed in aggregate once there are enough users (opt-in, anonymised). Passion is small and solo, so (4) arrives late.
- Practical consequence: until there is data, show **no grade norm**. Compare a climber to their own history and (optionally) to a thin ladder of cited-paper figures with a footnote. Lattice's own critics (above) show a bad norm does more harm than none.
- Need to check before any grade band ships: the licence of each cited paper (most PMC articles are CC-BY; the figures are fine either way), and that the group and protocol match ours.

## Part C. Presentation patterns

- **Radar / spider of strengths** (Lattice "profile", Crimpd peer view [secondary]): looks good, reads poorly. Axes mix units, so each needs a normalised 0-100 score, which needs a norm table we do not have. Passion's house style (TrendTile, bars, "each shade means one thing") avoids decorative charts. Recommend against a radar until norms exist.
- **History per test**: Grippy / Crimpd / Tindeq show a line with dated points; Crimpd's own retrospective study used "two finger tests 4-16 weeks apart" as the unit, a clue that retest cadence is 4-16 weeks. Fits Passion's "lift's line, edge to edge" chart.
- **Retest reminders**: coaches repeat the max hang every 2-4 weeks [secondary, MAX Climbing]; Lattice says assess before and after a cycle. The right trigger for Passion is a cycle boundary (cycles already exist) plus a quiet "last tested 9 weeks ago" line, not a push notification.
- **Strength/weakness profile**: Lattice colours each score against peers and names the weakness; Power Company says "if your max hang is below the range for your project grade, add hang sessions twice a week." Passion can do the same with no norm table: compare the test to **the climber's own sends** only once a norm exists; before then say nothing.

## Findings

### Assessments as a run kind with typed results
- **Kind:** product
- **Evidence:** catalog/movements/max_hangs_20_mm_edge.yaml, repeaters_7_3_20_mm_edge.yaml, weighted_pull_ups.yaml already exist; server/db/migrations/00009_run_set.sql:12 stores added weight (below zero = assistance). No bodyweight or "test" concept found by grep of server/ client/ catalog/. External: https://latticetraining.com/app/uploads/2018/06/1528799872597_180503_Lattice-Testing-Training-Rung-Instructions.pdf
- **Problem:** A climber can log max hangs but nothing says "this was a test", so the best result, % BW and change since the last test are not derivable, and no retest cue exists. Without bodyweight stored, % BW cannot be computed at all.
- **Proposal:** Add a body-weight log (one value + date, on Profile) and mark a catalog movement as `test: true` with a protocol block (edge, grip, duration, rest, normalisation: `total_pct_bw` | `added_kg` | `reps` | `seconds` | `level`). A test run records one result row (value, bodyweight at the time, grip, edge) beside the sets, so it is read from set data, not a second entry. A "Tests" card on Progress shows one line per test with last value, change, date.
- **Size:** L
- **Impact:** high; it is the only way Passion can show finger strength progress in a way coaches and the research accept.
- **Open question:** Body weight as a profile field, or captured per test run (more honest if it changes)? Our recommendation: per test run, prefilled from the last one.

### Phone-only test set, first release (7)
- **Kind:** product
- **Evidence:** Part A table; protocols above.
- **Problem:** Which tests are worth the build cost with no sensor.
- **Proposal:** Ship these seven, in order of value:
  1. **Two-arm max hang, 7 s, 20 mm** (Lattice protocol). Data: edge (fixed 20 mm, show as fixed), grip (half crimp / open, required, as it must stay the same between tests), added kg (stepper, negative for assisted), bodyweight. Output: total load and % BW. Weighted-in-a-harness; needs only a timer and plates.
  2. **One-arm 5 s hang, 20 mm** (optional "advanced", greyed unless the two-arm result is over a threshold such as 150% BW, which we should set ourselves). Same fields per arm (L and R separately, which the history rule "L 8 / R 7" already speaks).
  3. **Weighted pull-up, 2RM** (Lattice). Added kg, rep count, bodyweight. Output total % BW. Alternative 1RM for those who prefer it, but pick one default.
  4. **Max strict pull-ups.** Reps. Zero equipment, so it works for beginners the max hang excludes.
  5. **Repeaters endurance, 7:3 at 80% of the latest max hang total** (Lattice-style, no sensor). Data: sets, reps completed before failure. Output: reps. Passion already has the 7:3 timer movement.
  6. **Core: hanging leg raise reps and a front-lever level.** Level (tuck / adv tuck / straddle / full) + seconds held. Ordinal; plot as steps.
  7. **Grade self-report**: derived from ticks (hardest send per discipline in 12 months), no entry; shown beside the others for context.
  Defer: campus max reach (protocol unconfirmed and injury risk), mobility (not performance; one pass/fail checklist later), 9c test (validity debated, and its scoring table is a community artefact we cannot verify), critical force (needs a sensor).
- **Size:** L total (M for the test mechanism, S each after)
- **Impact:** high
- **Open question:** Fix 20 mm as the only edge? Our answer: yes. It is the research and Lattice standard, and a deeper edge shifts the number, which breaks comparison with any future norm.

### Do not ship grade norms yet; build the user's own baseline
- **Kind:** product
- **Evidence:** Power Company post (http://powercompanyclimbing.squarespace.com/blog/metrics-for-climbers): n = 15-60 per grade, "not peer-reviewed", images, last updated Oct 2022. Mountain Project thread https://www.mountainproject.com/forum/message/123901807 on Lattice's norms feeling harsh.
- **Problem:** Showing "you are 1 SD below 7a climbers" without a defensible source is both a legal risk (compiled tables) and a trust risk (small, self-selected samples).
- **Proposal:** v1 shows the climber's own trend and "last test" only. Store the protocol version with each result so that a later norm can be computed from Passion users' own opt-in data. Where a single well-cited fact helps (e.g. "9c redpointers hang about 111% BW", Lattice, quoted with a link and labelled "one source, one protocol"), put it behind an Info button, as CLAUDE.md does for charts.
- **Size:** S
- **Impact:** medium; avoids a bad feature rather than adding one.
- **Open question:** Will the owner accept no grade comparison at launch? If not, fix a cited paper to use and check its licence first.

### Retest at cycle boundaries, not by notification
- **Kind:** product
- **Evidence:** Crimpd study used two tests 4-16 weeks apart (https://link.springer.com/article/10.1186/s40798-024-00793-7, secondary); Lattice rung sheet: "assess before and after a training cycle"; Passion has cycles (Plan > New cycle).
- **Problem:** Tests only help if repeated under the same conditions; people forget.
- **Proposal:** A quiet row on Today: "Max hang, last tested 8 weeks ago" with a Start button, appearing after 4 weeks and when the climber has not hung in the last 48 h. Put an optional "test week" at the start and end of a cycle. Retest conditions shown on the start screen (after a rest day, warm, good skin), taken from Lattice's rung sheet.
- **Size:** M
- **Impact:** medium
- **Open question:** Should a test be allowed mid-session (as a block) or only as its own run?

### What a Tindeq adds later
- **Kind:** product
- **Evidence:** Labott et al. 2022 validity paper https://www.frontiersin.org/articles/10.3389/fspor.2022.838358 (Progressor valid and reliable for static hangs; peak force and RFD separate elite from advanced); Tindeq critical force mode [secondary].
- **Problem:** Phone-only max hangs rely on added weight, with plate rounding and a pulley-less harness; no measure of rate of force development or fatigue.
- **Proposal:** Keep the schema value-agnostic (a result has `value`, `unit`, `source: manual|sensor`) so a sensor can later supply: (1) true max isometric force in kg at 20 mm without plates, (2) RFD, (3) **critical force** and W' (the one test impossible without a sensor), (4) a one-arm result without a harness. Do not build Bluetooth now.
- **Size:** L (later)
- **Impact:** low now; only a schema decision today (S).
- **Open question:** None now.

### Tests not worth it for Passion's solo climber
- **Kind:** product
- **Evidence:** Part A.
- **Problem:** Scope creep: the temptation is to copy Lattice's whole profile.
- **Proposal:** Do not build radar chart, 9c test scoring, campus reach, flexibility tests, or a coach view. They need norms, equipment or an audience Passion does not serve.
- **Size:** S (a decision)
- **Impact:** medium
- **Open question:** None.

## Top 3
1. **Typed test results + bodyweight** (Assessments as a run kind): nothing else works without % BW and a "this is a test" marker.
2. **Phone-only starter set** led by the two-arm 7 s / 20 mm max hang, weighted pull-up 2RM and max pull-ups: cheapest, best-evidenced, Lattice-compatible.
3. **No grade norms at launch; personal baseline only**, with the protocol versioned so own-user norms are possible later: avoids a legal and trust problem.

## Sources
- Lattice rung instructions (read): https://latticetraining.com/app/uploads/2018/06/1528799872597_180503_Lattice-Testing-Training-Rung-Instructions.pdf
- Lattice 9c article (read): https://latticetraining.com/blog/9c-adam-ondra-alex-megos
- Power Company metrics (read): http://powercompanyclimbing.squarespace.com/blog/metrics-for-climbers
- Giles et al. critical force (search only): https://eprints.glos.ac.uk/8771 ; reliability https://pmc.ncbi.nlm.nih.gov/articles/PMC10449326 ; validation https://link.springer.com/article/10.1007/s00421-024-05490-7
- Crimpd users' study: https://link.springer.com/article/10.1186/s40798-024-00793-7
- Tindeq validity: https://www.frontiersin.org/articles/10.3389/fspor.2022.838358
- 9c test: https://www.thecrag.com/en/climbing/virtual/route/4430259711 (403 on fetch; search snippet only); critique https://climbonequipment.com/blogs/training/train-with-precision
- Not found: any Intentional Climber benchmark page; Crimpd's own protocol docs; Draper 2011 figures.
