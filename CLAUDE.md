# CLAUDE.md

## Project

Space Miner is a 2D top-down vector-graphics game for 8-bit computers. The player flies a
ship around a single wrapping screen, shoots asteroids and collects the ore they release.

- **Target:** ZX Spectrum 128 (Z80, assembled with pasmo). There is no other target.
- **Current phase:** JavaScript prototype (vanilla JS, HTML, canvas). No frameworks,
  libraries or build step.

The prototype exists to design the 8-bit game. **A feature that would run badly on the
target hardware is a wrong feature, even if it runs well in the browser.** Say so before
implementing it, and propose a cheaper alternative.

## Settled decisions

| Topic | Decision |
|---|---|
| View | 2D top-down, rotate and thrust |
| Core loop | Shoot asteroids, collect ore |
| Levels | Collect a random required amount of each of 4 ore types; no last level in a zone, so zones can be farmed |
| Mothership | "Return to mothership" key, usable at any time; partial returns keep level progress |
| Return | Countdown, with the ship frozen and still vulnerable |
| Mission bonus | Only for completing a level on the first go |
| Fuel | Limited; when empty a reserve allows everything except thrust |
| Damage | Hull bar, reduced by collisions and rocket blasts |
| Repair and fuel | Cost credits; a small amount of fuel is always free |
| Targeting | Free cursor; the laser works only while the engine is off; a placed mark is kept and can be fired at while flying |
| Game over | Losing the ship ends the game; a held password (latest launch, or a code accepted) offers CONTINUE on the game over screen, and the PASSWORD screen starts with it |
| Rocket flight | Automatic straight line to the mark; strikes the first thing in the way, including ore; may cross screen edges |
| Cargo | No limit |
| Credits | A fixed, tunable number per ore piece; spent on new ships |
| Keys | W thrust, A and D turn, Space fire, L laser, M mothership; W A S D move the laser cursor |
| Handling | Slight drag, no brake; turning speed depends on the ship (one angle step per update for the first) |
| Main weapon | Rockets; the targeting laser must mark the impact spot before firing |
| Rockets | Belong to the ship: range, blast radius and speed come from the ship type, and the munitions factory raises them. Unlimited, with no ammunition and no choice of type |
| Blast | Breaks every asteroid quarter within its radius and damages a ship inside it |
| Waves | A new wave of asteroids arrives when the screen is clear |
| Loose ore | Disappears after a configurable time |
| Difficulty | Each level: more ore, faster asteroids, bigger waves |
| Sound | Original title music; effects only in play; AY emulated in the browser |
| Ships | Four types (Scout, Hauler, Tank, Fighter), each with one job: the Hauler mines, the Tank ploughs asteroids with a front that asteroids cannot hurt (rockets still do), the Fighter fights turrets. Each goes on sale when a zone is completed, is bought once, and is kept until game over or the last password; no ship modules |
| Zones | Six, opening in order (ALPHA, BETA, GAMMA, ZETA, EPSILON, DELTA) as each is completed; each has a title screen with a picture and its objective, shown whenever it is entered |
| Turrets | In every zone, from level 3 (from level 1 in the last three), arriving 10 seconds into a level; more and tougher in the last three, and armoured there (only the Fighter's blast hurts them); destroyed ones stay gone until the next level. In the last three a level with turrets also needs them destroyed, BUILD is locked until one is finished there, and waves are at most 2 while any are left |
| Ship types | One record and outline per type, in slow memory on the Spectrum, copied into fast memory when the ship changes |
| Playfield | One screen, wraps at the edges, no scrolling |
| Colour | White playfield, except a red targeting mark, yellow blast ring, red flash on collision, blue lines on tough asteroids and the built buildings and the zone names on the zone map and each ore's column on the build screen; colour in the status panel |
| Update rate | Fixed 25 Hz (every second PAL frame) |
| Screen | 256x192, 1 bit per pixel |
| Layout | Playfield 256x160; status panel 256x32 below it |
| Erasing | Clear the bounding box of each object drawn, tracked per screen buffer |
| Text | Our own 8x8 font, aligned to character cells |
| Maths | Integer and 8.8 fixed-point only |

## Hard rules for game code (JavaScript and assembly)

- No floating point. No `Math.sin`, `Math.sqrt`, `Math.random` or similar at run time.
- No multiply or divide in per-frame code. Use shifts, adds and lookup tables.
- Every stored value is 8 or 16 bits and wraps as it would on the hardware.
- Angles are 0-31 (32 steps). Rotated shape vertices are precalculated tables.
- All objects live in fixed-size pools. No allocation during play (`new`, array literals,
  `push`, closures, spread).
- No recursion. No strings in game logic.
- Collision uses box or table-based distance checks, never a square root.
- Randomness comes from our own 16-bit generator, so a seed plus the same inputs gives the
  same game in JavaScript and on the target.
- Every loop has a known maximum iteration count.

The canvas is only a display for our framebuffer. Game code never calls `lineTo`, `arc`,
`fillText` or other canvas drawing functions: lines, pixels and text are drawn by our own
routines, with the same algorithms the assembly will use.

## Performance budget

Drawing, erasing and game logic are measured on the Spectrum port, over whole games
(`docs/spectrum.md`, "Whole-game timing"). Sound effects (the events, the effects
player and the register write) take about 4,000 T-states an update when nothing happens and 5,400 in a
busy moment (`docs/sound.md`). The title music runs only on the title screen.

- Spectrum 128: about 141,800 T-states per update (2 x 70,908), less memory contention.
- Measured, contention included: a whole update (logic, drawing and panel) takes about
  80,000-87,000 T-states in typical play and 100,000-111,000 at the busy end (95th percentile);
  game logic alone takes about 10,000, 45,000 at the worst in play and 85,000 in a large delivery. Only an update that draws a whole
  screen again goes over: opening one (200,000-290,000), or a building going up (about 410,000, a
  tenth of a second), in each case twice, once for each buffer.
- The busiest sky the rules allow (3 whole asteroids, 8 ore, the laser, rockets) takes about
  119,000 and goes over in 11% of its updates, nearly all with 5 or more pieces of ore. Sound
  fits in typical play (about 57,000 spare) and in that sky typically, but not in its worst
  updates (about 154,000 with 5 or more pieces of ore, laser and rockets).
- The busiest sky of a late zone (2 asteroids, 2 armoured turrets and their rockets, the Fighter) takes about 134,000 with 8 ore
  (43% of updates run late) and 120,000 with 3 (13%): the turrets alone fit, the ore tips it over (`docs/spectrum.md`).
- Limit: **500 line pixels drawn per update**, from timing the Z80 routines in Fuse
  (`docs/spectrum.md`).
- A wave is at most 3 asteroids.
- Starting pool sizes: 1 ship, 8 asteroids, 2 rockets, 8 ore fragments, 2 turrets, 2 enemy rockets.
- These pool maximums at full size would exceed the pixel limit. Ore and rockets should be
  dots or tiny shapes, and waves must be designed to stay inside the limit.

The prototype must show live counts of pixels drawn and active objects, and flag any update
that goes over the limit.

## Feature intents

Work is planned in `intent/`. `intent/intent.md` is the high-level intent and holds the
template; each section has its own folder, with one intent file per feature.

- Write the feature's intent file before writing its code.
- Every feature includes its tests and documentation in the same change.
- Keep each feature small enough for a person to review: a few hundred changed lines, and
  never more than 1,000, counting added and removed lines across code, tests and
  documentation. Generated table files do not count.
- If a feature is likely to exceed this, split it before starting. If it grows past the
  limit during the work, stop and propose a split.

## Architecture

The JavaScript and Z80 trees have the same modules with the same names and routine names.
Change the structure in one and you change it in the other.

Planned layout (partly built; see `README.md`):

```
index.html
intent/              intent.md, then one folder per section
tests/               node --test files
tools/               development scripts (tables, font, building icons, title tune, Spectrum tape, pacing, a no-cache server)
js/
  main.js            25 Hz loop
  game/              portable logic: no DOM, no canvas
    constants.js  structs.js  pool.js  tables.js  random.js  input.js
    ship.js  shiptype.js  shop.js  motion.js  asteroid.js  rocket.js  explosion.js  laser.js  ore.js  collision.js  damage.js  debris.js  stats.js  level.js  waves.js  mothership.js  buildings.js  map.js  menu.js  bcd.js  state.js  game.js
    effects.js  events.js  music.js  tune.js  tally.js  tough.js  zone.js  readout.js  password.js  enemyrocket.js  turret.js
  platform/          machine-specific: the only code that touches the browser
    screen.js  line.js  text.js  font.js  icons.js  input.js  clock.js  seed.js  pixels.js  render.js  panel.js  sound.js  tally.js  build.js  map.js  shop.js  cheat.js  password.js  zonescreen.js  victory.js  ay.js  ay-worklet.js
z80/
  main.asm
  memory.asm         which code goes in the slow and high blocks (below)
  banks.asm          the fixed entries of code in banks 0, 4 and 6: NAME_AT EQU 0xC000 ; bank 0
  banks/             bank0.asm, bank4.asm, bank6.asm: the code that lives in a bank, assembled on its own (so far bank0.asm)
  game/              same module names as js/game
  platform/          same module names as js/platform (plus draw.asm, which holds the
                     drawing JavaScript keeps in render.js and main.js)
```

`game/` must not import browser APIs or know how the screen is laid out.

### Classes and EQU structs

Each JavaScript class corresponds to one block of EQU offsets. Instances are views onto a
byte array, so field sizes, offsets and wrap-around match the target exactly.

```js
// js/game/structs.js
export const AST_FLAGS = 0;   // bit 0: active
export const AST_X     = 1;   // 8.8 fixed, low byte first
export const AST_Y     = 3;   // 8.8 fixed
export const AST_DX    = 5;   // signed 8.8
export const AST_DY    = 7;   // signed 8.8
export const AST_ANGLE = 9;   // 0-31
export const AST_SIZE  = 16;  // bytes per record
```

```z80
; z80/game/structs.asm
AST_FLAGS   EQU 0
AST_X       EQU 1
AST_Y       EQU 3
AST_DX      EQU 5
AST_DY      EQU 7
AST_ANGLE   EQU 9
AST_SIZE    EQU 16
```

- A class holds only its byte array and base offset. All state is in the bytes.
- One class method maps to one assembly routine that takes a record pointer.
- Order fields so hot loops can walk them in sequence with `HL`; `IX+d` is convenient but
  slow.

## Naming

- JavaScript: `PascalCase` classes, `camelCase` methods, `UPPER_SNAKE` constants.
- Z80: routines are `module_routine` (`asteroid_update` is `Asteroid.update`); constants use
  the same `UPPER_SNAKE` names as JavaScript.
- File names match across both trees.

## Testing and tables

- Tests use Node's built-in runner: `node --test`. No test libraries.
- Z80 tests run in Fuse with their own command, `npm run test:spectrum`.
- **Every new Fuse test follows the logging approach** (`intent/foundation/testing.md`): it runs Z80 only through the
  harness (`runZ80`, `runTape`, `compareRecords`, `compareScreens`), which times each assembly and Fuse launch into
  `build/fuse-timing.jsonl`; it takes `{ skip }` from `fuseMissing`; it batches its cases; and it has a name that says what
  it checks. After a full run, `npm run timing:spectrum` shows the slow and the retried tests. `tests/fuse-conformance.test.js`
  fails `node --test` for a test that breaks these rules.
- Lookup tables are generated by a script, which writes both JavaScript and Z80 files.
  Commit the output; never edit it by hand.

## Spectrum 128 notes

- Target the original 128K and grey +2, checked in Fuse. pasmo builds a `.tap`.
- Z80 routines are tested automatically in Fuse against the JavaScript results.
- The line and box-clearing routines are written and timed early; the rest of the game is
  ported after the JavaScript prototype.

- pasmo has no `STRUCT` directive, so structs are `EQU` offsets. Use `INCLUDE` for modules
  and `PROC` / `LOCAL` for local labels.
- Double buffer with the two screens (banks 5 and 7), switched through port `0x7FFD`.
- Banks 1, 3, 5 and 7 are contended. Keep hot code and tables in uncontended memory
  (bank 2, `0x8000-0xBFFF`), and keep code out of the paged area at `0xC000`.
- Data that no code reads in play (so far, the ships' tables) goes in the high block at `0xDB00` (bank 7, above
  screen B, always paged in), between `IN_HIGH_RAM` and `IN_FAST_RAM`. The tape loads it as a third block.
- Code and data that never run in play (start-up, title, mothership, new game and level) go in the
  slow block at `0x6000`, between `IN_SLOW_RAM` and `IN_FAST_RAM` (`z80/memory.asm`).
  Nothing may run on into or out of a section: end each way in with a `jp`. The Fuse routine tests
  keep everything in fast memory, so only `tests/slow-sections.test.js` and the tape test see it.
- Sound is the AY chip. Its cost counts against the update budget.

## Running the prototype

ES modules do not load from `file://`, so serve the folder:

```sh
python3 -m http.server 8000
```

## Open questions

- Hazards beyond asteroids and turrets.
- Kempston joystick mapping (keyboard comes first).
- Code in banks 0, 4 and 6 (uncontended, 16K each), called through stubs in bank 2 or the slow block, because bank 2 is nearly full (67 bytes free): how the `.tap` loads them (built: `bank-loader.md`) and how a call pages one in (built: `bank-paging.md`, 22-byte stubs from `BANK_ENTRY`, about 138 T-states) and what is in one (`bank-code.md`: the enemy rockets and turrets; `bank-menu-logic.md`: the buildings and mothership logic; all in bank 0). Rule: code in a bank never draws and never touches `0xC000` and above.
