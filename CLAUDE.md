# Passion — Claude Code instructions

## Keep the docs current

After implementing a feature, changing a handler, adding a config option, or changing the project structure, update the doc it touches:

- A feature a person would notice → its section in [readme.md](readme.md)
- New config key or variable → the configuration table in [docs/DEPLOY.md](docs/DEPLOY.md)
- New or renamed top-level directory → "Where things go" in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)
- New, removed or renamed Make target → the targets table in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)
- New developer workflow pattern → [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)
- New token, shared component or layout rule → "Style a screen" below

Write the docs in plain, short English. Do not rewrite sections the change does not touch.

## Git commits

Never commit unless the user explicitly asks. Implement changes, then stop — do not run `git add` or `git commit` on your own initiative.

## Never put paid-programme content in the public catalog

`catalog/` is published under the repository's licence. Content from a paid programme is
not ours to redistribute, so it belongs in the private catalog repository only.

This applies to every file under `catalog/`:

- Do not copy a coach's prose, cues, or exercise notes. Write our own words.
- Do not reproduce a programme's session structure — its exercise selection, order, and
  weekly progression. Selection and arrangement are protected even when the individual
  numbers are not.
- Do not invent a name and attribute it to a real coach. That is worse than copying.
- Doses, sets, reps and rest times are facts and are fine to use.
- `source:` may name a coach or programme the method is publicly known by, as long as the
  words describing it are ours.

If a catalog entry cannot meet this, put it in `passion-private-catalog` instead.

## Code style

- No comments unless the WHY is non-obvious.
- No error handling for scenarios that can't happen — trust internal guarantees.
- Prefer editing existing files over creating new ones.

## Style a screen

Tokens are in `client/src/tokens.css`; each needs a light and a dark value.

- `bg-ground` page, `bg-surface` card, `bg-well` field. Text `text-ink`/`-2`, lines `border-line`. `ink-3` is too faint for text to read: keep it for icons, placeholders and what is switched off.
- Lime (`bg-tint`) marks Start, Log, a page's main button, today's date, the day a dragged session would land on and the current tab, never text, except `text-tint` on dark ground (Today's dark card, the dock and the run field). Apricot (`bg-live`) is a running session.
- Time off is hatched with `--hatch` stripes.
- Cards have 24 px corners (`rounded-3xl`) and 18 px padding (`p-[18px]`). A well or tile inside a card has 16 px corners (`rounded-2xl`), an icon tile 12 px (`rounded-xl`). No other radius.
- Named exceptions to 18 px padding: a calendar card (10 to 12 px) and a tile such as History's or a `TrendTile` (14 px). Run-player surfaces keep their own.
- A tab's title and its buttons sit 12 px from the top, a back pill 6 px, and a detail page's title 64 px.
- Type: `text-xs` labels, `text-[15px]` body and bold card titles, `page-title` for a page's title (32 px, also a Sheet's title). Nothing under 12 px. `digits` for numbers, `reading` for the user's notes. A stat figure is `figure` (26 px `digits`), never a hand-typed size.
- Bold is for titles and for the text on buttons, pills and segments. Everything else is `font-semibold` or lighter. `font-extrabold` only on `page-title` and the hero.
- The run player (`run/` pages, its players, `RunField`) and Today's dark card have their own scale: 14, 16 and 17 px text, 28 and 44 px `digits`. Nothing else uses these sizes.
- A heading over a group of cards is `text-xl` in a tab's main column, and `Section` (15 px) in a pane or on a detail page. The size follows the column, never the breakpoint: no `lg:` size switch, Today included.
- A page title, a heading and the text outside a card sit 4 px in from the card's edge (`px-1`).
- The landing page (`/welcome`) has its own larger type for the headline and section titles.
- A header or filter control is a `Pill` (`lib/Pill.svelte`): `h-11`, auto width, an optional icon, bold 15 px text, `shadow-card-sm` (`ink` is flat); variants `surface`, `tint`, `well` and `ink` (picked). `Button` is for full-width actions. Do not hand-type a pill's classes.
- A well sits on a surface. A search or filter field on the page ground is `bg-well-ground`, never `dark:bg-surface`. Use `dark:` only where no token can say it.
- Fields and `<select>` use `.input`, except a lone free-text note: `bg-surface text-[15px] font-semibold placeholder:text-ink-3`. A journal note's date (`DateField pill`) and Pin sit as well pills at the foot of its card.
- Reuse `client/src/lib/` parts (`Section`, `Segmented`, `Tabs`, `Sheet`, `Chart`…) before making new ones.
- Ask before a destructive action with the confirm Sheet (`confirmSheet` from `$lib/confirm.svelte`), never `confirm()`. A destructive answer reads as one (`danger`).
- A page that makes or changes something has a `FormBar` on top: Cancel, the title and Save. Beside the Library's list, an exercise puts Save by its title instead. A `Sheet` keeps its buttons at the bottom. A page that saves as you go (Profile, cycle notes) has no `FormBar` and shows `SaveStatus`.
- An empty list shows `Empty`: a 20 px title, a line on what to do, and a `Button` when there is a next step. A search that finds nothing gets `onclear`. A failed load shows `Offline` ("No signal", what loads when back online, and a Retry `Button`) or `FormError`, never a bare sentence.
- A chart whose count needs explaining has an `Info` button beside its figure. A tap or click opens a note on how it is measured.
- A choice from a list is a `Select`: the phone's own picker, a themed list from `lg`. Days are picked on a `DayPicker`.
- History picks a kind of session on a `Tabs` strip, not a `Select`, so the names show without a tap. The strip pins to the top as the list scrolls, with a blurred ground backing only once pinned. With a kind picked, a row's title is what happened, as the strip names the kind.
- An exercise's history lists every set of a session in order: its number, what it did, then its weight, with alike sets on one line ("1–3"). The date is the row's title, with its year only outside this one; set figures are `digits` at `font-semibold` and 15 px, so only the date is bold. A row names its session only when it is not the exercise's usual one, and sides that differ read "L 8 / R 7 reps".
- A figure over the last 4 weeks is a `TrendTile`: a week on average, its change on the 4 weeks before, 4 bars for its weeks, and a dashed line, with its key, at the 4 before. Today's tiles open Progress on those 4 weeks (`range=4w`).
- Progress picks its view (Time, Climbs, Grades, Strength) on a `Tabs` strip on a phone, with the range and filter as pills below it and the dates under them; a laptop shows all four. A picked week is a chip beside the range, not in its place. On a phone the 4-week tiles show over Time only, under the strip so it never moves, and Climbs / Tries sits over the view it changes. Ten weeks start no earlier than the first session, and the pill still says 10 weeks. Dashes join the mark of the week under way. Each shade means one thing: light green is only a send after a try, an empty outline is not sent, and grey fills nothing. Tries by zone use ink shades only: `ink` Limit, `ink-2` Hard, `ink-3` Easy; what has no zone is left out. Boulders and routes are a chart each, on one scale. A second line on a chart is dashed with small marks. A week with nothing logged is a thin line at the base; weeks before the first session are blank. Grades puts each discipline's hardest send and its grade rows (sent of tried, rate, tries to a send) in a card each under its name. "Sends fall under half at" is the easiest grade with 5+ climbs under 50%; a row under 5 climbs is `text-ink-2` and never sets it. A lift's line runs over its sessions, edge to edge.
- A choice of one from a few is `Segmented`, or drawn like it with `segment-on`. Chips are for picking several. A switch that changes several cards sits once above them, not inside each.
- A page wraps in `Page` (`lib/Page.svelte`): 16 px gutter, 32 px from `lg` (`lg:px-8`), one bottom padding that clears the tab bar (5rem plus the safe area on a phone, 32 px from `md`), and a 1280 px cap. `narrow` caps it at 1104 px (Progress). No page sets its own gutter or bottom padding. `flush` is for a list beside a pane, which sets its own gutters; `bottom={false}` is for a page with a bar stuck to the bottom.
- A button has a word. Below `lg`, a header action with a standard icon (+, profile) may be an icon alone with an `aria-label`; its word returns from `lg`. Other icon-only buttons are close, back, •••, search and settings.
- Controls are at least 44 px. List rows use `list-row`. A row that opens a page ends with a chevron. A picked row is a well 8 px inside its card.
- Under a mouse a row fills as when pressed, and a rounded control takes a faint wash. A square one only changes the cursor.
- Tabs sit at the bottom on a phone, in a left rail from `md`. Today, Plan, a cycle, Journal, History, Progress, the Library and Profile go wide from `lg`.
- From `lg` Plan's views and a cycle put their list or calendar beside a 330 px pane. A row or a day only picks; the pane acts on it (`DayPane`). New cycle has no rail, and shows its preview in the pane from step 3.
- From `lg` Journal and History keep a 420 px list beside a pane that opens what is picked. Journal's pane, and its note page on a phone, show the picked note's week day by day: the note is outlined with `ring-ink`, and its Edit and ••• sit on its card. History's pane keeps the list's place on every link, so a link in it to another page sets `data-sveltekit-noscroll` and `data-sveltekit-replacestate` to `"false"`. History's tiles drop their chevron there, as the list is too narrow for it. While the next session loads, History's pane keeps the last one, dimmed and `inert`; with a kind picked it opens that kind's newest. A session's journal is edited in History's pane too. Below `lg` a form open in either pane fills the window, so a narrowed window keeps what was typed.
- The line between a list and its pane is the pane's `border-l`. A pane's buttons, such as Edit and •••, go in its view's `actions` snippet beside the title, on the card's edge; Journal's go on the outlined note.
- The Library keeps the same 420 px list, but its pane is the session's or exercise's own page, so the address names the item. A row replaces the entry, and `/templates` and `/exercises` open the first item. Its rows drop their chevron from `lg`, as History's do.
- A `Sheet` rises from the bottom on a phone and is a centred dialog from `lg`; `wide` gives it room for two columns.
- The session builder has no rail. From `lg` a pane beside the session shows what is picked; from `xl` the library is a third column on the left. Below `lg` both open as sheets.

## Rules the code does not show

- Change a running session through `openRun`, never `request`; it saves on the phone first.
- Exercises and sessions are retired, never deleted. Unfinished runs count in no chart.
- After changing a handler, run `make openapi`; CI fails on a stale `swagger.json`.
- Tables with `updated_at` need the `touch_updated_at()` trigger.
- The server has four dependencies. Do not add a fifth without a strong reason.

## UX / design decisions

When a UX issue or design question is ambiguous, ask before implementing. Don't pick a direction and build it.

For all design and UI work, follow "Style a screen" above rather than inventing new tokens or components.

## When something is unclear, research first — then ask

Before making assumptions about what a user request means, read the relevant code. If the intent is still ambiguous after reading, ask a specific question. Do not guess and implement — a wrong assumption wastes the user's time and causes frustration. One targeted question is always better than a wrong implementation.

## Specialist agents

Agents live in `.claude/agents/` and each has persistent memory in `.claude/agent-memory/<name>/`. Use them proactively — don't wait to be asked.

### When designing (before implementation)

- **scout** — consult when designing a new feature or UX pattern. Ask "how do other training apps handle X?" to inform the approach before building.
- **librarian** — consult when adding exercises, reviewing catalog gaps, or planning training content. Ask "what exercises should I add for X?" or "is the catalog missing anything for Y?"

### When implementing (during changes)

- **pixel** — consult when proposing component or CSS changes. Before finalizing a UI change, ask pixel whether it's consistent with the design system.
- **copy** — consult when writing new user-facing text. Before finalizing labels, errors, or empty states, ask copy whether the tone is consistent.

### After implementation (post-change review)

Dispatch these on the changed files after completing a feature:

- **pixel** — on any component/CSS changes
- **qa** — on any handler or logic changes
- **simplify** — on any implementation (look for dead code, over-abstraction)
- **scribe** — on any structural change (sync docs with reality)
- **copy** — on any new user-facing text
- **librarian** — on any exercise model or YAML import changes

Run the relevant subset in parallel based on what changed. Not every agent applies to every change.

### Self-improvement

Agents should actively look for ways to improve themselves. When an agent:

- Encounters a pattern it doesn't have a rule for → it should propose adding the rule to its own definition
- Gets corrected by the user → it should save feedback to its memory AND consider whether its checklist or workflow needs updating
- Notices its checklist is incomplete or outdated → it should propose an update to its `.claude/agents/<name>.md` file

Agents evolve with the project. Their definitions are living documents, not fixed specs.

## Agent skills

### Issue tracker

Issues are markdown files under `.scratch/<feature>/` in this repo. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default roles, each written as a `Status:` line in the issue file: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
