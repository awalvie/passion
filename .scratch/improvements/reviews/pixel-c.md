# Pixel review of builder C (Pill, Page, Offline, figure, well-ground)

Paths are under client/src. Read-only review; nothing edited.

## must-fix
1. lib/Offline.svelte:8 — copy breaks grammar for plural callers: "Your sessions loads when you are back online." / "Past runs loads ..." (callers: SectionList.svelte:53, RecentRuns.svelte:38). Fix: pass a verb-free sentence, e.g. `text="Reconnect to see {what}."` or make the line "Back online, {what} will load." Both read right for "This page", "The plan", "Your sessions", "Past runs".
2. routes/(app)/(tabs)/+page.svelte:216 — Today is `<Page flush>` and its inner rows are `px-4` only. Old wrapper was `lg:max-w-[1200px] lg:px-4`; it is now 1280 with a 16 px gutter at every width, while every other page has 32 px from `lg`. Fix: either wrap the lg layout in `lg:px-4` again (to reach 32 px total) or drop `flush` and let Page gutter it and remove the inner `px-4`. Check which inner blocks (header 218, FormError 239, cards) rely on the 16 px and adjust together.

## should-fix
3. lib/Pill.svelte:33 — `px-4` for every variant. Old Save pill (FormBar, tint) and old Journal "New entry" had `px-5`; old Today/Progress chevron pills had `pr-3.5 pl-4`. Save now looks 8 px narrower, and the Progress range/filter pills (progress/+page.svelte:296,300) lost their trailing-chevron optical padding. Fix: keep `px-4` as the rule, but add `class="px-5"` on FormBar's Save (FormBar.svelte:58) or accept the change and say so. Nit if the owner does not care.
4. lib/Pill.svelte:25 — `ink` variant now gets `shadow-card-sm`; the old picked chip (progress:676, templates/[id]:388) had no shadow (an inverted chip is flat). Disabled opacity changed 40 to 50. Fix: `ink: 'bg-ink text-ground'`.
5. routes/(app)/(tabs)/history/+page.svelte (`mt-1 figure`, ~line 100 span) — History tile figure went from 22 px/leading-none to 26 px/line-height 1.1. The tile is the 14 px-padding tile and is narrow in the 420 px list; confirm it does not wrap or grow the row height. The rule says tiles use `figure`, so keep it, but check at 375 px with "10h 25m" style values.
6. Page `flush` and `bottom` are justified but undocumented. CLAUDE.md "A page wraps in `Page`" line says "No page sets its own gutter or bottom padding", yet 5 pages use `flush` (Today, History, Journal, Library layout; their lists add `px-4 lg:px-6` themselves at history/+page.svelte:195, journal/+page.svelte:142, library/+layout.svelte:72) and 2 use `bottom={false}` (progress:280 header, cycles/new:92). Fix: add one sentence: "`flush` is for a list beside a pane, which sets its own gutters (16 px, 24 px from `lg`); `bottom={false}` is for a page with a bar stuck to the bottom." Also decide whether the pane lists' `lg:px-6` is the intended exception (it makes the gutter 24 px vs Page's 32 px); if so, name it.
7. routes/(app)/(tabs)/(library)/exercises/new/+page.svelte:50 — still hand-types `px-4 pb-6` inside the Library `Page flush`. Works, but is the one form page that does not match sibling pane lists (`px-6` from lg). Check at lg that the form lines up with the list's title. Fix: `px-4 lg:px-6`, or leave out `pb-6` because Page already pads the bottom (double padding at the bottom now).
8. Double bottom padding: `Page` adds 5rem (phone) and the tabs layout adds 4.25rem when a session is live (+layout.svelte:~37), which sums to 9.25rem as before, OK. But Library `Page flush` plus children's own `pb-6` (library/+layout.svelte:72, history:195, journal:142, exercises/new:50) now stack on top of Page's pb: 24 px extra at the bottom on md+ (md:pb-8 + pb-6). Fix: drop the inner `pb-6` on those lists if the extra air is not wanted.
9. routes/(app)/(tabs)/history/+page.svelte:325 — History's pane Edit is `surface`; Journal's Edit is `well` (journal/+page.svelte:126). Rule: a well sits on a surface. Check whether the History Edit sits on the card (then `well`) or on the ground beside the title (then `surface` is right). history/[id]:16 is in NavBar on ground, `surface` correct.

## nit
10. lib/LibrarySearch.svelte:9, lib/LibraryFilters.svelte:49, templates/[id]/+page.svelte:283,290 — leftover trailing space inside class strings after the `dark:` removal ("text-ink "). Trim.
11. tokens.css:9,59 — `--well-ground`: light #e8e4d8 equals `--well` (right: on the ground), dark #171e19 equals `--surface` (right: lifts above #0c110e ground). Same as the old `dark:bg-surface` swap, so no regression. Fine. The rule text in CLAUDE.md is correct.
12. templates/[id]/+page.svelte:283 `rounded-[18px]` and :290 `text-sm` are off-scale (radius rule: rounded-2xl for a well; type: 15 px/text-xs). Pre-existing, but this file was touched. Fix: `rounded-2xl`, and `text-xs`/`text-[15px]` on the centre chips.
13. routes/(app)/(tabs)/plan/cycles/new/+page.svelte:92,216 — `<Page bottom={false}><form ...>` on one line; format normally. `min-h-[calc(100dvh-4rem)]` stays right.
14. routes/(app)/(tabs)/+error.svelte:21 — error page was `lg:px-6`, is now `lg:px-8`, so its title shifts 8 px from where the failed list tab put it ("keeps its place" comment). Page also adds bottom padding. Acceptable; tell the owner or use `flush` plus the old padding if the title must not move.
15. Hand-typed pills still left: lib/ExerciseList.svelte:71 (round add icon button, fine as an icon tile), lib/TemplateEditor.svelte:487 (`h-12 rounded-full bg-well ... Add section`; h-12 breaks h-11 and should be `<Pill variant="well">`; builder B owns the file, so hand off), lib/ClimbsPlayer.svelte:485,490 (run player, own scale, leave), lib/Toast.svelte:60 (`h-11 rounded-full bg-tint`; a tint Pill would fit, builder E owns it), lib/RunPage.svelte:137 (run player, leave), lib/DateField.svelte:27 (pill variant of a field; ok).
16. Hand-typed gutters left: history/+page.svelte:231 and Tabs.svelte:27 use `-mx-4 lg:-mx-6` to bleed the strip; matches the flush `lg:px-6` and is consistent. journal/+page.svelte:246 and history:278 pane bodies use `px-8` (pane rhythm, fine). NavBar.svelte:23 has its own `lg:max-w-[1280px] lg:px-8`, which matches Page; ok.
17. Offline copy: title "No signal" is good and matches hooks.client.ts. CLAUDE.md says Offline shows "a Retry `Button`"; it does (inside `lg:w-60`). The error page Offline passes `retry` that uses goto with invalidateAll; good. Offline renders a full Empty card (20 px title) inside a Sheet (RecentRuns, in a run) and a 3xl card in SectionList; check it is not too heavy in the small RecentRuns `Section`.
18. Pill is an `<a>` with `use:tick` skipped when href: haptic prop is ignored for links. Fine, but the prop doc is silent; ignore.

## Checked and fine
- Pill variants match the rule (`surface`, `tint`, `well`, `ink`), `h-11`, bold 15 px, `shadow-card-sm`; `tint` keeps `shadow-tint`; `type="button"` default and `use:tick` guarded.
- All figure usages (progress, TrendTile, history) use the 26 px token; Sheet title uses `page-title` as the amended rule says.
- Page keeps 1280/1104 caps; Progress header moved from `px-10` at every width to the Page gutter, which is the intended fix.

## Fixed
- 1: Offline text is "Reconnect to see {what}."; callers pass lowercase what (your sessions, past runs, the plan, this page).
- 3/4: Pill `ink` is flat (no shadow). FormBar Save gets `px-5` as before. CLAUDE.md Pill rule notes `ink` is flat. Progress chevron pill padding left as is.
- 5: History tile figure is `truncate` so it cannot wrap.
- 6: CLAUDE.md Page rule documents `flush` and `bottom={false}`; both have real uses.
- 7/8: dropped inner `pb-6` in History, Journal, Library layout; exercises/new now `px-4 lg:px-6`, no `pb-6`.
- 10: trailing spaces trimmed in LibrarySearch, LibraryFilters.
- 9 skipped: History's Edit sits on the ground beside the title, so `surface` is right.
- 2 (D), 12-15 (other owners / off-scale pre-existing), templates/[id] trailing spaces (B-owned), skipped.
- check: only errors are in progress.test.ts (D's). vitest run.
