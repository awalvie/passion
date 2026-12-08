# Which style rules change, so the design fixes have a true baseline?

Type: grilling
Status: resolved

## Question

The design audit found that several inconsistencies are places where the written rules ("Style a screen" in CLAUDE.md and the pixel agent's checklist) are silent or do not match what the app does. Each needs a yes, no or other answer before its backlog item can be specced.

1. **Bold.** pixel says "bold only for titles", but every button, pill and segment is bold. Amend to "bold for titles and for text on buttons, pills and segments; everything else semibold"?
2. **Type scale.** Add a stat-figure size (26 px, a `figure` utility)? Is the run player allowed its own larger scale (17, 28, 44 px), written down, or must it join the app's?
3. **Radius.** Card 24 px. Is a well or tile inside a card 16 px, an icon tile 12 px, and nothing else?
4. **Padding exceptions.** Are calendar cards (10 to 12 px) and tiles (14 px) named exceptions to 18 px?
5. **Page frame.** One `lg` gutter (32 px?) and one bottom padding for every page? Does Progress keep its narrower cap (1104 px)?
6. **Pill.** One `Button` with pill variants, or a separate `Pill` part for header and filter controls?
7. **Wells on ground.** Search and filter fields sit on the page, and use `bg-well dark:bg-surface`. A new token, or a rule that a well only sits on a surface?
8. **Lime as text.** CLAUDE.md says never; the dock and the run field use `text-tint` on dark ground. Write that exception, or remove it?
9. **Icon-only buttons.** Allowed below `lg` for "New goal", "New cycle", Profile? CLAUDE.md does not say.
10. **Failed loads.** Add "a failed load shows `Offline` or `FormError`, never a bare sentence"? Does `Offline` carry a Retry button?
11. **Autosave pages.** Add "a page that saves as you go (Profile, cycle notes) has no `FormBar` and shows `SaveStatus`"?
12. **Headings.** Does heading size follow the column (main or pane) and never the breakpoint, or is Today an exception?

## Options

For each: accept the amendment as worded, reject it (the code changes to match the current rule), or reword.

## Recommendation

Accept 1, 2 (figure size, and a written run-player scale), 3, 4, 5 (32 px; Progress keeps its cap as `narrow`), 6 (a separate `Pill`, leaving `Button` for full-width actions), 7 (a token), 8 (write the exception), 10 (with Retry), 11 and 12 (follows the column). Ask the owner about 9 with screenshots. Have pixel check the final wording, then update CLAUDE.md and `.claude/agents/pixel.md` together.

## Unblocks

Backlog items 22 to 28.


## Answer

Accept 1, 2 (a figure size, and a written run-player scale), 3, 4, 5 (32 px lg gutter; Progress keeps its cap as narrow), 6 (a separate Pill; Button stays for full-width actions), 7 (a token), 8 (write the exception), 10 (Offline with Retry), 11 and 12 (follows the column). 9: icon-only buttons are allowed below lg for header actions with a standard icon (+, profile) and an aria-label; the label returns from lg. The lead decided 9 as the team was not split; the owner can overrule. Next: pixel checks the final wording, then CLAUDE.md and .claude/agents/pixel.md are updated together.
