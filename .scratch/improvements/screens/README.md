# Passion screenshots

Taken 2026-12-02 on branch wayfinder/improvements. App left running on http://localhost:8090.

## Start it

Port 8080 was taken by another project, so the app runs on 8090.

    cd /home/awalvie/code/lamp/passion
    nix develop -c make db-up
    nix develop -c make client        # builds the client into server/web/dist
    # config that loads the private catalog for the dev user (local only, kept out of the repo):
    S=/tmp/claude-1000/-home-awalvie-code-lamp-passion/9739db92-0570-440c-8d5e-e4a54b363366/scratchpad
    PASSION_CONFIG=$S/passion.yaml PASSION_ADDR=:8090 nohup nix develop -c go run ./server/cmd/passion > $S/app.log 2>&1 &
    nix develop -c go run ./server/cmd/seed -addr http://localhost:8090

passion.yaml holds `catalog.private: [{location: /home/awalvie/code/lamp/passion-private-catalog, owner: [dev@passion.local]}]`.
It is needed because `make seed` expects templates (Limit Session, Integrated Strength, Endurance, Lead) that exist only in the
private catalog; with the public catalog alone seed fails with `no session template named "Endurance"`.

Login: dev@passion.local / passion-dev (seed makes 62 days, 3 cycles).

## Browser

Playwright from nixpkgs (no flake entry). Scripts: $S/shots.cjs and $S/run.cjs (scratchpad). Run with:

    export PLAYWRIGHT_BROWSERS_PATH=/nix/store/7smgq9p7vkbgcayr193w07a9nzsvqjpx-playwright-browsers
    export CHROME=$PLAYWRIGHT_BROWSERS_PATH/chromium-1248/chrome-linux64/chrome
    # node_modules/playwright-core in $S symlinks to /nix/store/b9w6cwvhknb3gr2zpx3k7sgri2s4mwxh-playwright-core-1.64.1
    /nix/store/b71pp6v8i9v6cjv6d3qnhbsb29p73bcz-nodejs-24.22.3/bin/node $S/shots.cjs

(Store paths came from `nix build nixpkgs#playwright-driver.browsers nixpkgs#playwright-driver nixpkgs#nodejs --no-link --print-out-paths`.)
The script signs in through the login form. Phone is 390x844 at 2x with touch; laptop is 1440x900.

## Files

`<viewport>-<theme>-<screen>.png`, for phone-light, phone-dark, laptop-light. Screens: welcome, login, today, plan, cycle,
cycle-new, journal, journal-new, history, history-session, history-exercise, progress-time/climbs/grades/strength (range=10w),
library-templates, library-template, template-edit, template-new, library-exercises, library-exercise, profile,
empty-search (Library exercises, search with no match), run (first open step with timer), run-overview (section list with
"Pick now"), run-step1..8 (successive steps via Done; step3 is the climbing logger, step5 the overview mid-run).

## Tests

- Go: `go test ./... -count=1 -p 1` with the flake's TEST_DATABASE_URL: all packages ok, 0 failures.
- Client: `pnpm --dir client test`: 21 files, 295 tests, all passed.

## Not captured

- Sets logger (reps/weight/timed sets): the live run is a Lead session (climbing and open steps only). Start Integrated Strength
  from Library to see it.
- Journal note page (/journal/<id>) and its pane: seed makes no journal entries, only session journals (see history-session).
- Laptop run-step views show the run as a narrow centred column; that is how it renders.
- A run is left live (Lead, started from Today) so Today shows a running state in later screenshots.
