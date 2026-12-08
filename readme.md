<h1 align="center">Passion</h1>

<p align="center">
  <img src="https://img.shields.io/badge/Go-1.26-00ADD8?style=flat-square&logo=go&logoColor=white" alt="Go 1.26">
  <img src="https://img.shields.io/badge/PostgreSQL-18-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 18">
  <img src="https://img.shields.io/badge/Svelte-5-FF3E00?style=flat-square&logo=svelte&logoColor=white" alt="Svelte 5">
  <img src="https://img.shields.io/badge/licence-PolyForm_Noncommercial-555?style=flat-square" alt="PolyForm Noncommercial">
</p>

<p align="center">Passion is a training log for climbers.</p>

<p align="center"><img src="docs/screenshots/laptop-today.png" alt="Today on a laptop: last week, this week and next beside today's session" width="900"></p>

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/screenshots/phone-cycle.png" alt="A six-week cycle on a calendar" width="180"><br>Plan</td>
    <td align="center" width="25%"><img src="docs/screenshots/phone-session.png" alt="A session with its sections" width="180"><br>Train</td>
    <td align="center" width="25%"><img src="docs/screenshots/phone-progress.png" alt="Progress for climbs" width="180"><br>Look back</td>
    <td align="center" width="25%"><img src="docs/screenshots/phone-journal.png" alt="The Journal with two pinned notes" width="180"><br>Journal</td>
  </tr>
</table>

## Features

<details>
<summary>Plan your training: cycles, repeats, time off and goals</summary>
<br>
<table>
  <tr>
    <td align="center"><img src="docs/screenshots/phone-cycle.png" alt="A six-week cycle on a calendar" width="360"><br>A cycle</td>
    <td align="center"><img src="docs/screenshots/phone-today.png" alt="Today with this week and the next session" width="360"><br>Today</td>
  </tr>
</table>
</details>

<details>
<summary>Run a session: hangs, sets and reps, climbs</summary>
<br>
<table>
  <tr>
    <td align="center"><img src="docs/screenshots/phone-session.png" alt="A session with its sections" width="360"><br>The session</td>
    <td align="center"><img src="docs/screenshots/phone-sets.png" alt="Sets with last time's reps and weight" width="360"><br>Sets</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/phone-timer.png" alt="A hang timer counting down" width="360"><br>Hang timer</td>
    <td align="center"><img src="docs/screenshots/phone-climbs.png" alt="Logging a climb" width="360"><br>Climbs</td>
  </tr>
</table>

A hang can run one arm at a time: all the reps on one side then the other, or one rep each in turn.
Log the weight for each side. Logging a climb takes fewer taps. It may carry stars (1 to 3) and a short label. If a save fails, the session says so
and offers Retry or Discard. Two phones that edit one session no longer overwrite each other.
Start works with no signal for a blank session and for any session the phone has already seen.
The app opens with no signal too, and sends the session when the signal returns.
</details>

<details>
<summary>Test your strength: max hang, weighted pull-up, pull-ups, one-arm hang, repeaters</summary>
<br>
The Finger test and Pull test sessions are ordinary sessions. An exercise the catalog marks as a test
is followed on its own line: the heaviest full set as a share of your body weight (with the total kg
beside it), or the most reps in one set. Type your weight in the session that holds a test. The Endurance test (7:3 repeaters to failure) counts the hangs you held, and the timer shows 80% of your last max hang as the total load, with the added load to reach it.
They show in a Tests card on Progress, under Strength.
Any timed exercise can set a target, a share of your newest max hang test with the same arms (one-arm hangs use the one-arm test, each side from its own). The timer shows the total load and the added load, and starts with the added load set. You can still change it. Set the share on the exercise, or on a step in a session.
</details>

<details>
<summary>See your hours, climbs, grades and loads over time</summary>
<br>
<table>
  <tr>
    <td align="center"><img src="docs/screenshots/phone-history.png" alt="History with time, climbs and hardest send" width="360"><br>History</td>
    <td align="center"><img src="docs/screenshots/phone-past.png" alt="A past session with its session journal and sets" width="360"><br>A past session</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/phone-progress.png" alt="Progress for climbs" width="360"><br>Progress</td>
    <td align="center"><img src="docs/screenshots/phone-exercise.png" alt="The history of weighted pull-ups" width="360"><br>One exercise</td>
  </tr>
</table>

Today shows Sessions a week and Climbs a session over the last 4 weeks. Progress shows the longest
rest under Time, climbs and tries per session and per climb, and sends by try under Climbs. Grades
lists each grade as sent of tried, with its rate and where sends fall under half. Under Time, how
hard sessions felt and your energy before them show by week from your session journals, with a
note when three sessions in a row felt 9 or more out of 10. Under Strength, Time under tension adds up
the seconds you hung each week, and a hang with sides that differ draws Left and Right as two lines.
Climbs splits each week's tries into Limit, Hard and Easy against your hardest send in the 8 weeks before.
</details>

<details>
<summary>Keep a training journal</summary>
<br>
<table>
  <tr>
    <td align="center"><img src="docs/screenshots/phone-journal.png" alt="The Journal with two pinned notes" width="360"><br>Journal</td>
    <td align="center"><img src="docs/screenshots/phone-pinned.png" alt="Pinned notes at the start of a session" width="360"><br>Pinned notes</td>
  </tr>
</table>
</details>

<details>
<summary>Use the exercises and sessions that come with the app, or build your own</summary>
<br>
<table>
  <tr>
    <td align="center"><img src="docs/screenshots/phone-library.png" alt="The library of sessions" width="360"><br>Library</td>
    <td align="center"><img src="docs/screenshots/phone-template.png" alt="The sections of a session" width="360"><br>A session's sections</td>
  </tr>
</table>
</details>

<details>
<summary>Change your time zone, and take your data with you</summary>
<br>

Moving to another time zone changes what "today" means for new sessions. Sessions you already
logged keep their date, and planned sessions stay on their calendar days.

`GET /api/v1/accounts/me/export` sends one JSON file with everything the account owns:
exercises, sessions, cycles, planned sessions, runs with their sets and climbs, journal, goals,
time off and centres. It has a `version` field. It never holds another account's data. Change
the zone with `PUT /api/v1/accounts/me/timezone`.
</details>

## Run it

```sh
curl -LO https://github.com/awalvie/passion/raw/master/docker-compose.yml
echo "POSTGRES_PASSWORD=$(openssl rand -hex 16)" > .env
docker compose up -d
```

Open <http://localhost:8080> and sign up. On an iPhone, add it to the Home Screen from Safari.

[Deploy](docs/DEPLOY.md) covers the binary, systemd and building from source.

## Docs

- [Deploy](docs/DEPLOY.md)
- [Develop](docs/DEVELOPMENT.md)
- [Catalog format](docs/CATALOG_FORMAT.md)
- API docs at `/api/docs/` on a running server

## Licence

[PolyForm Noncommercial 1.0.0](LICENSE).
