# Progress

As of 2026-12-14, after the first flyable build of the Spectrum port. The browser game is
playable. `CLAUDE.md` holds the rules and decisions, `intent/intent.md` the build order, and
`intent/port/overview.md` the plan for the port. Each intent file has its own `Status:` line.

## Picking up

```sh
python3 -m http.server 8000   # the prototype, at http://localhost:8000 (?seed=N repeats a game)
node --test                   # 208 tests passed
npm run test:spectrum         # 50 tests passed, in Fuse
node tools/tables.js          # regenerate the tables, for JavaScript and Z80
node tools/font.js            # regenerate the font
node tools/build-spectrum.js  # build/space_miner.tap (7462 of 15104 bytes)
```

## What works

**In the browser:** a title screen, levels, waves of drifting, rotating asteroids, flying
the ship (W, A, D), the targeting laser (L, then W A S D), rockets (Space), ore to collect,
the status panel, fuel and hull damage, returning to the mothership (M) and game over.
P pauses, full stop steps one update, O adds asteroids to go over budget.

**On the Spectrum:** fly the ship among the stars (A and D turn, W thrusts). Ready and tested
against JavaScript:

- screen, line drawing and box erasing
- record layouts and the comparison helper (`tools/fuse/records.js`)
- pools, random numbers, movement with wrapping, decimal digits
- drawing the ship, asteroids, target, rockets, rings and ore from their records
- dot erasing and colour cells
- text and numbers in our font
- the status panel, redrawn only where it changes
- keyboard input
- the ship's turning, thrust and drag

## Recent changes to the game

- One white ore row in the panel: 2 digits for each type, counting down what is still needed.
- The targeting cross (red) and blast circle (yellow) show only while the laser is on. The
  mark is kept, and Space still fires at it.
- A collision throws debris and flashes the ship red.
- Each hit on the ship loses one of each ore aboard. Delivered ore is safe.

## Done

| Section | Intents |
|---|---|
| `foundation/` | all |
| `display/` | all |
| `spectrum/` | build, test harness, lines, erasing, timing |
| `ship/` | input, movement, fuel, damage |
| `asteroids/` | shapes, movement, drawing, damage |
| `weapons/` | targeting, rockets, blast, explosions |
| `ore/` | pieces (shapes still to be checked by eye), collection |
| `game-flow/` | states, game over, level requirements, waves, mothership return, menu |
| `port/foundation/` | all 3: record tests, pools and random numbers, maths |
| `port/display/` | all 4: shapes, dots, text, panel |

`port/ship/input.md` and `port/ship/movement.md` are in progress, waiting for a check by
hand: fly the ship, and hold W, S, A, D, Space, L, R and M to see that each shows its letter
(Space shows `+`).

`spectrum/screen.md` is in progress: it needs an eye check for tearing or flicker
(`open -a Fuse build/space_miner.tap`).

## Next

1. `port/ship/condition.md`: fuel and hull, with the panel. Step 10 of the 25 in the port.
2. The rest of the port, in the order in `intent/port/overview.md`, with `ship/harm` after
   `ore/collection`. Check the timings at `asteroids/collision` and `weapons/rockets`.
3. Not yet built anywhere: sound (`intent/sound/`), rocket types, modules, the shop, C64.

## Things to know first

- **The target is dear on the Spectrum:** about 29,600 T-states, a fifth of an update, while
  aiming. Check it again at `proof/budget`, or make it cheaper.
- **Balance is a guess.** Ore pay, fuel and repair prices, tank size, damage and the ore
  lost to a hit need playing.
- **Colour clash.** Colour is by 8x8 cell, so things near the target or a crashing ship take
  its colour. Accepted so far.
- **Bank 2 space.** 7,462 of 15,104 bytes used. If the port will not fit, plan other banks.
- **Budget.** At most 500 line pixels per update and 3 asteroids to a wave. The timing
  scenes (`docs/spectrum.md`) show 4 would also fit, if wanted. The 30,000 T-states kept
  for game logic and sound is an estimate.
  Moving an object is about 290 T-states, counted and not measured.
- **To judge by play.** Asteroid speed and outlines, cursor speed, blast radius, rocket
  speed and range.

## Working agreement

- Plan in `intent/` first, and build a feature only when asked.
- Each feature has tests and documentation, in a few hundred changed lines.
- Commits are made by hand, by the project owner, not by Claude.
