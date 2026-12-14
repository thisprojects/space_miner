# Progress

As of 2026-12-14, after display text. `CLAUDE.md` holds the rules and decisions,
and `intent/intent.md` the build order. Each intent file has its own `Status:` line.

## Picking up

```sh
python3 -m http.server 8000   # the prototype, at http://localhost:8000 (?seed=N repeats a game)
node --test                   # 142 tests passed
npm run test:spectrum         # 16 tests passed, in Fuse
node tools/tables.js          # regenerate the tables, for JavaScript and Z80
node tools/font.js            # regenerate the font
node tools/build-spectrum.js  # build/space_miner.tap (3068 of 15104 bytes)
```

## What works

In the browser: flying the ship (W, A, D), three drifting, rotating asteroids, the
targeting laser (L, then W A S D) and rockets (Space) that break the
asteroids. P pauses, full stop steps one
update, O adds asteroids to go over budget.

On the Spectrum: only a test pattern. The screen, line and erase routines are written and
timed; no game logic is ported.

## Done

| Section | Intents |
|---|---|
| `foundation/` | all |
| `display/` | framebuffer, lines, erasing, budget counts, text |
| `spectrum/` | build, test harness, lines, erasing, timing |
| `ship/` | input, movement |
| `asteroids/` | shapes, movement, drawing, damage |
| `weapons/` | targeting, rockets, blast, explosions |
| `ore/` | pieces (shapes still to be checked by eye), collection |

`spectrum/screen.md` is in progress: it needs an eye check for tearing or flicker
(`open -a Fuse build/space_miner.tap`).

## Next

1. `display/`: status panel. `ship/`: fuel, damage.
2. `game-flow/`: states, level requirements, waves, mothership return, game over. The game
   is then playable.
3. Rocket types, modules, the mothership shop, sound, the rest of the Spectrum port, C64.

## Things to know first

- **Ore.** Collected into `Cargo` (`js/game/ore.js`). Nothing spends it yet, and it shows
  only in the status line under the game.
- **The ship is never harmed.** Blast and collision damage are in `ship/damage.md`.
- **Not on the Z80 yet.** `plotDot` (dots erased without boxes) and everything in
  `js/game/`.
- **Budget.** At most 500 line pixels per update and 3 asteroids to a wave. The timing
  scenes (`docs/spectrum.md`) show 4 would also fit, if wanted. The 30,000 T-states kept
  for game logic and sound is an estimate.
- **No waves or collisions yet.** The three starting asteroids in `js/main.js` are
  temporary, and they pass through the ship.
- **To judge by play.** Asteroid speed and outlines, cursor speed, blast radius, rocket
  speed and range.

## Working agreement

- Plan in `intent/` first, and build a feature only when asked.
- Each feature has tests and documentation, in a few hundred changed lines.
- Commits are made by hand, by the project owner, not by Claude.
