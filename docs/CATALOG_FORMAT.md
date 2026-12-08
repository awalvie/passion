# Catalog format

A catalog is a folder of YAML files. The app comes with one catalog in `catalog/`. A private
catalog has the same layout:

```
movements/   one exercise in each file (required)
blocks/      sections that sessions share
sessions/    one session in each file
```

A file name has only lower case letters, digits and underscores. Other files use the name
without `.yaml` to refer to the file.

If a file has a key that the loader does not know, the load stops.

## Exercises

```yaml
id: 693a8297-678c-4c14-8ee9-9b3582f4f588
name: Repeaters 7:3 (20 mm Edge)
style: timed_reps
tags: [endurance, fingers, hangboard]
notes: Keep 1-2 reps in reserve on the last set.
sets: 4
reps: 6
rep_seconds: 7
rep_rest_seconds: 3
set_rest_seconds: 180
```

An exercise must have an `id`, a `name` and a `style`. The `style` is `reps_and_sets`,
`timed_reps`, `climbing` or `open`. It sets the screen that the exercise uses during a session.

These keys hold numbers: `sets`, `reps`, `seconds`, `rep_seconds`, `rep_rest_seconds`,
`set_rest_seconds` and `prep_seconds`.

If each rep of a `timed_reps` exercise has a different time, use `ladder: [3, 6, 9]`. Do not
use `rep_seconds` with a ladder.

`target_pct` (1 to 150, `timed_reps` only) is the share of the newest max hang test, as total
load, that the exercise hangs with. The timer finds the test with the same arms: a two-arm
exercise reads the two-arm test, a sided one reads the one-arm test, each side from its own
result. Without a body weight on the test, or without a test, it shows no target. A session
step may set its own `target_pct`. Do not set it on a hang with the feet on the floor.

If the numbers are for each side, set `sides`:

- `none` (the default): one side, or both together.
- `sequential`: all the reps of a set on the left, then on the right. `side_switch_seconds`
  is the pause between them. Without it, the switch uses `rep_rest_seconds`.
- `alternate` (`timed_reps` only): one rep left, one rep right, in turn. The other arm's hang
  is the rest. `side_switch_seconds` is an extra pause between the arms, 0 by default, on top
  of a short prep. Left goes first.

`per_side: true` still loads and means `sides: sequential`.

The keys `tags`, `notes`, `source`, `media`, `test` and `target_pct` are optional.

### Tests

`test: load` or `test: reps` marks an exercise as a test. Its results are followed on their
own line in Progress.

- `load`: the result is the heaviest valid set. Log the weight added to the body (below zero
  when you take weight off). It shows as a share of body weight, so the person types their
  weight in the session. A set is valid when every planned hang is held for its full time and
  every planned rep is done.
- `reps`: the result is the most reps in one set.

A test is its own exercise. Do not mark a training exercise as a test.

Never change a test's edge, time, rhythm, arms or rep rule in place. A changed protocol is a
new file with a new id. The old file is deleted, and it keeps its history.

A server that does not know `test` stops the load, so a private catalog that uses it needs
the new server.

## Blocks

A block is a section that more than one session uses, for example a warm-up. When the
catalog loads, each session gets its own copy of the block.

```yaml
id: f8830077-4e8a-4088-9b6b-2a3da7d29538
name: Drills
items:
    - movement: silent_feet
      sets: 2
    - menu:
        name: Drills
        pick: 1
        of: [soft_hands, down_climbing]
```

A `movement` gives the name of an exercise. It can change the numbers of the exercise for
this block only.

A `menu` gives a choice of exercises. It must have `pick`, which is the number to do. If
`pick` is 0, the person can skip the menu.

## Sessions

```yaml
id: bfbfa010-1020-4c47-85ce-38d8cfec9ae0
name: Boulder Session
color: '#ef4444'
icon: mountain
items:
    - block: warm_up
    - block: drills
```

A session is a list of blocks. It can also have `notes`, `needs`, `source`, `tags`, `color`
and `icon`. Put quotes around the `color`. If you do not, YAML reads it as a comment.

## Ids and names

To give a new file its id, run `make catalog-ids`. Do not write an id yourself. If you copy
a file to make a new one, delete the `id` line first.

The id connects a file to its row in the database. Thus you can rename or move a file and
keep its history.

A name without a prefix refers to a file in the same catalog. In a private catalog,
`app:down_climbing` refers to the exercise that comes with the app.

If you delete a file, its exercise or session is retired. It goes out of the library, but the
sessions that use it continue to work.

If you edit a catalog item in the app, the edit stays until its file changes. Then the file
replaces the edit.

To examine a private catalog without the server, run
`go run ./server/cmd/catalogcheck <tree>...`.

## What can go in `catalog/`

The repository's licence covers `catalog/`, so all of it is public:

- Write notes in your own words.
- Do not copy the sessions of a paid programme.
- You can use sets, reps and rest times, because they are facts.

Put all other content in a private catalog.
