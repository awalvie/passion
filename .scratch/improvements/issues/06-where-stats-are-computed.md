# Are stats computed in the browser or on the server?

Type: research
Status: resolved
Blocked by: 05

## Question

Every figure today is computed in the browser from raw rows; History and Progress download every run, and for long ranges every climb and set. New metrics multiply that code. Do we add a server stats endpoint now, later, or never?

Fact to fetch first: how many runs, climbs and sets the owner's account holds on prod, and the size of the `/runs`, `/climbs` and `/sets` responses for the full range. (Prod is queryable; see the project memory.) The answer decides whether this is a problem this year.

Then the owner decides between:

## Options

1. **Client now, one deep module.** Build `progressView(...)` in the client (backlog item 20), add the new metrics there, and only stop the layout's whole-history fetch (item 35, first step). Fastest to the owner's metrics. The move to the server, if ever needed, is real work later.
2. **Server endpoint first.** `GET /api/v1/stats?from&to` returns per-session and per-week aggregates in plain SQL; the client formats. Testable against SQL and reusable for export, but an L item before any new metric ships, and a second place where "what is a send" is defined.
3. **Split.** Per-session aggregates on the server (they never change once a session is finished); windows and charts in the client.

## Recommendation

Option 1 unless the measurement shows a full-range load over about 1 MB or 5,000 climb rows; then option 3. One owner's account is unlikely to need option 2 for years.

## Unblocks

Backlog items 20, 35 (beyond its first step) and 41.

## Answer

Option 1: client now, one deep module (`progressView`, backlog item 20), plus the cheap first step of item 35 (the tabs layout asks only for open runs). The lead decided on the recommendation. The prod row counts were not measured: the query to prod was refused in this session. The data belongs to one climber, so the 1 MB and 5,000-climb line is not expected soon. Revisit option 3 if History or Progress loads feel slow. Consulted: architecture findings, metrics findings.
