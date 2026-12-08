# Should a send move straight to the next climb?

Type: prototype
Status: resolved

## Question

Logging a climb is one tap per go, then "Add climb", then a scroll of the grade strip if the grade changes. Over 20 to 40 boulders this is the daily friction. What is the fastest flow the owner trusts not to mis-log?

Mock, on a phone, and let the owner try each with one thumb:

- **Send, next:** after a send, open a fresh card on the same grade. As the default, as a second button, or on a long press?
- **Grade nudge:** one tap harder or easier beside the big grade, next to the strip.
- **Undo:** what a mistaken auto-advance costs to take back.
- Where "Add climb" sits so the thumb reaches it.

## Options

1. Auto-advance after every send (fewest taps; wrong when repeating a climb or adding a note).
2. A separate "Send, next" beside Send (one more control, no surprise).
3. Leave the flow; add only the grade nudge.

## Recommendation

Mock 1 and 2. Expect 2, with the nudge, to be the safe pick. First walk the present flow on a phone and count taps: the report's counts were read from code, not measured.

## Unblocks

Backlog item 36.

## Answer

Mock B (`.scratch/improvements/prototypes/climb-logging/`): "Send, next climb" plus an Undo toast; Add climb moves up under the buttons. 17 to 11 taps for six climbs (counted from code, not driven). One change from the mock: "Send, next climb" is not lime, as the session's Done bar is already lime on the same screen; it is a surface button (`bg-surface text-ink`). Consulted: prototype agent (picked B). Lead accepted.
