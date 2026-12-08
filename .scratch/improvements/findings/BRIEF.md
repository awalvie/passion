# Discovery brief (shared by every team member)

We are charting a prioritised backlog of product and implementation improvements for Passion,
a training log for climbers (Go server in server/, SvelteKit 5 client in client/, catalog YAML in catalog/).
Read CLAUDE.md first: its "Style a screen" and "Rules the code does not show" are the house rules.

You are on a discovery pass. Do NOT edit app code, do NOT commit, do NOT run git add.
Write your findings to the single file you were assigned under .scratch/improvements/findings/.

Format each finding as:

### <short name>
- **Kind:** product | implementation | design | copy
- **Evidence:** file:line references, or the external source/URL
- **Problem:** what's wrong or missing, for the climber or the codebase
- **Proposal:** a concrete change, specific enough to ticket
- **Size:** S (hours) | M (a day or two) | L (a week+)
- **Impact:** high | medium | low, with one line why
- **Open question:** the decision the owner must make before building it, if any

End with a "Top 3" list: the findings you'd do first and why.
Prefer fewer, sharper findings over a long list of nits. Group nits into one finding.
Keep your final message to me short: the file path and your Top 3.
