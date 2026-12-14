# Progress

As of 2026-12-14, after level requirements. `CLAUDE.md` holds the rules and decisions,
and `intent/intent.md` the build order. Each intent file has its own `Status:` line.

## Picking up

```sh
python3 -m http.server 8000   # the prototype, at http://localhost:8000 (?seed=N repeats a game)
node --test                   # 173 tests passed
npm run test:spectrum         # 16 tests passed, in Fuse
node tools/tables.js          # regenerate the tables, for JavaScript and Z80
node tools/font.js            # regenerate the font
node tools/build-spectrum.js  # build/space_miner.tap (3068 of 15104 bytes)
```

## What works

In the browser: a title screen and game over, flying the ship (W, A, D), three drifting, rotating asteroids, the
targeting laser (L, then W A S D), rockets (Space) that break the asteroids,
ore to collect, the status panel, fuel and hull damage. P pauses, full stop steps one
update, O adds asteroids to go over budget.

On the Spectrum: only a test pattern. The screen, line and erase routines are written and
timed; no game logic is ported.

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
| `game-flow/` | states, game over, level requirements |

`spectrum/screen.md` is in progress: it needs an eye check for tearing or flicker
(`open -a Fuse build/space_miner.tap`).

## Next

1. `game-flow/`: waves, mothership return. The game is then playable,
   apart from refuelling and repair in the mothership menu.
2. Rocket types, modules, the mothership shop, sound, the rest of the Spectrum port, C64.

## Things to know first

- **Panel values.** Credits, level and delivered are in `Stats`
  (`js/game/stats.js`), waiting for the mothership return. `js/game/level.js` has `deliver`,
  `levelComplete`, `nextLevel`, and `waveSize` and `speedSteps` for waves.
- **Not on the Z80 yet.** `plotDot` (dots erased without boxes) and everything in
  `js/game/`.
- **Budget.** At most 500 line pixels per update and 3 asteroids to a wave. The timing
  scenes (`docs/spectrum.md`) show 4 would also fit, if wanted. The 30,000 T-states kept
  for game logic and sound is an estimate.
- **No waves yet.** The three starting asteroids in `js/game/game.js`
  are temporary.
- **To judge by play.** Asteroid speed and outlines, cursor speed, blast radius, rocket
  speed and range.

## Working agreement

- Plan in `intent/` first, and build a feature only when asked.
- Each feature has tests and documentation, in a few hundred changed lines.
- Commits are made by hand, by the project owner, not by Claude.
