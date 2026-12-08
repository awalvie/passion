# Product gaps across the climber journey

Scope: everything except metrics, hang-timer models and visual design. Read: readme.md, docs/, routes under client/src/routes, ClimbsPlayer, runState, Profile, signup/welcome, catalog and CATALOG_FORMAT.md.

What is already strong (do not redo): the run queue on the phone (runState.svelte.ts: every write lands locally, then flushes, with drafts and "stalled" state); grade strip pre-selects the last grade; a draft climb survives a closed app; goes are one tap each; time off has Trip/Injury/Illness kinds; per-centre session lists exist.

### No service worker: the app cannot open in a basement gym
- **Kind:** product / implementation
- **Evidence:** no `client/src/service-worker.ts`; `client/static/manifest.json` only; `runState.svelte.ts:99-125` handles "no signal" only once the JS is already loaded (`unreachable(e)` falls back to the phone copy).
- **Problem:** The queue is designed for a gym with no signal, but a cold launch of the home-screen app with no signal (or a killed iOS PWA) cannot load the shell, so the climber never reaches the session screen. Starting a run (`startRun` -> POST) and loading Today also need the network. The offline work is invisible to the user because it only helps if they were already in the app.
- **Proposal:** Add SvelteKit `src/service-worker.ts` that precaches the build and fonts and serves the shell for navigation requests offline. Let "Start" on a planned session work offline: create the run locally with a client id (ids are already client-generated, `newId`) and queue the POST. Show a small "Offline, saved on this phone" state in the run header (`stalled` already exists).
- **Size:** M
- **Impact:** high. It is the one promise a gym app must keep; today the promise is half-kept.
- **Open question:** Should offline Start be limited to a planned session (templates are cached) or also "open" runs?

### Taps per climb, and no "send and next"
- **Kind:** product
- **Evidence:** `ClimbsPlayer.svelte` `go()` (one tap per attempt or send), `addClimb()` (Add climb button, only after the first go), grade strip `pick`.
- **Problem:** Count with chalky hands. Same grade, one send first go: Send (1) + Add climb (2) = 2 taps, fine. Next climb a grade harder: Add climb, scroll the strip to grade (1 tap, 1 scroll), Send = 3 taps. A project with 4 falls then a send: 5 taps, then Add climb = 6. Low per climb, but Add climb is a full-width 52 px row under a tall card; Send sits at the thumb but Add climb needs reach. Also a fall followed by a rest then a send needs no timestamp, so session pace is unknown (climbs carry no timestamp, see comment at ClimbsPlayer:46).
- **Proposal:** (1) Make Send and Attempt each long-press or secondary "Send, next" so a flash is 1 tap: log the go and open a fresh card on the same grade. (2) Add +/- grade nudge buttons beside the big grade (one tap harder/easier instead of scrolling the strip). (3) Add a `logged_at` to each go so rest time between goes and a real timeline are possible (useful for "last 20 min was projecting").
- **Size:** S for 1-2, M for 3
- **Impact:** high. Logging speed is the daily friction; a bouldering session can be 20 to 40 climbs.
- **Open question:** Should "Send, next" be the default (auto-advance after a send)? CLAUDE.md says ask on UX direction.

### No way to get data out or to recover an account
- **Kind:** product
- **Evidence:** `server/api/api.go:43-47` is the whole account API: sign up, sign in, me, grades, sign out. Profile (`profile/+page.svelte`) has Grades, Centres, Theme, sounds, haptics, Log out. `login/+page.svelte` has no forgot link. History export was added then removed (commit 571627c, 33be094).
- **Problem:** No data export (a self-hosted, "free, no subscription" app promises ownership), no password change, no password reset, no display-name or email edit, no account deletion, no list of signed-in devices. A forgotten password locks out a year of training. Self-hosters with no mail server cannot get reset email.
- **Proposal:** Profile gets a "Your data" card: Export everything (JSON, plus a flat climbs CSV and sets CSV) as `GET /api/v1/accounts/me/export`. Add Change password and Edit name. Reset without email: a `passion resetpassword <email>` CLI in server/cmd for admins, documented in DEPLOY.md. Delete account with typed confirmation.
- **Size:** M (export, password, name); S (CLI)
- **Impact:** high. Trust and recovery; also the only way to share data with a coach today.
- **Open question:** Is email delivery (SMTP config) in scope for a four-dependency server? If not, CLI reset is the answer.

### First run: sign up lands on a blank Today with defaults the user never chose
- **Kind:** product
- **Evidence:** `signup/+page.svelte` sets only name/email/password/timezone and goes to `/`. Grade scales are chosen only in Profile (`profile/+page.svelte:23-46`). Today's empty state is "Nothing planned. Plan your week, or log a session as you go." (`(tabs)/+page.svelte:332`). Weight is kg only (`SetsPlayer.svelte:130`, `weight_kg`); no lb option.
- **Problem:** A new climber gets a French/Font or V default they may not use, no prompt to add a gym, no suggested starting plan, and no explanation of cycles vs sessions. The first session is "Plan your week", four steps of cycle building, before any value. Pound users cannot enter weights naturally.
- **Proposal:** A 3-question first-run card on Today (shown once, dismissible): boulder scale, route scale, units (kg/lb) with a live preview; then "Start with a sample week" which copies 3 catalog sessions onto this week, or "Just log a session". Add `weight_unit` to the account and convert at the edge only. Also offer "Start a session now" as the primary button when nothing is planned (a list of recent/library sessions), not only "Plan your week".
- **Size:** M
- **Impact:** high. Activation: the first 10 minutes decide whether the app is kept.
- **Open question:** Should sample weeks come from the catalog (our sessions) as a shipped "starter cycle"?

### Climb log lacks the things a climber remembers a climb by
- **Kind:** product
- **Evidence:** `ClimbsPlayer.svelte` saves discipline, setting, board, angle, rope, grade, goes, seconds, `stars: had?.stars ?? null` (never set; no star UI), focus, notes. `centres.ts` links centres only to session templates, not to climbs or runs. API `climb.go` has no hold colour, wall, problem name, photo.
- **Problem:** Gym climbers say "the green overhang by the door", not "6B". No hold colour/wall/section, no star rating despite `stars` existing in the model, no style tags (crimpy, slab, dyno), no photo, no link between a run and the centre it happened at, so "which gym did I send my hardest at" is unanswerable. Outdoors there is no crag/area or route name. Sets are a model without UI.
- **Proposal:** (1) Ship the stars control (the field exists). (2) Add optional `label` (free text, remembered per centre: "green, door wall") and `style` chips (crimp, slab, overhang, compression, dyno, sloper) to the climb sheet, under "Add detail". (3) Record `centre_id` on the run (a Where chip at the top of the Climbing step; remember last). (4) Outdoor: `crag` free text with autocomplete from past entries.
- **Size:** M
- **Impact:** medium-high. Makes the log useful as memory, and unlocks per-gym and per-style views.
- **Open question:** Photos: out of scope for a four-dependency server, or a client-only thumbnail?

### No reminders, no sharing, no coach or partner view
- **Kind:** product
- **Evidence:** no notification, share or reminder code anywhere in client/src or server/api. History export removed. `manifest.json` PWA only.
- **Problem:** Planned sessions get no nudge; skipped sessions silently pass. A climber with a coach or partner can only share screenshots. Journal and history are single-user.
- **Proposal:** Cheapest first: (1) `.ics` feed of the planned calendar (`GET /api/v1/calendar.ics?key=...`) so reminders come from the phone calendar, no push infrastructure. (2) Share a read-only link to one finished session or a week (signed, revocable) showing the sets/climbs and journal. (3) Later: web push for "session today".
- **Size:** M for (1) and (2), L for (3)
- **Impact:** medium. Retention and coach use; (1) costs little.
- **Open question:** Is read-only sharing compatible with the "private by default" stance? Needs owner call on link lifetime.

### Injury and rest are only date blocks
- **Kind:** product
- **Evidence:** `TimeOffSheet.svelte:28-31` kinds Trip, Injury, Illness, Other with a name and a date range. Nothing links an injury to a body part, to exercises, or to a return-to-training ramp.
- **Problem:** An injury hatches the calendar, and that is all. Pulley injuries are the most common reason climbers stop training, and the app neither warns when a planned hang falls inside an injury nor helps a return.
- **Proposal:** Injury kind gets an optional body area (finger/pulley, shoulder, elbow, other) and a 1-10 "pain today" quick check in the session journal while injured. When a planned session contains a `fingers`/hangboard-tagged exercise during an injury marked finger, show a gentle badge on Today. A "return from time off" preset that schedules the first 2 weeks at reduced load (a cycle template).
- **Size:** M
- **Impact:** medium. Differentiator for a climbing app; low risk of harm if kept advisory.
- **Open question:** Medical wording: keep it a prompt, not advice.

### Catalog thin where climbers look first
- **Kind:** product
- **Evidence:** `catalog/sessions/`: only boulder_session, abrahangs, abrahangs_one_arm (untracked), mobility_day. 90 movement files, mostly hangs, prehab and mobility. No catalog session for limit bouldering, 4x4s / volume, endurance (ARC, intervals), power-endurance, campus, a beginner's first month, a general strength day, or a rest/recovery day. Movements: no pull-up progression ladder (only weighted pull-ups), no core (front lever progressions, hanging leg raise exists), no ARC, no 4x4.
- **Problem:** The empty library after sign-up makes cycles hard to build; users cannot see a plausible week. Every item must follow CLAUDE.md (own words, no copying a paid programme's structure).
- **Proposal:** Add 6 sessions written in our own words from public-domain methods: Limit Boulders, 4x4 Volume, ARC Endurance, Power Endurance Intervals, Strength Day (pull/push/legs), Beginner Intro. Add movements for ARC traverse, 4x4 circuit, pull-up/chin ladder, scapular pull-ups, front-lever tuck, push-up variants, and a rest-day walk. Offer a starter cycle (Foundation 4 weeks) that composes them. Have the librarian agent draft; keep `source:` generic.
- **Size:** M
- **Impact:** medium-high. Directly fixes the cold start and the "what do I do next" question.
- **Open question:** Include campus work (injury risk) or leave to the private catalog?

### Plan and cycle building is heavy, with no templates of a cycle
- **Kind:** product
- **Evidence:** `plan/cycles/new/+page.svelte`: 4 steps (name/dates/length, notes, days, preview/create); name, start, end, then pick days per block.
- **Problem:** Four screens to produce a repeating week. No "copy last cycle", no "duplicate this week", no suggested cycle shapes (3 on 1 off), no deload suggestion, no reuse of a finished cycle for the next.
- **Proposal:** Step 1 gets chips "Start from: Blank / Copy last cycle / Foundation / Peak" prefilling steps 2-3; and a "Repeat this cycle" button on a finished cycle that moves it forward by its length. Add an automatic deload week toggle (every 4th week at reduced volume), shown in the calendar.
- **Size:** M
- **Impact:** medium. Planners will build one cycle; this helps the second one.
- **Open question:** What does deload change: volume only, or hides hangs?

### Smaller product gaps (grouped)
- **Kind:** product
- **Evidence:** `Profile`, `SetsPlayer`, `GoalSheet`, `PlanGoals`.
- **Problem and proposal, one line each:**
  - Weight unit is kg only; add lb (see first-run finding).
  - Cannot rename or change the display name, no avatar.
  - Goals are tick-boxes per period (`GoalList`); no goal tied to a measurable ("send a 7A by March") that closes itself. Propose a target-grade goal with auto-completion on a matching send.
  - Rest-day suggestion absent: Today for an unplanned day says "Nothing planned" with no "Rest day" option to keep a streak neutral.
  - No search across the Journal text (check `journal/+page.svelte`); add a search field and tags.
  - Centres exist only on Profile and only list session suitability; surface "Where?" at start of a run.
  - Timezone is captured once at signup (`signup/+page.svelte`); travelling shifts "today". Offer a prompt when the browser zone differs from the account's.
- **Size:** S each
- **Impact:** low-medium

### Copy problems (grouped)
- **Kind:** copy
- **Evidence and fixes:**
  - `welcome/+page.svelte:104` "Create an account" repeats the hero Sign up; the page has no sentence on who it is for or what a first session looks like. Add one line under the hero: "Plan a week, log it in the gym, see it over time."
  - `welcome` Train card: "Log each go on a climb as an attempt or a send" uses "go", which is jargon in Passion and not a common climbing word; same in ClimbsPlayer ("Goes", `aria-label="2 goes"`). Prefer "tries" or "attempts", or define it once in an Info.
  - `signup` page: "Create an account to plan and log your training." is fine, but the error "That account could not be created. Check the details, or log in." gives no way to tell a taken email from a bad password; add a hint line "Passwords need 8 or more characters" under the field (it is only enforced by `minlength`).
  - `ClimbsPlayer.svelte`: button "Check first" on the climbing bar is unclear; use "Set up" or "Check setup". Sheet title "Climb 3" with eyebrow "Now" is vague; use "Current climb".
  - `Empty` on Today: "Nothing planned" with "Plan your week" assumes cycles; add "Start a session" as a second action.
  - Profile centre sheet: "Sessions you can do here" and the hint "Add the places you train, then mark the sessions each one suits." never says why it matters; say "Today suggests sessions that fit where you are." (only if that is true; otherwise cut the claim).
  - Profile "Delete centre" confirm: "Your sessions stay." good. "Log out" is in danger red alone; confirm in text that unsaved runs stay on this phone (`clearRunStorage` runs on sign out: **a queued unsent run is wiped**; see risk below).
  - Plan: the Segmented grade labels read "Font · 6B", "V scale · V4": make "V scale" consistent as "V-scale".
- **Size:** S
- **Impact:** low-medium

### Risk found while reading: logging out discards unsent run data
- **Kind:** product / implementation
- **Evidence:** `profile/+page.svelte` `signOut()`: awaits DELETE token (failure ignored), then `clearRunStorage()` and `clearDrafts()`.
- **Problem:** A climber at the gym with no signal who taps Log out (or whose session expires) loses the unsent writes of an unfinished run, which is exactly the data the queue exists to protect.
- **Proposal:** Before sign-out, check `openRun.writes.length`/stored writes; if any are unsent, warn "N changes have not reached the server. Log out anyway?" or block until flushed.
- **Size:** S
- **Impact:** medium (rare but unrecoverable)

## Top 3 friction points that would make a climber stop

1. Cold start with no signal fails (no service worker), and nothing outside an already-open run works offline. The gym is where the app is used.
2. First run is empty and heavy: default scales and kg only, a blank Today, a 4-step cycle builder, and only 4 catalog sessions to build from. No quick win before the user decides it is not worth it.
3. No export, no password change or recovery, and no way to share with a coach or partner. Data feels trapped, and a forgotten password ends the account.

## Top 3 to do first

1. Service worker plus offline Start (M, high impact): turns the existing queue into a real promise.
2. First-run setup card plus kg/lb plus a starter cycle from new catalog sessions (M, high): the activation fix; bundles the catalog work.
3. Data export plus password change and CLI reset (M, high): cheap trust, unblocks sharing later, and removes the "locked out" failure.
(Quick win to slot in beside them: the sign-out guard for unsent writes, S.)
