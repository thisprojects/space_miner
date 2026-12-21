# Progress

As of 2026-12-18: all 25 port features are built, with buildings and the zone map
ported since. The browser game is playable, and has gone ahead of the Spectrum with zone opening,
zone opening's screens and the rest of the progression (the ships, their shop, the plough, tough asteroids, rockets, the readout and zone parameters are all ported). `CLAUDE.md` holds the rules and decisions, `intent/intent.md` the build order, and
`intent/port/overview.md` the plan for the port. Each intent file has its own `Status:` line.

## Picking up

```sh
python3 -m http.server 8000   # the prototype, at http://localhost:8000 (?seed=N repeats a game, ?cheat=1 opens it all)
python3 tools/serve.py        # the same, but the browser keeps no copies of the modules
node --test                   # 483 tests passed
npm run test:spectrum         # 225 tests in Fuse (full run 2026-12-21: 205 passed; the 20 budget and replay ones did not fit, fixed, and passed on their own) (writes build/fuse-*.jsonl)
npm run timing:spectrum       # where the Fuse time went, after a run
node tools/tables.js          # regenerate the tables, for JavaScript and Z80
node tools/font.js            # regenerate the font
node tools/icons.js           # regenerate the 16x16 building icons
node tools/build-spectrum.js  # build/space_miner.tap (bank 2: 13099 of 15104; slow: 4998 of 8192)
/Applications/Fuse.app/Contents/MacOS/Fuse --machine 128 --no-sound \
  --joystick-keyboard-output=0 --tape build/space_miner.tap   # play it on the Spectrum
```

Without that last switch (the `=` matters), Fuse's keyboard joystick takes the A key.

## What works

**In the browser:** a title screen, levels, waves of drifting, rotating asteroids, flying
the ship (W, A, D), the targeting laser (L, then W A S D), rockets (Space), ore to collect,
the status panel, fuel and hull damage, returning to the mothership (M) and game over, with
sound effects and title music. A return with ore
shows a countdown of it into credits.
A new game starts in a zone picked on the map. At the mothership, BUILD spends delivered ore on
three buildings for cheaper fuel and repairs, and TRAVEL moves between the six zones.
P pauses, full stop steps one update, O adds asteroids to go over budget.

**Ahead of the Spectrum, in the browser only** (the ships, shop and readout were here until the Spectrum port of 2026-12-19):
- **Zone opening.** The six zones open in order as each is completed (a notice screen says which).
- **Ships.** Scout, Hauler, Tank and Fighter, each with its own turning, thrust, fuel burn, ore reach
  and outline (`intent/ship/fleet.md`). The SHIPS line of the mothership menu is the shop: buy a ship
  once its zone is complete, and fly any you own (`intent/game-flow/mothership-shop.md`).
- **Rocket readout.** The ships page shows each ship's rocket with the factory's notches, and the
  building page what the factory's next level adds (`intent/weapons/rocket-readout.md`).
- **Zone parameters.** Each zone has its own asteroid speed, wave size and delay, ore drift and life, pay
  and difficulty ceiling, and its own level counter (`intent/progression/zone-parameters.md`).
- **Ship rockets.** Each ship's rocket has its own speed, range and blast size, and the munitions
  factory adds a notch for every third level built (`intent/weapons/rocket-types.md`). The Scout's
  range is 90 now, on the Spectrum too.
- **The Tank's plough.** Its flat front breaks asteroid quarters at no cost and mines every other
  one; rockets still hurt it (`intent/ship/plough.md`).
- **Tough asteroids.** In GAMMA, 60 seconds into a level and then 3 minutes after each one is cleared,
  the next wave is blue and only the plough breaks it (`intent/asteroids/tough.md`).
- **`?cheat=1`** starts a game with the zones open, the ships on sale and plenty of credits and ore.
- The ping and fanfare on the zone map, and a colour for each zone name.

**On the Spectrum:** a title screen; Space opens the zone map, and a game starts in the zone
picked. The mothership also builds and travels, as in the browser. Fly the ship (A and D turn,
W thrusts) among drifting
asteroids that arrive in waves of two or three, with the status panel and fuel running down. L switches the targeting
laser; W A S D then move its red mark and the ship only drifts. Space fires a rocket at the
mark; it goes off at the first asteroid, breaks what is in its blast and shows a ring. Broken
quarters drop ore that drifts and fades; fly into it to collect it and the panel counts down
(each level asks for 2 to 5 of each type; M returns to the mothership to deliver, buy and launch). Flying into an asteroid breaks a quarter,
costs 20 hull and one of each ore, and flashes the ship; four crashes destroy it, GAME OVER
follows, and Space returns to the title for another game. It has the same sound. Ready and tested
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
- whole-game timing: typical update 80,000-87,000 T-states of 141,800, game logic 10,000; only
  drawing a screen again goes over; the busiest sky fits typically (see below)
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

All four sound features are built, in both versions: the AY chip in the browser, the effects
player, 11 sound effects (an alarm every 10 seconds, with the bar flashing red, while fuel or hull
is low), and title music (`docs/sound.md`). The tune is a placeholder: export
yours from the zx-editor Music Editor to `music/title.asm` and run `node tools/music.js`. X mutes
in the browser; `sound-test.html` plays the chip. Still to do by ear: listen on both, and tune
the effects.

## Recent changes to the game

- One white ore row in the panel: 2 digits for each type, counting down what is still needed.
- The targeting cross (red) and blast circle (yellow) show only while the laser is on. The
  mark is kept, and Space still fires at it.
- A collision throws debris and flashes the ship red.
- Each hit on the ship loses one of each ore aboard. Delivered ore is safe.
- The mothership menu has a SHIPS line, so the other lines moved up two rows (the Spectrum matches).
- Ships' figures, the plough and the tough asteroids (above).

## Done

| Section | Intents |
|---|---|
| `foundation/` | all |
| `display/` | all |
| `spectrum/` | build, test harness, screen, lines, erasing, timing, slow memory, optimisation |
| `sound/` | AY chip, effects player, effects, title music |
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
| `zones/` | buildings, choose-zone, big-icons |
| In the browser only | `progression/zone-opening` (screens), `foundation/cheat` |

## Next

0. ~~Ship remodel~~ Done, in the browser and on the Spectrum (`intent/ship/remodel.md`). Paging banks 0, 4 and 6
   (`bank-loader.md`, `bank-paging.md`) is written but not built: nothing planned needs it.
1. Play the Spectrum build through: title, a level, the mothership (buy, launch), game over.
   Much of this code is in slow memory.
2. ~~The ore countdown screen~~ Done, in the browser and on the Spectrum. Buildings, discounts and the
   zone map are done, in the browser and on the Spectrum.
3. ~~The ships' rockets and the munitions factory, and zone parameters~~ Done in the browser. What is left
   of the progression build order (`intent/progression/overview.md`):
   enemies (passwords and victory are done, in the browser and on the Spectrum; homing rockets are done, in the
   browser and on the Spectrum, with 208 bytes of bank 2 left). **Decided: code in banks first** (three intents,
   written 2026-12-20: `intent/spectrum/bank-loader.md` loads and builds a bank, **done 2026-12-21**; `bank-paging.md` (part 2, **done
   2026-12-21**: a stub per routine, 138 T-states) is the
   contract, then `bank-code.md` moved the enemy rockets in, **done 2026-12-21**, 643 bytes then free), then turrets (**done 2026-12-21**, browser and Spectrum, 266 bytes of bank 2 left), then
   contested zones.
4. The Spectrum port of what the browser has gained, planned in five parts
   (`intent/port/ship/types.md` is the plan): the fleet (`port/ship/fleet.md`, done), the plough and tough
   asteroids (`port/ship/plough.md`, done), ship rockets with the Fighter timing
   (`port/weapons/rocket-types.md`, done), zone parameters (`port/game-flow/zone-parameters.md`, done), then the
   ships page and readout (`port/ship/shop.md`, done). All five parts are done; zone opening's screens
   (`intent/port/game-flow/zone-opening.md`) are separate. Slow memory has 228 bytes left, the high block 4,722,
   fast memory 266.
5. ~~The C64~~ Dropped as a target (2026-12-21).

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
- **The target** costs about 13,000 T-states while aiming (was 29,600): the cross is a bitmap
  and the ring 8 dots.
- **Balance is a guess.** Ore pay, fuel and repair prices, tank size, damage and the ore
  lost to a hit need playing.
- **Colour clash.** Colour is by 8x8 cell, so things near the target or a crashing ship take
  its colour. Accepted so far.
- **Space.** 14,838 of 15,104 bytes used in bank 2, so **266 are free** (the enemy rockets and turrets run in bank 0), and the slow block
  at `0x6000` has 228 more (after the shop, the zone notice and the zone screens) for what does not run in play, and the high block (bank 7 above screen B) 4,722 (the ships' tables, the zones' and the victory pictures and the password code, 4,750, are in it) (`docs/memory.md`).
- **Port sizes run over.** Dots, the panel and others came out up to twice their estimates.
  Split a feature before starting if it looks past 400 lines.
- **Fuse tests need free memory and process slots.** A full run on 2026-12-20 passed 87 tests, then the Mac (8 GB, about 5.4 GB
  of it wired, 765 MB of swap in use, up two days, with Spotify open) ran out of processes: `spawnSync pasmo EAGAIN`, and then
  every later test failed in milliseconds (117 failures, none from the code). Restart and quit other apps before a full run. The
  last clean full run was 202 of 202 (before victory); since then `zonescreen`, `states`, `events`, `build`, `tape` and `budget`
  were run alone and pass. The full run after the restart passed 211 of 211 (1,046 s). The harness should check free memory before each launch and
  stop the run with a clear message instead of failing the rest (`intent/spectrum/test-speed.md`, part 2).
- **Fuse tests need the Mac awake and unlocked.** "Did not finish" failures on 2026-12-16 came
  from the Mac sleeping mid-run; the harness now runs `caffeinate` and does not count sleep.
  Keep the lid open. The message says how many looks saw the Fuse window: none means a window or
  display problem, and all of them means a stuck routine or a misread screen
  (`tools/fuse/harness.js`).
- **Budget.** At most 500 line pixels per update and 3 asteroids to a wave. Measured over whole
  games (`docs/spectrum.md`, Whole-game timing): a typical update takes 80,000-87,000 of 141,800
  T-states, game logic about 10,000 (45,000 at the worst). The busiest sky the rules allow
  takes 112,000 typically and 5% of its updates run late, nearly all with 5 or more pieces of
  ore. Sound has about 57,000 T-states in typical play and none in those updates.
- **To judge by play.** Asteroid speed and outlines, cursor speed, blast radius, rocket
  speed and range.

## Working agreement

- Plan in `intent/` first, and build a feature only when asked.
- Each feature has tests and documentation, in a few hundred changed lines.
- Commits are made by hand, by the project owner, not by Claude.
