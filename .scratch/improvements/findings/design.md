# Design consistency audit

Method: grep sweep of every route and `lib/` component against "Style a screen", `tokens.css` and `app.css`. Good news first: no text under 12px, no raw hex in route/lib markup outside the run field and the template colour picker, all text fields use `.input`, no divide-y, no stray inline `<svg>` for shapes Icon has (two small ones, below). The "lots of little inconsistencies" are mostly one cause: **the same control or surface is re-typed as a class string in many files**, and each copy drifted. Findings are grouped so each is one ticket.

### 1. Hand-rolled pill buttons (the biggest source of drift)
- **Kind:** design
- **Evidence:** the string `rounded-full bg-surface ... text-[15px] font-bold shadow-card-sm` is typed out in 15 files: `lib/NavBar.svelte:28`, `lib/FormBar.svelte:46` (`pill`), `routes/(app)/(tabs)/+page.svelte:229,236`, `history/+page.svelte:285,326`, `history/[id]/+page.svelte:14`, `history/progress/+page.svelte:95,283,680`, `journal/+page.svelte:153`, `exercises/[id]/+page.svelte:139,156`, `templates/[id]/+page.svelte:389`, `plan/+page.svelte:173,177`, `(library)/+layout.svelte:47`. Hand-rolled lime save buttons (`bg-tint ... shadow-tint`): `lib/FormBar.svelte:62`, `exercises/[id]/+page.svelte:163`, `plan/+page.svelte:262`, `lib/DayPane.svelte:61`. `Button.svelte` only has 14/12-high full-width variants, so none of these can use it. The Empty "Clear" button (`lib/Empty.svelte:11`) is a third look (`bg-well`).
- **Problem:** Padding differs by file (`pr-4 pl-2.5`, `px-4`, `pr-5 pl-4`, `pr-3.5 pl-4`), gaps differ (`gap-0.5/1/1.5/2`), some have `shadow-card` at `lg` and some `shadow-card-sm`. Any style change must be made in 15 places; this is why pills look slightly off between pages.
- **Proposal:** Add `size` (`pill` = h-11 auto-width) and `variant` (`pill`, `pill-tint`, `pill-well`, `pill-ink` for the picked state) to `Button.svelte`, or a small `Pill.svelte` that renders an `<a>` or `<button>` with a leading/trailing icon snippet. Migrate NavBar, FormBar, the page headers, filter pills and Empty's Clear. Keep `icon` circles (`size-11 rounded-full bg-surface shadow-card-sm`) as a second prop. One `lg` shadow rule.
- **Size:** M
- **Impact:** high, fixes the most visible drift and makes every later style change one edit.
- **Open question:** one component with variants, or leave Button for full-width actions and add Pill for header/filter controls?

### 2. Type sizes off the scale
- **Kind:** design
- **Evidence:** scale is `text-xs` (262 uses), `text-[15px]` (260), `page-title`, `text-xl`. Off-scale outside the run player: `text-[17px]` Today `+page.svelte:267,274` and `run/[id]/+page.svelte:475,491,762`; `text-[28px]` Today `:312,318`; `text-[22px]` `history/+page.svelte:188`; `text-[26px]` for stat figures in `history/progress/+page.svelte:259,484,488,535,545` and `lib/TrendTile.svelte:39`; `text-[13px]` `lib/Notes.svelte:51`, `lib/LibrarySessions.svelte:64`; `text-[14px]` `lib/OpenPlayer.svelte:153`; `text-sm` (14px) `templates/[id]/+page.svelte:289`; `text-base` `templates/[id]:366`, `lib/SectionEditor.svelte:60`; `text-lg` `lib/ExerciseHistory.svelte:104`, `templates/[id]:319`; `text-[32px]` hand-typed in `lib/Sheet.svelte:127`, `lib/ExerciseHistory.svelte:77,81`, Today `:262` instead of `page-title`. The run player uses `text-sm`/`text-base`/`text-lg`/`text-[17px]` throughout (ClimbsPlayer, SetsPlayer, TimerPlayer, OpenPlayer, RunPage).
- **Problem:** Eight extra sizes (13, 14, 16, 17, 18, 22, 26, 28) with no rule; the same job (stat figure, section title in a template, "Read all") has different sizes on different pages. Also card titles in templates/[id] are `text-base` or `text-[17px]` where the rule says bold 15px.
- **Proposal:** (a) Replace the hand-typed 32px with `page-title` (Sheet title, Today "Your first week", ExerciseHistory figures use `digits text-[32px]`: make a `digits-lg` utility). (b) Pick one stat-figure size: add `@utility figure` (26px digits) and use it in TrendTile, progress, History tiles (22px today). (c) Snap 13/14/16/18 to `text-xs`/`text-[15px]`/`text-xl`. (d) Document the run player as its own scale (see rules section) instead of auditing it against the app scale.
- **Size:** M
- **Impact:** medium, small per place but visible side by side.
- **Open question:** is the run page allowed a bigger scale (17/28/44)? If yes, write it down; if no, it needs a pass.

### 3. Card padding and radius not 18px / 24px
- **Kind:** design
- **Evidence:** `px-3.5` (14px): `history/+page.svelte:198,202,212` (tiles), `plan/cycles/new/+page.svelte:160`, `templates/[id]/+page.svelte:299` (`p-3.5`); `px-3`: `lib/CycleCalendar.svelte:59`, `routes/(app)/run/[id]/+page.svelte:733`; `px-2.5 pt-3.5`: `lib/CyclePreview.svelte:18`, `lib/AddSession.svelte:239`, `exercises/[id]/+page.svelte:197` (`p-2.5`); `px-4`: `lib/TemplateEditor.svelte:422,467`, `lib/SectionEditor.svelte:67`, `lib/JournalSheet.svelte:52`; `p-4` `JournalSheet:50`. Radius: 18px / 20px / 22px / 2xl on card-like surfaces: `lib/Select.svelte:121` (20), `lib/ExercisePicker.svelte:51` (2xl), `lib/Info.svelte:27`, `lib/RunPage.svelte:170` error (2xl), `lib/SectionEditor.svelte:94` (2xl), `lib/TabBar.svelte:95` (22), `ClimbsPlayer` and `SetsPlayer` (18). 22 `rounded-2xl` and 16 `rounded-[18px]` in total.
- **Problem:** Calendars and tiles are deliberately tighter, but nothing says so; the rest read as mistakes. Inner wells at 18px next to 24px cards, nested radius rule is unwritten.
- **Proposal:** Allow-list in the rules: calendar cards (`px-2.5/3`), tiles (14px) and run-player surfaces. Everything else becomes `p-[18px]`/`rounded-3xl`: TemplateEditor, SectionEditor, JournalSheet, plan/cycles/new list, templates/[id]:299, Select/ExercisePicker panels (`rounded-3xl`), RunPage error (use `FormError`). Add one rule: a well inside a card is `rounded-2xl` (16), a card is `rounded-3xl`, nothing is 18/20/22.
- **Size:** S
- **Impact:** medium.
- **Open question:** none beyond approving the allow-list.

### 4. Lone free-text note fields: four paddings
- **Kind:** design
- **Evidence:** textareas styled `bg-surface text-[15px] font-semibold placeholder:text-ink-3` differ: `plan/cycles/[id]:243` and `new:149` (`rounded-3xl px-[18px] py-3.5 shadow-card`), `lib/JournalSheet.svelte:50` (`p-4`, no shadow), `lib/RunPage.svelte:237` (`p-[18px]`, no shadow), `ClimbsPlayer:460,469` (`rounded-[18px] p-3.5`), `lib/EntryForm.svelte:115` (`p-[18px] pb-2`, transparent). Focus ring: cycles use `focus:shadow-[0_0_0_2px_var(--ink-3)]`, others `outline-none` with no focus indicator at all.
- **Problem:** Same field, different edge, padding and focus. Several have no visible focus state (a11y).
- **Proposal:** Add a `.note-field` class in `app.css` (3xl radius, 18px padding, shadow-card, focus ring) and use it in the six places.
- **Size:** S
- **Impact:** medium.
- **Open question:** none.

### 5. Hairlines: 13 hand-typed `shadow-[inset_0_1px_0_var(--line)]`
- **Kind:** design
- **Evidence:** `lib/ExerciseForm.svelte:60,81,97,104`, `lib/ChoiceEditor.svelte:39`, `lib/SectionEditor.svelte:67`, `lib/ExercisePicker.svelte:51`, `lib/CycleCalendar.svelte:115`, `lib/RunView.svelte:155`, `plan/cycles/[id]:332`, `profile/+page.svelte:135`, `templates/[id]:475`, `Today +page.svelte:447` (`border-t` with a `line` variable, the only real `border-t` row), `lib/Notes.svelte:49` (`[&+&]:border-t border-line`, a full-width line rather than the inset hairline).
- **Problem:** Rows should use `list-row`. These use `[&>:not(:first-child)]` hacks or `border-t`, so the line differs (inset vs border), and `list-row`'s press/hover fill does not apply.
- **Proposal:** Switch the `<li>`/row ones to `list-row` (ChoiceEditor, SectionEditor, ExercisePicker, profile, Today :447, Notes). Add `@utility hairline` (the same inset shadow) for dividers that are not rows (ExerciseForm blocks, CycleCalendar legend, RunView).
- **Size:** S
- **Impact:** low-medium.
- **Open question:** none.

### 6. Chevron rule applied unevenly
- **Kind:** design
- **Evidence:** rule: a row that opens a page ends with a chevron, dropped from `lg` where a pane opens. Hidden at lg: History, Library, Journal (`cls`), ExerciseHistory. Not hidden but in a pane layout: `lib/PlanGoals.svelte:54,77` (partly, `!wide`), `lib/DaySessions.svelte:29`, `lib/RunView.svelte:141`. Sizes in use: 14px, 15, 16, `1rem`, 18px, `1.125rem`, `1.25rem`; strokes 2.2, 2.4, 2.6 or default; colour `text-ink-3` vs `text-ink-2` (`welcome:137`, `lib/ClimbsPlayer:412`). Wrapper is hand-typed `<span class="text-ink-3"><Icon .../></span>` 30+ times.
- **Problem:** Chevrons are different sizes and weights page to page; an exact "row ends with a chevron" check would flag rows without any (`lib/BlockDays`, `lib/RecentRuns` rows to confirm).
- **Proposal:** Add `lib/Chevron.svelte` (18px, stroke 2.4, `text-ink-3`, `shrink-0`, optional `lg:hidden` prop). Replace all row chevrons; keep inline "More ›" link chevrons at 14px as `size="sm"`. Then run a pass listing every `<li><a>` without one.
- **Size:** S-M
- **Impact:** medium.
- **Open question:** none.

### 7. Page frame: gutters, caps and bottom padding differ per page
- **Kind:** design
- **Evidence:** Desktop gutter `lg:px-6` (history, library, +error), `lg:px-8` (plan, profile, cycles), `lg:px-10` + `max-w-[1104px]` (progress), others none. Mobile bottom padding: `pb-6` (history/exercise, journal/[id], library), `pb-8` (plan, profile), `pb-[calc(env(safe-area-inset-bottom)+5rem)]` (goals/[key], cycles/[id]), none on `exercises/new`, `history/[id]`. Top: `pt-2` vs `pt-[calc(env(safe-area-inset-top)+0.75rem)]` for tabs vs details (as the rule says), but `exercises/[id]` uses `pt-2 lg:pt-3`. Page title `px-1` rule: missing on `history/exercise/[id]:28`, `exercises/[id]:147`, `templates/[id]:214`, `plan/cycles/new:108`, `RunView:131`, auth pages (all inside `px-1` headers except these).
- **Problem:** Edges and bottom space jump when you move between pages; a page ending 24px vs 80px from the tab bar.
- **Proposal:** A `lib/Page.svelte` (or a `.page` utility) taking `wide`/`narrow`: sets gap-3.5, `px-4 lg:px-8`, `pb`, and max width (1280, or 1104 for progress). Migrate the ten wrappers. Decide the bottom padding once (mobile tab bar height + 1rem).
- **Size:** M
- **Impact:** medium.
- **Open question:** why does progress cap at 1104 and gutter at 40? If deliberate, keep as `narrow`.

### 8. Empty states and the "No signal" notice are ad hoc
- **Kind:** design
- **Evidence:** Ad-hoc empties (should be `Empty`): `templates/[id]/+page.svelte:456` and `lib/TemplatePlan.svelte:50` (identical "No sections yet."), `lib/DayPane.svelte:82` ("Nothing planned"), `lib/SectionEditor.svelte:94`, `lib/TemplateEditor.svelte:464`, `lib/ChoiceEditor.svelte:51`, `lib/RunPage.svelte:144`, `templates/[id]:451`, `lib/TemplatePlan.svelte:46`, `lib/ExerciseHistory.svelte:133`. Offline notice written four ways: `plan/+page.svelte:199` (card), `lib/RecentRuns.svelte:38`, `lib/SectionList.svelte:48` (plain text), `Today +page.svelte:318` (28px headline in the hero). Today's hero "Nothing on this day"/"No signal" use a 28px heading while `Empty` uses 20px.
- **Problem:** Some empties have no next step; the offline message has three treatments and three wordings ("The plan needs one to load" etc.).
- **Proposal:** (a) Replace card-level empties with `Empty` (title, one line, button). Inside-card empties (SectionEditor, ChoiceEditor, step lists) get an `Empty` `inline` variant: no card, `text-[15px] font-semibold text-ink-2` with the same 2-line structure. (b) One `Offline` component ("No signal", "<What> loads when you are back online.", Retry) used by plan, RecentRuns, SectionList, Today. Hand to copy for wording.
- **Size:** S-M
- **Impact:** medium.
- **Open question:** is a Retry button wanted on offline notices?

### 9. Hover/press: wells and `hover:` bypass the shared rule
- **Kind:** design
- **Evidence:** there is zero `hover:` in markup, good; rows depend on `app.css` rules. But rows built as `<li>` with a non-direct child link (e.g. `<li><span><a>`) or `<div>` rows with `onclick` miss them; the `.list-row.flush` plumbing needs `--flush` set per card (`progress +page:582,640` set `-0.625rem`, others not). Cards with `p-[18px]` rows inside (GoalList `px-[18px]`, Today `:341`) lack `--flush` so hover washes stop at 8px inside the card while the row text is at 18px.
- **Problem:** Hover wash width differs per card (visible on desktop only).
- **Proposal:** Set `--flush` to `-0.625rem` on every card with 18px padding that holds `list-row` links; do it in `.list-row.flush` default by using `calc(0.5rem - 18px + ...)` or a `card-rows` class. Audit by grepping `list-row` parents.
- **Size:** S
- **Impact:** low.
- **Open question:** none.

### 10. Dark-mode gaps
- **Kind:** design
- **Evidence:** Hard-coded colours that ignore the token system: `lib/TabBar.svelte:95,112` and `lib/RunField.svelte:57` shadows, `lib/WeekStrip.svelte:51` (`rgba(198,240,91,0.32)` halo, should be a token like `--live-halo` has), `Today +page.svelte:275` (`rgba(242,246,234,0.35)` ring), `lib/SessionIcon.svelte:41,42` and `WeekStrip:53` (`bg-ink text-ground dark:bg-white/15 dark:text-ink`: done/started look totally different in dark, same string typed three times), `templates/[id]:282,289`, `lib/LibraryFilters.svelte:49`, `lib/LibrarySearch.svelte:9` (`bg-well dark:bg-surface`: well vs surface toggled by `dark:` where tokens should say it). `TimerPlayer.svelte:209` `bg-[#0f2a1c]`. `ClimbsPlayer`/`SetsPlayer`/`TimerFlap` use `bg-white/…`, `bg-black/…` and `rgba(255,255,255,0.06)` hairlines (fine on the run field; flag as the run player's own palette). `select.input` chevron is a raw `%236b7280` data URI in both themes.
- **Problem:** `dark:` used for "which of well/surface looks right here" 6 times: that is a missing token (a "well on ground vs on surface" token). Tile "done" mark is typed three times.
- **Proposal:** Add tokens `--halo-tint` (lime halo), `--shadow-bar`; add `--well-on-ground` or restore the rule "well sits only on a surface, surface on ground" so `dark:bg-surface` goes away; move the done-state string into one `markDone` class in `app.css`. Replace `bg-[#0f2a1c]` with a token (`--run-card`).
- **Size:** S-M
- **Impact:** medium (dark mode is a first-class theme).
- **Open question:** which wells on ground (LibrarySearch, Notes in templates) should stay well in dark?

### 11. Touch targets under 44px that I could find
- **Kind:** design
- **Evidence:** `templates/[id]:289` chips `h-8` (display-only, ok), `lib/RunField.svelte:81,86` `h-9` pills (the clock; check if tappable), `lib/SetsPlayer.svelte:171` `size-10` with `before:-inset-1` (reaches 48, ok), `lib/Info.svelte:19` uses `-m-3 size-11` (ok), `lib/ExerciseForm.svelte:126` `size-11`. The `.run-tag` is h-10 with a `-inset` of 2px, so 44px: fine. I found no bare `size-8/9/10` button without an extension. `LibrarySessions.svelte:64` `size-8` and `BlockDays.svelte:53` `size-8` are inside larger rows. No violation beyond `RunField:86` (verify; it has `animation` so it is the live clock, likely tappable at 36px).
- **Problem:** One probable under-size (the live clock pill).
- **Proposal:** Add `relative before:absolute before:-inset-1` to `RunField.svelte:86` if it is a button.
- **Size:** S
- **Impact:** low.
- **Open question:** none.

### 12. Duplicate components and typed-out controls
- **Kind:** implementation
- **Evidence:** Segmented control hand-built in `lib/BlockLength.svelte:40,70` and `progress +page.svelte:435,631` next to `lib/Segmented.svelte`; Sheet title in `lib/Sheet.svelte:127` duplicates `page-title`; empty/offline (see 8); done-mark string (see 10); `Section.svelte` (15px) and many hand-typed `<h2 class="px-1 text-[15px] font-bold">` (`mb-1`, `mt-1` variants, ~12 places) and `<h2 class="px-1 text-xl font-bold tracking-tight">` with and without `tracking-tight` (`plan/+page.svelte:206,232,334` lack it, Today has it): heading tracking inconsistent. Goals shown by four components: `GoalList`, `GoalCards`, `PlanGoals`, `PastGoals`. Players: `ClimbsPlayer`/`SetsPlayer`/`TimerPlayer`/`OpenPlayer` each re-type the dock button and `PINNED`/label eyebrow (`font-digits text-sm tracking-[0.1em]`) strings.
- **Problem:** Drift sources, as in 1.
- **Proposal:** Add `Heading` (variants `main` = text-xl tracking-tight, `pane` = Section) so the "heading over a group of cards" rule lives in one place; make `BlockLength` use `Segmented` with an editable last cell or add a `custom` snippet; add a `RunEyebrow` utility `eyebrow` for the 5 player copies.
- **Size:** M
- **Impact:** medium.
- **Open question:** none.

### 13. Bold only for titles: rule vs reality
- **Kind:** design (rule)
- **Evidence:** rule says only titles are bold. Reality: every button and pill is `font-bold` (Button.svelte:`font-bold`, NavBar, FormBar, 15 pills), `Segmented` `font-bold`, labels in login/signup `text-xs font-bold` (6) while the other 50 labels are `font-semibold` (`<label class="block text-xs font-semibold text-ink-2">`), `profile/+page.svelte:135` row label `font-bold`, `lib/GoalList.svelte:28` goal text `font-bold`, `font-extrabold` in 11 files outside titles (`Stepper`, `FilterLine`, `LibraryFilters`, `LibrarySessions:64`).
- **Problem:** The written rule is violated by the most-used controls, so a reviewer cannot tell a violation from a norm.
- **Proposal:** Amend the rule: "Bold for titles and for text on buttons, pills and segments. Everything else semibold." Then fix the real outliers: auth labels to semibold, GoalList and profile row to semibold, `font-extrabold` only for `page-title` and the hero.
- **Size:** S
- **Impact:** low-medium.
- **Open question:** accept the amended rule?

### 14. Field labels: two spacing styles
- **Kind:** design
- **Evidence:** labels as `flex flex-col gap-1.5` wrapping the input (21 uses), `block ... for=` with `mt-1.5` on the input (23, e.g. ExerciseForm) and `mt-1` on login/signup/others.
- **Problem:** 4px vs 6px between label and field.
- **Proposal:** `@utility field-label` or a `Field.svelte` (label + `.input` slot, gap 6px); migrate login, signup, ExerciseForm, SectionEditor, GoalSheet, TemplateEditor.
- **Size:** S-M
- **Impact:** low.
- **Open question:** none.

### 15. FormBar coverage
- **Kind:** design
- **Evidence:** Has FormBar: exercises/new, exercises/[id], history, cycles/new, TemplateEditor, EntryForm, SessionJournalForm. Forms without it: `plan/cycles/[id]` (a notes textarea saving inline), `profile` (toggles), `RunPage`/`run/[id]` (run field, exempt), login/signup (exempt: unauthenticated), sheets (`GoalSheet`, `DaySheets`: sheet buttons at bottom, as the rule says). I found no real miss; `cycles/[id]` notes edit is the only one to check: it saves on blur?
- **Problem:** None confirmed; the rule says "a page that makes or changes something", which is unclear for inline-autosave pages (cycle notes, profile).
- **Proposal:** Add to the rule: "Autosaving pages (profile, cycle notes) have no FormBar and show `SaveStatus`." Check cycle notes uses `SaveStatus`.
- **Size:** S
- **Impact:** low.
- **Open question:** none.

## Rules in "Style a screen" that conflict or are unclear

1. **Bold vs buttons** (finding 13): the written "only titles are bold" is not what any button does. Amend.
2. **Type scale excludes the run player and big figures** (finding 2): 17px, 26px, 28px, 44px are everywhere. Either add them (`figure` 26, run scale) or ban them. Today's hero uses 28px and 20px headings for the same job.
3. **Which radius is a "well"?** Cards 24px, wells inside "8px inside" but the code uses 16 (`rounded-2xl`), 18, 15, 13 (`rounded-[11px]` tiles). Write "wells and tiles 16px; icon tiles 12px; nothing else".
4. **Heading rule has three cases** (text-xl in main column, Section in pane/detail, `px-1`) but `GoalCards.svelte:42` switches size by breakpoint (`lg:text-[15px]`) and Today's pinned heading is `text-[15px]` only at `lg`. State that the choice follows the column, not the breakpoint, or that Today is an exception.
5. **"Lime never text" vs `text-tint`**: `SetsPlayer.svelte:175` and `templates/[id]:205` use `text-tint` (on dark ground, fine). The agent rule says `text-tint` is never text on a light ground; CLAUDE.md says never text. Reconcile: "lime text only on the hero, the dock and the run field".
6. **Icon-only buttons** (agent checklist) and CLAUDE.md differ: CLAUDE.md never states it. Plan's "New goal"/"New cycle" buttons are icon-only below `lg` (`plan/+page.svelte:173,177`), Today's profile button is icon-only, `DayPane.svelte:55` and `DayPicker` chevrons: confirm owner policy and put it in CLAUDE.md.
7. **Offline/error empty states are not described**; add: "A failed load shows `Offline` or `FormError`, never a bare sentence."
8. **Padding exceptions** (finding 3): calendars and tiles are 10-14px. Write them down.
9. **No rule for a page's bottom padding or `lg` gutter** (finding 7).
10. **Hover wash**: "a rounded control takes a faint wash, a square one only changes the cursor" is implemented by a CSS attribute selector on `[class*='rounded']`, which silently excludes any control whose radius is set by `rounded-[..]` variants via a component prop. Document that new controls need a `rounded-*` class literal in markup.

## Top 3

1. **Finding 1, one pill component.** 15 files re-type the same control; fixing it is the highest-leverage change and removes most of the "little" differences owners see between pages.
2. **Findings 3 + 4, card/field edges** (padding 18/radius 24, `.note-field`). Cheap, mechanical, visible on every form and list.
3. **Finding 7 + 8, a `Page` frame and shared `Empty`/`Offline`.** Fixes the jump in edges/bottom space between pages and the four versions of "No signal"; pairs well with the rule amendments (13, scale, radii) so future reviews have a truthful baseline.
