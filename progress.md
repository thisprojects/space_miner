# Progress

As of 2026-12-16, after the whole-game timing on the Spectrum: all 25 port features are built. The browser game is
playable. `CLAUDE.md` holds the rules and decisions, `intent/intent.md` the build order, and
`intent/port/overview.md` the plan for the port. Each intent file has its own `Status:` line.

## Picking up

```sh
python3 -m http.server 8000   # the prototype, at http://localhost:8000 (?seed=N repeats a game)
node --test                   # 228 tests passed
npm run test:spectrum         # 117 tests passed, in Fuse
node tools/tables.js          # regenerate the tables, for JavaScript and Z80
node tools/font.js            # regenerate the font
node tools/build-spectrum.js  # build/space_miner.tap (13077 of 15104 bytes)
/Applications/Fuse.app/Contents/MacOS/Fuse --machine 128 --no-sound \
  --joystick-keyboard-output=0 --tape build/space_miner.tap   # play it on the Spectrum
```

Without that last switch (the `=` matters), Fuse's keyboard joystick takes the A key.

## What works

**In the browser:** a title screen, levels, waves of drifting, rotating asteroids, flying
the ship (W, A, D), the targeting laser (L, then W A S D), rockets (Space), ore to collect,
the status panel, fuel and hull damage, returning to the mothership (M) and game over.
P pauses, full stop steps one update, O adds asteroids to go over budget.

**On the Spectrum:** a title screen; Space starts a game. Fly the ship (A and D turn, W thrusts) among drifting
asteroids that arrive in waves of two or three, with the status panel and fuel running down. L switches the targeting
laser; W A S D then move its red mark and the ship only drifts. Space fires a rocket at the
mark; it goes off at the first asteroid, breaks what is in its blast and shows a ring. Broken
quarters drop ore that drifts and fades; fly into it to collect it and the panel counts down
(each level asks for 2 to 5 of each type; M returns to the mothership to deliver, buy and launch). Flying into an asteroid breaks a quarter,
costs 20 hull and one of each ore, and flashes the ship; four crashes destroy it, GAME OVER
follows, and Space returns to the title for another game. Ready and tested
against JavaScript:

- screen, line drawing and box erasing
- record layouts and the comparison helper (`tools/fuse/records.js`)
- pools, random numbers, movement with wrapping, decimal digits
- drawing the ship, asteroids, target, rockets, rings and ore from their records
- dot erasing and colour cells
- text and numbers in our font
- the status panel, redrawn only where it changes
- keyboard input
- the ship's turning, thrust, drag, fuel, damage and relaunch
- asteroids spawning, drifting, turning, breaking into quarters and splitting apart
- whole-game timing: typical update 82,000-87,000 T-states of 141,800, game logic 10,000; only
  opening a screen goes over; the busiest sky does not fit (see below)
- whole games: three recorded games, about 2,900 updates, give the same records in the two
  versions after every update
- mothership: M counts down 5 seconds, delivers and pays, tops up a low tank; the menu sells
  fuel and repairs and launches the next level
- game flow: title, playing and game over, the wreck and its explosion, a new game from the
  frame count; ore is now drawn
- levels and waves: random requirements per level, difficulty, a wave of 2-3 asteroids from the
  edges (never near the ship) 25 updates after the sky clears
- harm: crashes and your own blasts wear down the hull and cost ore; debris and the red flash
- ore: released, drifting, fading, destroyed by blasts, collected into the cargo
- the blast: quarters broken, splits, rings (a ring is 10,800 T-states to draw)
- rockets: aim, fly, strike, launch (about 4,000 T-states each in flight; at most 2)
- hit tests: near, in a blast, the quarter at a point, the quarters in a blast (170 to 520
  T-states each, 2,300 to 3,000 for a blast on one asteroid)

## Sound

The AY chip is emulated in the browser (`js/platform/ay.js`, `sound.js`; X mutes; `sound-test.html`
to listen). The effects player is built in both versions (`js/game/effects.js`,
`z80/game/effects.asm`): 432 bytes, about 2,100 T-states an update with three channels busy (2,800
with the register write). Nothing plays in the game yet, as there are no effects. Next in
`intent/sound/`: the effects, then the title music. See `docs/sound.md`.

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
| `spectrum/` | build, test harness, screen, lines, erasing, timing |
| `ship/` | input, movement, fuel, damage |
| `asteroids/` | shapes, movement, drawing, damage |
| `weapons/` | targeting, rockets, blast, explosions |
| `ore/` | pieces (shapes still to be checked by eye), collection |
| `game-flow/` | states, game over, level requirements, waves, mothership return, menu |
| `port/foundation/` | all 3: record tests, pools and random numbers, maths |
| `port/display/` | all 4: shapes, dots, text, panel |
| `port/ship/` | all 4: input, movement, condition, harm |
| `port/asteroids/` | movement, collision, damage |
| `port/weapons/` | laser, rockets, blast |
| `port/ore/` | pieces, collection |
| `port/game-flow/` | states, mothership, menu, levels and waves |
| `port/proof/` | replay, budget |

## Next

1. The port is finished. Choose between: making the busiest sky fit (ore with fewer dots or
   capped at 4, a cheaper target), then sound (`intent/sound/`), or rocket types, modules and the
   shop, or the C64.
2. Not yet built anywhere: sound (`intent/sound/`), rocket types, modules, the shop, C64.

## Things to know first

- **Two rockets, not four.** Four rockets in flight (15,000-18,000 T-states) made an update
  take 3 frames with the laser on, so the pool is 2 (JavaScript too; `CLAUDE.md` updated).
  Revisit if the target ring gets cheaper.
- **A crash while firing on a loaded screen drops to 3 frames an update** for the few updates
  the flash, debris, rings, 2 rockets and the laser overlap. Everything else keeps 25 a second.
- **Ore drawing:** up to 4 pieces keep 25 a second; 5 or more with the laser on take 3 frames
  an update. See the budget below.
- **Firing with the laser on is right at the limit.** While a ring shows, the target's yellow
  ring is left out (JavaScript too), and 2 rockets plus 2 rings then take about 201 frames for
  100 updates. Anything more in that moment (ore, debris, sound) will tip it over.
- **The target is dear on the Spectrum:** about 29,600 T-states, a fifth of an update, while
  aiming. Check it again at `proof/budget`, or make it cheaper.
- **Balance is a guess.** Ore pay, fuel and repair prices, tank size, damage and the ore
  lost to a hit need playing.
- **Colour clash.** Colour is by 8x8 cell, so things near the target or a crashing ship take
  its colour. Accepted so far.
- **Bank 2 space.** 13,077 of 15,104 bytes used (12,645 after the 25 port features, plus the sound effects
  player), so 2,027 are left (`docs/memory.md`). The rest of sound may need 1,500-3,500: if so,
  plan other banks.
- **Port sizes run over.** Dots, the panel and others came out up to twice their estimates.
  Split a feature before starting if it looks past 400 lines.
- **If Fuse tests say "did not finish",** the screen may have been misread from the Fuse
  window rather than the Z80 failing. See `tools/fuse/harness.js`.
- **Budget.** At most 500 line pixels per update and 3 asteroids to a wave. Measured over whole
  games (`docs/spectrum.md`, Whole-game timing): a typical update takes 82,000-87,000 of 141,800
  T-states, game logic about 10,000 (45,000 at the worst). The busiest sky the rules allow
  takes 127,500 typically and 27% of its updates run late, mostly with 5 or more pieces of ore
  or the laser with rockets. Sound has about 55,000 T-states in typical play and none in that
  sky. Cheaper ore or target fixes it.
- **To judge by play.** Asteroid speed and outlines, cursor speed, blast radius, rocket
  speed and range.

## Working agreement

- Plan in `intent/` first, and build a feature only when asked.
- Each feature has tests and documentation, in a few hundred changed lines.
- Commits are made by hand, by the project owner, not by Claude.
