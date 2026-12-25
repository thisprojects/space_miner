# Spectrum

## Tools

- [pasmo](https://pasmo.speccy.org/) assembles the code.
- [Fuse](https://fuse-emulator.sourceforge.net/) runs it.

## Build and run

```sh
node tools/build-spectrum.js
open -a Fuse build/space_miner.tap
```

The build writes `build/space_miner.tap`, with a `.bin` and a symbol file beside it. In Fuse,
choose the Spectrum 128K or +2 and load the tape (from the 128 menu, Tape Loader). You
should see the title. **Space** starts a game: the ship among two or three drifting
asteroids and a few stars, with the status panel below. **A** and **D** turn it and **W** thrusts, which uses fuel. **L** switches the targeting
laser, and **Space** fires a rocket at its mark. A rocket goes off at the first asteroid and
breaks what is within its blast, with a ring. Broken quarters drop ore that drifts and fades
for 10 seconds, which you collect by flying into it, and blasts destroy it. Flying into an
asteroid, or into your own blast, wears down the hull and costs one of each ore; a crash also
flashes the ship and throws debris. **M** brings the ship home: after a countdown of 5 seconds, with the controls locked and the
ship still vulnerable, the ore is delivered and paid for, a low tank is topped up, and Space
shows the mothership screen: W and S move the arrow, Space on BUY FUEL or REPAIR HULL buys a
tenth of a bar for a credit a step, and Space on LAUNCH starts the next level. (Space on the
SHIPS line opens the ships page: W and S choose a ship, and Space buys it, or flies one already owned, as in the browser.) Four crashes destroy the
ship; after a moment GAME OVER appears, and Space brings back the
title and Space again starts a new game. If the ship had launched from the mothership, the game over screen offers CONTINUE (the latest password, as the title's PASSWORD takes it) and TITLE.

The game has sound on the Spectrum 128's AY chip: a tune on the title screen, and effects in
play, including an alarm every 10 seconds while fuel or hull is low (`docs/sound.md`).

**If A does nothing**, Fuse is using it for its keyboard joystick, whose "down" key is A and
"fire" is Space by default. Set the keyboard joystick's output to None in Fuse's joystick
preferences, or start Fuse with `--joystick-keyboard-output=0` (with the `=`).

Fuse can also be started from the command line, where `--tape` loads and runs the tape
(`--machine plus2` for the +2):

```sh
/Applications/Fuse.app/Contents/MacOS/Fuse --machine 128 --no-sound --tape build/space_miner.tap
```

## Memory map

| Address | Contents |
|---|---|
| `0x4000-0x5AFF` | Screen (bank 5, contended) |
| `0x5B00-0x5FFF` | System variables and the BASIC loader, while loading |
| `0x6000-0x7FFF` | The slow block (contended): start-up, title and music, the mothership and building screens, the zone map, ore countdown, new games and levels. 8,012 of 8,192 bytes used |
| `0x8000-0xBAFF` | The fast block: records, code, erase lists, font and tables (bank 2, not contended): 15,037 of 15,104 bytes used |
| `0xBB00-0xBCFF` | Buffers that start empty, either side of the jump (`screen.asm`) |
| `0xBBBB-0xBBBD` | Jump to the frame interrupt |
| `0xBD00-0xBE00` | Interrupt vector table |
| up to `0xBFFF` | Stack, growing down |
| `0xC000-0xDAFF` | Paged area: the second screen (bank 7), no code |
| `0xDB00-0xFFFF` | The high block (bank 7, contended, always paged in): the ships' tables, the zones' pictures and the password code, 4,836 of 9,472 bytes used. Data read rarely; no code runs in play from it |

The build fails if the slow block would reach `0x8000`, the fast one `0xBB00`, or the high block `0x10000`. Code
can also live in the other 128K banks (0, 4 and 6): see "The tape" below. `docs/memory.md` explains this layout for a beginner, and how much
room is left.

## The tape

`tools/build-spectrum.js` assembles `z80/main.asm` once, cuts the image into the slow, fast and high blocks, assembles each bank, and
writes the `.tap` itself: pasmo's own loader takes only one block. The tape is a BASIC line,
`CLEAR 24575: LOAD ""CODE : LOAD ""CODE : POKE 23388,16: OUT 32765,16 : LOAD ""CODE : POKE 23388,23: OUT 32765,23 : LOAD ""CODE : RANDOMIZE USR <start>`,
then the slow, fast, bank 0 and high blocks. The last `OUT` pages bank 7 in at `0xC000`, where the high block loads; the `POKE` sets the 128K ROM's copy of the port
(`BANKM`), because the ROM writes that copy back to the port after its own routines run, and the paging would be undone
(this was found in Fuse: the block loaded into bank 0). `tests/spectrum/tape.fuse.js` loads it in Fuse and reads the screen: the title, and, with a few
instructions added to run after start-up, the end of the countdown, a launch and game over.

**Banks 0, 4 and 6** (`intent/spectrum/bank-loader.md`, part 1 of three). A bank has a file
`z80/banks/bankN.asm`, which starts `ORG 0xC000` and `INCLUDE "main-symbols.asm"`, and the build assembles it on its own
after the main program (every bank is at `0xC000`, so they cannot share one assembly). `main-symbols.asm` is written into the
build folder: the main program's names as `NAME EQU value` lines, without pasmo's numbered local labels, so a bank can call
bank 2's routines and read its records, and a name is never defined twice (the main program does not include a banked
module). Each bank with a file gets a block of its own on the tape, loaded at `0xC000` in the order 0, 4, 6 before the high
block, with `POKE 23388,16+b: OUT 32765,16+b: LOAD ""CODE` for each, so bank 7 is paged in last. The build refuses a bank over
16,384 bytes (pasmo only warns, and writes an empty file, which the build catches) and prints each bank's size.
The routines the main program calls are listed in `z80/banks.asm` as `NAME_AT EQU 0xC000 ; bank 0`: the fixed address of a
`jp name` at the start of the bank; the build checks that each is that jump and fails naming the entry if not.
`tests/spectrum-build.test.js` builds with a folder of test banks; `tape.fuse.js` loads three real ones and pages each in.
Bank 0 holds the game's banked code, listed below.

**Calling into a bank** (`z80/platform/bank.asm`, `intent/spectrum/bank-paging.md`, part 2): `BANK_ENTRY name, number, entry` makes a
22-byte stub in bank 2 that pages the bank in, calls the entry in it and puts bank 7 back, keeping every register and the flags,
for about 138 T-states over a call. Rules for code in a bank: it never draws, never reads or writes `0xC000` and above (screen B and
the high block are hidden while it runs), and never calls another bank; it may call bank 2's routines. A test checks that no file in a bank names a drawing or screen
routine or an address from `0xC000`. **In a bank now:** `enemyrocket.asm` and `turret.asm` in bank 0, through five stubs
in bank 2 (`enemyrocket_update_all` and four of the turret's); and `buildings.asm` and `mothership.asm` (`intent/spectrum/bank-menu-logic.md`),
through eleven stubs in the slow block (`platform/bank-entries-slow.asm`), which cost bank 2 nothing. A bank's code may call and
read the slow block as well as bank 2. A routine called many times an update stays out: a stub's 138 T-states add up
(`mothership_add_ore`, in `game/mothership-pay.asm`). 1,825 bytes of bank 0 in all; the build leaves a stubbed name out of `main-symbols.asm`, so the bank defines it under its own name.
The routine Fuse tests include the module directly in bank 2. The recorded games (`replay` and `budget`) load the real bank 0
("Turrets", below), so they and `tape.fuse.js` run banked code; the tape test
runs the rockets there for 40 updates and compares the records with JavaScript.

To put data that nothing in play reads in the high block, set it between `IN_HIGH_RAM` and `IN_FAST_RAM`; the Fuse test programs
put it in the slow block instead (`HIGH_IN_SLOW`), because their results use bank 7 above `0xDC00`.

To put a routine or data in the slow block, set it between `IN_SLOW_RAM` and `IN_FAST_RAM`
(`z80/memory.asm`). Only do this with what never runs in play. A routine that ran on into the
next one needs a `jp` before it can move, and so does one that the code before it runs into;
`tests/slow-sections.test.js` checks both. The Fuse test programs define both macros as nothing,
so their timings are of fast memory: do not time a moved routine with them.

## Testing Z80 code

```sh
npm run test:spectrum
```

This needs macOS, pasmo, Fuse and `swiftc`. Fuse windows open and close while it runs, and
may take focus. The terminal needs permission to record the screen. It is separate from
`node --test`, which stays fast and only tests the harness's own logic.

To write a test, add `tests/spectrum/<name>.fuse.js` and call `runZ80` from
`tools/fuse/harness.js`:

```js
const [bytes] = await runZ80(
  [{ code: 'call my_routine', result: [0x4000, 6144 - 4] }],
  { includes: ['platform/my_module.asm'] },
);
```

- `code` is Z80 assembly. It must fall through at the end, not `ret`.
- `result` is the address (or label) and length of the memory to read back.
- The screen bitmap is cleared before each case. `H_SCRATCH` is 256 bytes of free memory.
- Put all the cases for a file in one `runZ80` call: each launch of Fuse takes seconds.
- One case can return at most 6,140 bytes. Longer lists are split over several launches.

Four test files run at once (`package.json`); see "Timing the Fuse tests".

A test program may be as large as the game may be (up to `0xBB00`). Results, `H_SCRATCH`
and records are held in bank 7, above its screen, so do not page it out in a test.

The loader collects results, writes them to the screen as pixels with a checksum, and the
harness decodes a screenshot of the Fuse window. A run that reports "did not finish" may
have finished and been misread: if the window is not a whole multiple of 320x240, Fuse
smooths the picture, and the harness tries several ways of reading it until the checksum
agrees.

The Mac must stay awake and unlocked: a sleeping machine stops Fuse, and a display that is off
may not be read. So the harness runs `caffeinate` while tests run, and the 30 second timeout
does not count time asleep. A closed lid still sleeps. The "did not finish" message says how
many of its looks saw the Fuse window.

The test program normally keeps everything together in bank 2. The timing test is too big for
that, so it passes `slowBlock: true`, which puts `IN_SLOW_RAM` code at `0x6000` as in the game,
contention included.

### Comparing with JavaScript

Record layouts are in `z80/game/structs.asm`, with the same names as `js/game/structs.js`;
`node --test` fails if any differ. `compareRecords` in `tools/fuse/records.js` gives the same
records to a Z80 routine and to its JavaScript original, and compares the bytes left behind:

```js
await compareRecords([{
  name: 'turning left',
  records: { ship: ship.bytes, input: input.bytes },
  code: (at) => `
        ld ix, ${at.ship}
        ld iy, ${at.input}
        call ship_update`,
  js: (records) => new Ship(records.ship, 0).update(new Input(records.input, 0)),
}], { includes: ['game/structs.asm', 'game/ship.asm'] });
```

(A cut-down example: the real `ship.asm` needs more modules than these.)

- The records are loaded one after another from `0xF500`, up to 2,560 bytes (with `banks: true`, from `0x5B00`, up to 1,280:
  see "Turrets").
- To check a value returned in a register, store it into a record made for the purpose.
- Cases are spread over as many launches of Fuse as they need.

## Pools and random numbers

`z80/game/pool.asm` and `z80/game/random.asm` behave as their JavaScript modules.

| Routine | Takes | Gives |
|---|---|---|
| `pool_allocate` | `HL` first record, `B` count, `C` size | `HL` a zeroed, active record; carry set if full |
| `pool_free` | `HL` a record | |
| `pool_clear` | `HL`, `B`, `C` | |
| `pool_active_count` | `HL`, `B`, `C` | `A` records in use |
| `random_seed` | `HL` the 2 bytes of state, `DE` the seed | |
| `random_next16` | `HL` the state | `DE` the next number, 1-65535 |

Their speed has not been measured: neither is used many times in an update.

## Movement and decimal digits

`z80/game/motion.asm` and `z80/game/bcd.asm` behave as their JavaScript modules.

| Routine | Takes | Gives |
|---|---|---|
| `motion_move` | `HL` a moving record | the record moved and wrapped |
| `motion_shift_down` | `DE` signed value, `B` places (1-15) | `DE`, rounded towards zero |
| `bcd_next` | `HL` up to 4 digits | `HL` one higher |
| `bcd_add` | `HL`, `DE` two 3-byte numbers | the first becomes the sum, at most 999999 |
| `bcd_subtract` | `HL`, `DE`, the first not smaller | the first becomes the difference |

- `bcd_next` must not be given 9999: it wraps to 0, where JavaScript does not. The game
  always stops there first.
- `motion_move` is about 290 T-states with its call, counted from instruction timings and
  not measured. 17 moving objects would be about 5,000, under 4% of an update.

## Screen

`z80/platform/screen.asm` uses the two 128K screens, banks 5 and 7. Bank 7 stays paged in at
`0xC000`, so both can be written at any time. `screen_base` holds the high byte of the one
being drawn (`0x40` or `0xC0`).

| Routine | Does |
|---|---|
| `screen_init` | Clears both screens, builds the row table, starts the interrupt |
| `screen_swap` | Waits for the end of the update, then shows the drawing screen |
| `screen_plot` | Sets the point at `E`, `D` (x, y); ignores rows 160 and below |
| `screen_panel_colour` | Sets panel cell `C`, `B` (column, row) to attribute `A` |
| `screen_plot_dot` | As `screen_plot` for rows 0-159, and notes it for erasing |
| `screen_tint_cell` | Gives the cell at `E`, `D` the ink `A` until the next erase |

`screen_rows` holds the offset of each of the 160 playfield rows from the screen base (320
bytes), which hides the Spectrum's interleaved layout.

The frame interrupt (mode 2) only counts frames. An update is two frames. An update that
takes longer is shown at the following frame, straight after the interrupt, so it never
tears.

## Lines

`z80/platform/line.asm` draws the same pixels as `js/platform/line.js`.

| Routine | Does |
|---|---|
| `line_draw` | Draws from `E`, `D` (x, y with y 0-159) by `C`, `B` (dx, dy, -127 to 127) |
| `line_shape` | Joins `B` vertices of the table at `HL` around the centre `E`, `D` |

There is one loop for each of the eight directions. Each steps the screen address and pixel
bit directly, including the wrap between rows 159 and 0. `line_draw` writes the two error
terms into the loop before jumping to it, and `line_shape` writes the centre into itself,, so the code must be in RAM and is not re-entrant.

### Measured cost

Measured in Fuse on the 128K, drawing into screen 7, contention included. Each figure is
one line drawn 512 times and includes setting the line up.

| Line | Length in pixels | T-states per pixel |
|---|---|---|
| Horizontal | 100 | 86 |
| Vertical | 100 | 98 |
| Shallow, either way | 100 | 101 |
| Steep | 100 | 107-108 |
| Diagonal | 100 | 123 |
| Short shallow | 16 | 121 |
| Short steep | 16 | 121 |

Setting up a line costs more per pixel the shorter it is: see Whole scenes below.

## Drawing objects

`z80/platform/render.asm` draws the same pixels as `js/platform/render.js`, and notes one
box for each object.

| Routine | Takes | Draws |
|---|---|---|
| `render_ship` | `IX` a ship record | the outline at its angle |
| `render_asteroid` | `IX` an asteroid record | each quarter present, with cut edges |

| Routine | Takes | Draws |
|---|---|---|
| `render_target` | `IX` the laser record, `A` the blast size | with the laser on, a yellow ring of 8 dots (every second dot of ring `size + 2` of `BLAST_RINGS`) and a red cross |
| `render_explosion` | `IX` an explosion record | the ring for its age |
| `render_rocket` | `IX` a rocket record | a 2x2 block of dots |
| `render_ore` | `IX` an ore record | its type's bitmap, with one box |
| `render_sprite` | `HL` bitmap, `B` rows, `E, D` left and top | ORs rows of 2 bytes into the screen |

The red flash and debris after a collision are drawn too (see "Harm to the ship").

Measured in Fuse on the 128K, drawing into screen 7, contention included. Each figure is one
object drawn and noted, at one angle; erasing is extra.

| Object | T-states |
|---|---|
| Ship | 7,200 |
| Asteroid, whole | 15,500 |
| Asteroid, three quarters | 16,100 |
| Asteroid, one quarter | 8,900 |

### Cost of dots and bitmaps

A single dot costs about 600 T-states to draw and 70 to erase, most of it finding its place on
the screen. So the two shapes that are drawn over and over are ready-shifted bitmaps instead:
`ORE_SPRITE` (each type at each of 8 shifts, 320 bytes) and `CROSS_SPRITE` (112 bytes), generated
by `tools/tables.js` from the same dots the prototype plots. The address is found once, rows of 2
bytes are ORed in, and one box erases them. A shape that crosses an edge is drawn dot by dot.

Measured in Fuse, drawn and erased:

| | T-states | Before |
|---|---|---|
| One ore piece | 2,500 | 5,300 |
| The target's red cross | 5,300 | 13,000 |
| The target's yellow ring (8 dots, was 16) | 7,800 | 16,600 |
| The whole target | 13,000 | 29,600 |
| An explosion ring (16 dots) | 10,800 | 10,800 |

The cross is coloured at the four ends of its arms, which are in every cell it touches.
`screen_plot_yellow` plots a ring dot and works its cell out from the same address.

## Text

`z80/platform/text.asm` draws the same cells as `js/platform/text.js`, with the font in
`z80/platform/font.asm`. A cell is 8 bytes copied; nothing is erased first.

| Routine | Takes | Draws |
|---|---|---|
| `text_char` | `A` code, `C` column, `B` row | one character; off the screen, nothing |
| `text_draw` | `HL` a string ending in 0, `C`, `B` | the string |
| `text_number` | `HL` BCD digits, low first, `A` places (1-6), `C`, `B` | with leading zeros |

Its speed has not been measured: text is drawn only when something changes.

## Status panel

`z80/platform/panel.asm` shows the same panel as `js/platform/panel.js`. It uses
`level_still_needed` from `z80/game/level.asm` for the ore row.

| Routine | Takes | Does |
|---|---|---|
| `panel_reset` | | colours and labels into both screens; call once |
| `panel_update` | `HL` stats, `DE` cargo, `C` bars to show red | redraws changed fields; `A` how many |
| `level_still_needed` | `HL` stats, `DE` cargo, `A` ore type | `HL` digits still to collect |

An update in which nothing changes is about 7,500 T-states, 5% of an update, measured in
Fuse. Most of it is likely the four ore counts, which are worked out again each time.

The low fuel and hull warning turns a bar and its label red (`panel_lamps`). It is one check
apart from the fields. `C` comes from `HEARD_FLASH`, which the sound events set.

## Keyboard

`z80/platform/input.asm` fills the same two input bytes as `js/platform/input.js`, with the
action bits in `z80/game/input.asm`.

| Routine | Takes | Does |
|---|---|---|
| `input_init` | | forgets what was down; call once |
| `input_read` | `HL` an input record | reads the keys into it; once per update |
| `input_apply` | `HL` an input record | the same from `input_rows`, for tests |

| Key | Half row (port `0xFE`, high byte) | Bit |
|---|---|---|
| A, S, D | `0xFD` | 0, 1, 2 |
| W, R | `0xFB` | 1, 3 |
| L | `0xBF` | 1 |
| Space, M | `0x7F` | 0, 2 |

The keys are looked at once per update, so a tap shorter than 40 ms can be missed. The
browser catches those.

## Ship

`z80/game/ship.asm` behaves as `js/game/ship.js`.

| Routine | Takes | Does |
|---|---|---|
| `ship_reset` | `IX` a ship record | at rest in the middle, full tank and hull |
| `ship_update` | `IX` ship, `HL` input, `A` not 0 with the laser on | one update |
| `ship_damage` | `IX` ship, `A` amount | takes hull; at none the ship is destroyed |
| `ship_relaunch` | `IX` ship | back to the middle, same fuel and hull |
| `ship_fuel_bar` | `IX` ship | `A` the tank as a panel bar, 0-80 |

`ship_update` takes its turning (quarter steps, a step for each 4, kept in `SHIP_TURN`), its fuel burn (halves,
the odd one kept in `SHIP_BURN`), its thrust (a table of 32 signed bytes, so no shifting) and the ore reach
of `collectOre` from the `fleet` record, the ship flown.

### The fleet

`z80/game/shiptype.asm` behaves as `js/game/shiptype.js` (the class `Fleet`). These routines are in the slow block and
the tables in the high block; the rocket figures (`fleet_speed` and the rest, below) are in fast memory.

| Routine | Takes | Does |
|---|---|---|
| `fleet_reset` | | a new game: the Scout alone, owned and flown |
| `fleet_load` | `A` a type, 0-3 | makes it the ship flown: its 43 bytes of figures and hit vertices to `FLEET_TURN`, its 576 bytes of outline to `SHIP_SHAPE` |
| `fleet_own` | `A` a type | adds it to those owned |
| `fleet_owns` | `A` a type | `A` not 0 if owned |
| `fleet_fly` | `A` a type | flies it if owned, the carry set; else nothing changes and the carry is clear |

The four ships' figures and outlines (`SHIP_TYPE_TABLE`, `SHIP_OUTLINES`, 1,420 bytes) are in
`game/ship-tables.asm`, which `main.asm` puts in the high block. A test that only starts a game uses
`tests/spectrum/scout-tables.asm` (the Scout's alone), and one that needs a `fleet` without the records
uses `tests/spectrum/scout.asm`; both are generated. `FLEET_BONUS_*` and `FLEET_PLOUGHED` are in the record
and `tests/spectrum/game-records.js` compares the whole record (49 bytes).

`stats_reset` (`HL` stats) sets the values of a new game, and `game_show_ship` (`IX` ship, `HL` stats) copies fuel and
hull for the panel.

The loop in `z80/main.asm` reads the keys, updates, erases, draws and swaps. A test runs it
for 100 updates, panel included, and finds they take 200 frames: 25 updates a second.

## Asteroids

`z80/game/asteroid.asm` spawns, moves, turns, breaks and splits asteroids as
`js/game/asteroid.js`.

| Routine | Takes | Does |
|---|---|---|
| `asteroid_spawn` | `HL` pool, `DE` random state, `B` x, `C` y | a whole asteroid; carry set if the pool is full, else `IX` the record |
| `asteroid_update` | `IX` an asteroid | drift, and turn when it is time |
| `asteroid_update_all` | `HL` the pool | `asteroid_update` for each in use |
| `asteroid_damage` | `IX` asteroid, `HL` pool, `A` mask hit | breaks off those quarters; returns `A` the ones that were there |
| `asteroid_separate` | `IX` asteroid, `HL` pool | two quarters touching only at the centre become two asteroids |
| `asteroid_push` | `IX` asteroid, `A` position 0-3 | nudges the velocity towards that quarter |

An asteroid with no quarters left is freed. A split needs a free record; with none, the two
parts stay together. `IX` is kept. The test tries every mask against every hit, in an empty
pool, a full one and one with a single gap.

The same seed gives the same asteroids as JavaScript. A full pool uses no random numbers.

`z80/main.asm` starts a game from a fixed seed (1234) behind the title. A test runs the whole loop
with the ship, the panel and three whole asteroids for 100 updates and finds they take 200
frames: still 25 updates a second.

## The laser

`z80/game/laser.asm` behaves as `js/game/laser.js`.

| Routine | Takes | Does |
|---|---|---|
| `laser_update` | `IX` laser, `HL` input, `DE` ship | the laser key switches it; while on, W A S D move the cursor, wrapping at every edge |
| `laser_toggle` | `IX` laser, `HL` ship | switches it; the first time the cursor appears ahead of the ship, after that it stays where it was |

`main.asm` runs it before the ship and passes whether it is on to `ship_update`, so the ship
only drifts while you aim. `render_target` draws the red cross and yellow ring while it is on.
A test runs 100 updates of the whole loop with the laser on and finds they still take 200
frames. To try it in Fuse, press **L**, then **W A S D** to move the cursor; **L** again hides
it and the mark is kept.

## Rockets

`z80/game/rocket.asm` behaves as `js/game/rocket.js`, up to the moment a rocket goes off. A
rocket that strikes something is marked (`FLAG_EXPLODED`); the blast (see "The blast and its
ring") then breaks what is in its radius, and the next update frees the rocket.

| Routine | Takes | Does |
|---|---|---|
| `rocket_aim` | `IX` rocket, `B, C` ship x, y, `D, E` mark x, y, `A` range in pixels | the path to the mark, the shorter way round; the fuel is the range in half pixels |
| `rocket_step` | `IX` rocket | one pixel along it; carry set if it moved, clear if out of range |
| `rocket_update` | `IX` rocket | up to 4 pixels, each checked; goes off at the first thing in the way |
| `rocket_update_all` | `HL` rockets, `DE` asteroids, `BC` ore, `A` speed | updates or frees each rocket in use; each moves up to `A` pixels |
| `rocket_launch` | `HL` rockets, `IX` ship, `DE` laser, `A` range | fires at the mark; carry set if it could not, else `IX` the rocket |

Each pixel is checked, so nothing is jumped over, but checking every pixel against every
asteroid and ore piece was the dearest thing so far (94,000 T-states for four rockets among
full pools). `rocket_gather` now lists, once per update, only the records within
the speed plus `STRIKE_ASTEROID` (15: what an asteroid adds; 19 for the Scout, 22 at the top speed 7); only those are checked
pixel by pixel. The answers are exactly the same as JavaScript's.

Cost of four rockets in flight, none about to hit anything, from the frame counter (measured
before the pool was cut to `MAX_ROCKETS` = 2, so the test now times two):

| Pools | T-states |
|---|---|
| 3 asteroids, 3 ore | about 15,500 |
| 8 asteroids, 8 ore | about 17,700 |

Roughly 4,000 for each rocket. The whole loop (ship, 3 whole asteroids, the laser's ring and
cross, the panel) with two rockets in flight still takes 2 frames an update; with four it
took three. So the pool is **2 rockets**, in JavaScript too. The drawing uses most of an
update: see "Budget" in `progress.md`.

## The blast and its ring

| Routine | Takes | Does |
|---|---|---|
| `rocket_blast_all` | `HL` rockets, `DE` asteroids, `A` blast size | for each rocket that has just gone off, breaks every quarter within its blast (`collision_quarters_within`, then `asteroid_damage`) |
| `explosion_start` | `HL` explosions, `DE` rockets | a ring for each rocket that has just gone off; none if the pool is full, though the blast still happens |
| `explosion_update_all` | `HL` explosions, `A` rings | ages every ring; freed after `A` (`fleet_rings`: the blast size and 3) |
| `explosion_at` | `HL` explosions, `B, C` x, y | one ring |

Asteroids are visited in order, so a piece that a split makes further along the pool is
blasted too, as in JavaScript. The ore a blast destroys or releases is described under Ore below.

**Cost of the rings.** A ring takes about 10,800 T-states to draw. With the laser on, two
rockets in flight and two rings showing took 3 frames an update, so while any ring is showing
the target is drawn as its red cross alone (`render_target_cross`, and `drawTarget(screen,
laser, false)` in JavaScript): the ring takes its place. The same loop then takes about 201
frames for 100 updates: right at the limit, with perhaps one late update in a hundred.

## Ore

`z80/game/ore.asm` behaves as the ore routines of `js/game/ore.js`, collecting included.

| Routine | Takes | Does |
|---|---|---|
| `ore_spawn` | `HL` pool, `DE` random state, `B, C` x, y | one piece of a random type, drifting slowly; carry set, and no random numbers used, if the pool is full; else `IX` the record |
| `ore_release` | `IX` asteroid, `A` mask, `HL` pool, `DE` random state | a piece from the middle of each broken quarter |
| `ore_update_all` | `HL` pool | drifts each piece and frees those out of time (`ORE_LIFETIME` updates) |
| `ore_blast` | `HL` pool, `B, C` x, y, `A` size | destroys every piece within a blast |
| `ore_collect` | `HL` pool, `IX` ship, `DE` cargo | picks up every piece within `ORE_COLLECT_RADIUS` (7) of the ship's centre |
| `cargo_add` | `HL` cargo, `A` type | one more, in decimal digits, stopping at 9999 |
| `cargo_clear` | `HL` cargo | empties the hold |

The cargo record holds a 4-digit count for each of the 4 types, two bytes each, low digits
first. The panel's ore row shows what is still needed, so it counts down as you collect.

`rocket_blast_all` now takes the ore pool in `BC` and the random state in `IX`: for each rocket
that went off it destroys loose ore first (so no blast destroys what another has just
released), then breaks quarters and releases ore from them. Rockets already struck ore.
The shared parts are `collision_quarter_centre` and `motion_sine_down`.

## Harm to the ship

`z80/game/damage.asm` and `z80/game/debris.asm` behave as `js/game/damage.js` and
`js/game/debris.js`.

| Routine | Takes | Does |
|---|---|---|
| `damage_collide_ship` | `IX` ship, `HL` asteroids, `DE` cargo, `BC` ore, `IY` random | if the ship is alive and not in its safe time, the first quarter it touches (the centre, or one of the ship's four hit vertices, `FLEET_HULL`: the nose and wing tips, or the Tank's shoulders and rear corners) is broken off with no ore, the hull takes `COLLISION_DAMAGE`, one of each ore is lost and the safe time starts; carry set if it crashed. A plough ship's front corners alone break a quarter for nothing (also in the safe time), drop ore on every other one, the first included, and set `FLEET_PLOUGHED` for the sound; a tough asteroid is broken only that way |
| `damage_blast_ship` | `IX` ship, `HL` rockets, `DE` cargo, `A` blast size | the hull takes `BLAST_DAMAGE` and one of each ore is lost, once for each rocket that has just gone off in reach |
| `damage_harm` | `IX` ship, `HL` cargo, `A` amount | one hit |
| `cargo_lose_one` | `HL` cargo | one off each count above zero, in decimal (`bcd_previous`) |
| `debris_start`, `debris_update` | `HL` debris, `B, C` x, y | the pieces thrown off, aged for `DEBRIS_UPDATES` |

`render_ship` now also flashes the ship red (`render_flash`): 4 updates on, 4 off, for as
long as its safe time lasts, by colouring every 8x8 cell it may be in. `render_debris` draws a
streak of 8 dots from the `DEBRIS` table: this frame and the one before. A collision shows
both; a blast shows neither, as in JavaScript. The loop checks a crash as `main.asm` does:
`damage_collide_ship`, then `debris_start` if it returned carry.

A destroyed ship explodes and disappears, and the game ends after `GAME_OVER_DELAY` updates
(see Game flow).

**Cost.** The crash itself is cheap. The worst moment is the flash and the debris on top of a
laser that is on, two rockets in flight and two rings: that takes 3 frames an update for the
few updates they overlap. With the laser off, or without the rockets and rings, it still keeps
to 25 a second (about 201 frames for 100 updates).

## Game flow

`z80/game/state.asm` and `z80/game/game.asm` behave as `js/game/state.js` and `js/game/game.js`.

| Routine | Takes | Does |
|---|---|---|
| `state_change` | `HL` state, `A` new state | changes only as `ALLOWED` in `state.js` says (a mask for each state); carry set if it did; the timer restarts |
| `state_wait` | `HL` state, `A` length | counts one update; carry set once that many have passed (8 bits, so it wraps) |
| `game_start` | | ship, stats and cargo as a new game, and an empty sky with a wave |
| `game_clear_space` | | empties every pool and the laser, then sends a wave |
| `game_update` | `BC` seed | one update of whichever screen it is: the title waits for Space, game over (`game_over`) offers CONTINUE and TITLE when a password is held (else waits for Space), playing calls `game_play`, and a destroyed ship runs `game_wreck` |
| `game_play` | `A` = 1 if locked | one update of flying and mining, in the order of `Game.play`; locked, the keys do nothing but the ship drifts and can be hurt |
| `game_start_return` | | M: the countdown from `RETURN_SECONDS`, and the state `RETURNING` |
| `game_count_down` | | one update of it; every `UPDATE_HZ` updates is a second, and at zero `game_dock` |
| `game_dock` | | delivers the cargo, tops up the tank, shows the mothership screen; `visit` keeps whether the bonus was paid and what the delivery earned |
| `game_launch` | | on to the next level if this one is done, the ship at rest in a fresh sky, and `PLAYING` |

The title starts a game with `BC` as the seed: `main.asm` passes the frame count and the
refresh register at that moment, so it differs each time. This is the one thing the browser
does differently (it seeds from the page). A wreck is shown for `GAME_OVER_DELAY` updates, then
the game is over. 

`game.asm` names the records `main.asm` defines (`ship`, `stats`, `state` and so on) instead of
taking them as parameters, so a test that includes it includes
`tests/spectrum/game-records.asm` for the addresses, and `states.fuse.js` checks that file
against the layout it loads the records in.

`draw_screen` in `main.asm` draws what the state needs: a screen of words (`render_title`,
`render_game_over`) once for each of the two buffers, after `screen_clear_playfield` has
cleared the playfield, and the playfield with its objects while playing. Ore is drawn too: it
was missing from the tape until now. Up to 4 pieces still keep 25 updates a second; 8 at once
with the laser on do not (3 frames an update).

## The mothership

`z80/game/mothership.asm` behaves as `js/game/mothership.js`. Buying fuel and repairs
(`buyFuel`, `buyRepair`) come with the menu. It runs in bank 0, except `mothership_add_ore`
(`game/mothership-pay.asm`, slow block).

| Routine | Takes | Does |
|---|---|---|
| `mothership_deliver_cargo` | `HL` stats, `DE` cargo | one piece at a time: delivered up by one and `CREDITS_PER_ORE` paid, for every piece carried, needed or not; empties the cargo; the bonus if it was the first trip and the level is now done; returns carry set if it was paid |
| `mothership_free_fuel` | `IX` ship | a tank below `FREE_FUEL` is topped up to it |

There is no multiply, so a delivery takes as long as the number of pieces. Measured in Fuse:
**999 pieces take about 0.2 seconds** (10 frames, a few updates that the screen holds) and
**9999 pieces of one type about 2 seconds**. At most 9999 of each type can be carried, so the
worst delivery is about 8 seconds with a frozen screen. It does not hang, and nobody carries
that many.


## The mothership menu

`z80/game/menu.asm` behaves as `js/game/menu.js`, and `mothership_buy_fuel`,
`mothership_buy_repair` and `mothership_pay` as `buyFuel`, `buyRepair` and `pay`.

| Routine | Takes | Does |
|---|---|---|
| `menu_update` | `HL` state, `DE` input, `BC` stats, `IX` ship, `IY` buildings | W and S move the arrow (`STATE_CURSOR`) and stop at the ends; Space buys fuel or repairs, at the buildings' price, or picks launch; returns carry set to launch. BUILD is the caller's |
| `mothership_buy_fuel`, `mothership_buy_repair` | `IX` ship, `HL` stats, `A` steps charged for | up to `BUY_STEPS` steps of the bar or points of hull, the first `A` for their price, stopping when full or when the money runs out |
| `mothership_pay` | `HL` stats, `DE` price | takes a price in decimal digits off the credits if they cover it (carry set); otherwise nothing changes |
| `render_mothership` | `HL` visit, `A` level complete, `D` and `E` the prices | the words of the screen: what was paid, LEVEL COMPLETE or MORE ORE NEEDED, BONUS PAID, the four lines, the price of fuel and repair, and the keys |
| `render_menu_cursor` | `A` cursor | the arrow beside the chosen line, drawn every update |

The words are drawn once for each of the two buffers when the screen opens; only the arrow
is redrawn. Payment is tried on a copy of the credits, so a price that is too high leaves
them as they were.

## Buildings

`z80/game/buildings.asm` behaves as `js/game/buildings.js`, and `z80/platform/build.asm` draws as
`js/platform/build.js`. All of it, the words, graphics and the generated
`z80/game/build-tables.asm` (through `buildings-data.asm`), is in the slow block, except `buildings.asm`, the logic, which
runs in bank 0. `IY` points at the building record.

| Routine | Takes | Does |
|---|---|---|
| `buildings_reset` | `IY` | nothing built and no stock |
| `buildings_add_stock` | `DE` cargo | each count joins the stock, in decimal digits, stopping at 9999 |
| `buildings_paid_points` | `A` building | returns how many of the 8 points a press buys are charged for |
| `buildings_build` | `A` building | builds its next level in this zone if the stock covers it (carry set) |
| `buildings_update` | `HL` state, `DE` input | one update of the screen; carry set on BACK |
| `map_building` | `E` building, `A` level, `C`, `B` cell | its outline, or filled in and coloured (`platform/map.asm`) |
| `mothership_screen` | | the mothership's words with the prices, by `render_mothership` |
| `build_enter`, `build_values` | | the building screen: what stays put, and what building changes |
| `build_notice` | `A` zone + 1 | what completing a zone opens, in place of the table: ZONE COMPLETE, the zone, and `<NEXT> IS NOW OPEN` or EVERY ZONE IS COMPLETE, centred, in zone colours; `build_values` draws nothing while it shows |
| `build_key` | | what the screen should show: the state, and the levels on the building screen, so that building draws it again |

## The ships page

The second page of the building screen (`BUILD_PAGE` 1), from `z80/game/shop.asm` (`js/game/shop.js`),
`z80/game/readout.asm` (`js/game/readout.js`) and `z80/platform/shop.asm` (`js/platform/shop.js`). All of it
is in the slow block, with `SHIP_PRICES` (54 bytes, in `build-tables.asm`); it adds 1,014 bytes there and
nothing to the fast block. `IY` points at the building record; the ships' own tables are in the high block.

| Routine | Takes | Does |
|---|---|---|
| `shop_update` | `HL` state, `DE` input, `IY` buildings | W and S move the arrow over the four ships and BACK; Space buys an affordable ship on sale (`BUILD_BUILT` 1, for the sound), flies one owned, or returns carry set on BACK |
| `shop_status` | `A` ship | `SHIP_FLYING`, `SHIP_OWNED`, `SHIP_ON_SALE` or `SHIP_LATER` |
| `shop_price` | `A` ship (1 to 3) | `HL` the price, 3 bytes of decimal digits, from the shipyard's paid points |
| `readout_total`, `readout_base` | `A` ship, `C` figure | the figure (speed, range or blast size) with the factory's notches capped, and the ship's own |
| `readout_next` | `A` figure | what the next munitions level adds, or 0 |
| `shop_enter`, `shop_values` | | the page: names and outlines once; credits, arrow, status words and the readout each update |
| `build_next` | | the munitions factory's NEXT line on the buildings page |

Numbers in the readout have no leading zeros and are drawn with no division (`shop_decimal` subtracts 100 and
10). `build_enter`, `build_values` and the menu's SHIPS line go to this page when `BUILD_PAGE` is 1.
`tests/spectrum/shop.fuse.js` compares the update, the prices, the page as a picture, the readout of every
ship at every munitions level (76 pictures) and the NEXT line at every level; the replay `shopping` buys and flies.

## A zone's screen

`z80/platform/zonescreen.asm` draws as `js/platform/zonescreen.js`: when a zone is picked on the map `BUILD_PAGE` is 2
(`PAGE_ZONE`) and `map_enter` calls `zonescreen_draw` in place of the map; Space (in `game_map`) clears the page and goes on, to the
level or back to the mothership. The pictures, `ZONE_PICTURES` (161 bytes a zone: a count and 40 lines), are in the high block
(`game/picture-tables.asm`); the words are in the slow block. `build_key` has a bit for the page, so both buffers draw it. The test is
`zonescreen.fuse.js` (a picture of each zone, colours included), and the tape test shows one from the slow and high blocks.

| Routine | Takes | Does |
|---|---|---|
| `zonescreen_draw` | `IY` buildings | the name of `BUILD_ZONE` in its colour, its picture, OBJECTIVE or COMPLETE, NEW HERE and its two lines |
| `zonescreen_lines` | `HL` strings, `B` row, `D` count | draws the strings from column 2, a row apart |

## The zone map

`z80/game/map.asm` behaves as `js/game/map.js`, and `z80/platform/map.asm` draws as
`js/platform/map.js`, both from the slow block.

| Routine | Takes | Does |
|---|---|---|
| `map_update` | `DE` input, `IY` buildings | W, A, S and D move the cursor along the lines; carry set when Space picks its zone |
| `map_enter` | | the whole map, into a clear playfield: zones, buildings, lines and frame; a zone not open yet is dark blue, name and icon cells |
| `map_draw_lines` | `HL` table, `A` count | lines given as x, y, dx, dy, by `line_draw` |

The map is drawn again when the frame moves: `build_key` includes the cursor. Each buffer is
redrawn once, as when a screen opens.

## Levels and waves

`z80/game/level.asm` and `z80/game/waves.asm` behave as `js/game/level.js` and
`js/game/waves.js`. Only adds, shifts and tables.

| Routine | Takes | Does |
|---|---|---|
| `level_start` | `HL` stats, `DE` random | each type asks for `ORE_REQUIRED_MIN` + difficulty + a random 0-3, in decimal; delivered counts and trips cleared |
| `level_next` | `HL` stats, `DE` random | level up (decimal, stops at 99), difficulty up (stops at `DIFFICULTY_MAX`), then `level_start` |
| `level_deliver` | `HL` stats, `A` type | one more delivered, stopping at 9999 |
| `level_complete` | `HL` stats | carry set if every type has been delivered as much as it asks for |
| `level_wave_size`, `level_speed_steps` | `HL` stats | `A` = asteroids in a wave (2, then one more every second level, at most 3); quarters added to new asteroid speed (one every fourth level, at most 3) |
| `waves_spawn` | `HL` asteroids, `DE` random, `BC` stats, `IX` ship | a wave: each asteroid enters at a random point on the left or top edge, half way round that edge if within `WAVE_SAFE_DISTANCE` of the ship, then sped up |
| `waves_update` | `HL` state, `DE` asteroids, `BC` stats, `IX` ship, `IY` random | counts updates with no asteroid; at `WAVE_DELAY` sends a wave |

`game_start` starts level 1 and its first wave, and `game_play` calls `waves_update` after the blasts, as `Game.play`
does. Delivering ore and moving up a level happen at the mothership.

## Whole-game replay

`tests/spectrum/replay.fuse.js` plays whole games through both versions and compares them, not
just the parts. The same recorded keys go to the JavaScript `Game` and to the Z80
`game_update`, from the same records and the same seed, and **after every update a checksum of
all the records** (`state`, `ship`, `laser`, `stats`, `cargo`, `debris`, the pools,
`random`, `input` and `visit`) must agree. Only the game runs: drawing is not part of it.

- **Keys.** `player(seed, updates)` is a reproducible player: it flies, turns the laser on,
  moves the mark, turns it off and fires, or waits. Scenarios join its runs with the keys for
  the mothership and its menu. `pressed` is worked out from the keys held, as the keyboard
  does it. Each scenario is at most `MOST` (1,500) updates, as 2 bytes of checksum each must
  fit one screen of results.
- **The Z80 side** is a test-only loop, written into the test, that reads one byte of keys
  from memory for each update, calls `game_update` with the seed for a new game in `BC`, adds
  up the records and stores the sum. The title is given the same seed in JavaScript.
- **The games:** 13 recordings, about 9,400 updates, listed in `scenarios` in `tests/spectrum/recordings.js`. The first
  three go through every state: one from the title (flying, shooting, the mothership with nothing aboard);
  one that starts with ore all round the ship and an empty sky (ore picked up, a wave coming
  in, delivery, spending); one that starts rich (the first delivery finishes the level and the
  bonus is paid, the next level is harder, the ship is wrecked, the title, a new game). The rest
  cover the other ships, the plough, tough asteroids, rockets, the zones' pay and buying ships.
- **Each recording is checked for where it went** (rockets, rings, ore, states, waves, what
  was paid), so a change to the game that makes a recording stop reaching them fails the
  test instead of weakening it. If a scenario's keys no longer do that, search for seeds in
  `player(seed, ...)` that do.
- **On a difference** the test names the update where the games part, and how many bytes of
  records there are. To see which record, replay up to that update (`playJs` plays the
  JavaScript half alone: set `REPLAY_JS_ONLY=1` to run the module without Fuse).

A deliberate change to a constant (such as `FUEL_THRUST_USE`) fails the first game at update
48. Rare events, such as being hurt by your own blast, are covered by the unit tests rather
than by these recordings.

## Hit tests

`z80/game/collision.asm` answers as `js/game/collision.js`, from box checks and tables. Across
wraps at 256 and down at 160, so objects near an edge touch those on the other side. Tested
over a 41 x 41 square of points around asteroids in the middle and at corners, for radii
including the exact edge, at 8 angle and mask combinations.

| Routine | Takes | Returns |
|---|---|---|
| `collision_down` | `B` from, `C` to | `A` signed distance down, the shorter way round |
| `collision_near` | `B, C` x, y; `D, E` x2, y2; `H` radius | carry set if within the radius across and down |
| `collision_in_blast` | `B, C` blast x, y; `D, E` point; `A` size | carry set if inside the blast (`BLAST_RADII`, `BLAST_WIDTH_AT`, `BLAST_WIDTHS`) |
| `collision_quarter_at` | `IX` asteroid, `B, C` point | `A` position 0-3, or 255 for a miss |
| `collision_quarters_within` | `IX` asteroid, `B, C` blast, `A` size | `A` mask of quarters whose middle is in it |

Cost, from the frame counter (contention included, about 70 T-states of loop in each):

| Call | T-states |
|---|---|
| `near`, miss / hit | 173 / 277 |
| `quarter_at`, miss by the box / hit | 242 / 519 |
| `quarters_within`, nothing / all four | 2,300 / 2,960 |

A ship against 8 asteroids by `near` is about 2,200 T-states. A blast over 8 asteroids is
about 24,000, once, when a rocket lands.

## Erasing

In `z80/platform/screen.asm`, as `js/platform/screen.js`: each screen has a list of 48
boxes.

| Routine | Does |
|---|---|
| `screen_add_box` | Notes an object within `A` (0-79) pixels of `E`, `D` (x, y with y 0-159) |
| `screen_erase` | Clears the boxes noted for the drawing screen; all the playfield if there were over 48 |

Rows are cleared by jumping into a run of 32 unrolled byte clears, so the address of the
jump is written at run time. A box that crosses the right edge is cleared in two parts.

### Measured cost

Measured in Fuse on the 128K, contention included: noting one box and clearing it.

| Box | Pixels across | T-states |
|---|---|---|
| Radius 0 (a dot) | 1 | 1,100 |
| Radius 2 (ore) | 5 | 1,400 |
| Radius 8 (ship) | 17 | 2,600 |
| Radius 16 (asteroid) | 33 | 5,100 |
| Radius 40 | 81 | 17,200 |
| Whole playfield | 256 x 160 | 74,200 |

Small boxes are mostly setup, so many dots are expensive: 16 of them cost about 18,000.

## Whole-game timing

Figures from the full run of 2026-12-25.

`tests/spectrum/budget.fuse.js` times every update of the recorded games (see Whole-game
replay), with the real code: `game_update`, `draw_screen` and `panel_update`, as the main loop
calls them, on the 128K in Fuse with contention. Each game is also timed with the drawing and
panel left out, which gives game logic alone.

**How an update is timed.** An update starts just after a frame interrupt, because the swap
before it ends just after one. When it is done, the test counts the whole frames that went by,
then turns of a 35 T-state loop up to the next interrupt, which shows how much of the last frame
was left. That is accurate to about 35 T-states. The first column below is T-states.

| Game | Updates | Typical | 95% | Worst | Over 141,800 | Logic: typical, worst |
|---|---|---|---|---|---|---|
| From the title | 957 | 81,300 | 102,100 | 382,700 | 10 | 11,200, 34,200 |
| Ore picked up, delivered, spent | 807 | 87,100 | 101,000 | 275,500 | 8 | 10,700, 30,000 |
| Delivery finishing the level, building, wreck | 1,175 | 81,400 | 107,100 | 410,100 | 36 | 9,700, 84,500 |
| The busiest sky (3 whole asteroids, 8 ore) | 700 | 119,000 | 148,200 | 202,200 | 77 | 16,200, 43,400 |
| A late zone (DELTA, level 5, Fighter; turrets now come from level 1, so earlier levels are lighter): 2 asteroids, 2 armoured turrets and their rockets, 8 ore | 270 | 133,800 | 164,500 | 207,900 | 116 | 23,400, 53,800 |
| The same with 3 pieces of ore | 270 | 120,000 | 149,700 | 197,000 | 36 | 20,600, 47,900 |
| Every asteroid record in use (8 whole) | 700 | 228,300 | 265,300 | 410,100 | 588 | 19,400, 63,700 |

**Findings**

- **Typical play fits with room to spare** (figures re-measured after the ship remodel, which added about 4,000 T-states to every update: a ship went from about 40 to 52-63 line pixels): about 80,000-87,000 of 141,800, so about 57,000
  T-states are free for sound. Drawing is most of it; game logic is 10,000.
- **Every update over budget in the first three games draws a screen again.** A new screen is
  drawn from scratch into each of the two buffers, so the update that opens it and the next are
  slow once. A building going up does the same to the building screen. The dearest, about
  410,000 (a tenth of a second), is that: it clears the panel, draws the table and colours 47
  cells. Leaving the ore countdown, which draws the panel again as well as the mothership
  screen, takes about 275,000. The test asserts this: nothing else goes over.
- **The busiest sky of a late zone** (`busiestLate` and `busyLate` in `tests/spectrum/recordings.js`, 270 updates, until the
  turrets' rockets wreck the ship): the two turrets and their rockets add about 15,000 to the plain busiest sky, so it
  takes 133,800 typically and **43% of updates run late with 8 pieces of ore** (116 of 270, 2 of them opening a screen). With 3
  pieces of ore it takes 120,000 typically and **13% run late** (36). Without ore (0-1 pieces) it averages 79,100 and none run
  late, so the ore is what tips it over: the turrets alone fit. Sound (4,000-5,400) fits typically with 3 pieces and not with 8.
  A late update is two frames over, so the game drops to 16 updates a second for that moment. The wave cap of 2
  asteroids keeps the ore down in play. Not changed: tune by play before spending effort here.
- **The busiest sky fits typically, not always.** With the rules at their limits (a wave of 3
  whole asteroids, every piece of ore, laser and rockets) it takes 119,000 typically and 11% of
  updates run late (77 of 700). Nearly all have 5-8 pieces of ore on screen, most with the laser and
  rockets, which average 153,500. Sound does not fit in those updates.

  | Ore on screen | Laser off, no rockets | Laser on, 2 rockets |
  |---|---|---|
  | 2-4 | | 132,900 (2 of 19 over) |
  | 5-8 | 126,500 (4 of 114 over) | 153,500 (31 of 33 over) |

- **Game logic is cheap but not 30,000 at the worst:** 43,000 in the busiest sky (8 asteroids:
  64,000, which the rules do not allow), and 85,000 in the update that delivers 70 pieces of ore
  one at a time. The 30,000 held for typical play.
- **Eight whole asteroids** at once, which a wave of 3 cannot make, take 228,000: more than 3
  frames an update.

Ore and the target were made cheaper after these were first measured
(`intent/spectrum/cheaper-drawing.md`): the busiest sky then took 127,500 typically, with 27% of
updates late.

## Whole scenes

Measured by `tests/spectrum/timing.fuse.js`: scenes from a fixed seed, erased and drawn with
the Z80 routines in Fuse on the 128K. An update is 141,800 T-states.

| Scene, each with the ship | Line pixels | T-states | Of which erasing | Of an update |
|---|---|---|---|---|
| 2 whole asteroids, 8 ore | 227 | 59,000 | 25,000 | 42% |
| 3 whole asteroids | 317 | 68,000 | 18,000 | 48% |
| 3 whole asteroids, 8 ore | 317 | 78,000 | 30,000 | 55% |
| 3 three-quarter asteroids, 8 ore | 341 | 81,000 | 30,000 | 57% |
| 6 single quarters, 8 ore | 365 | 100,000 | 44,000 | 71% |
| 4 whole asteroids, 8 ore | 410 | 97,000 | 34,000 | 69% |

Lines in these scenes cost 150-160 T-states per pixel. None of these figures includes game
logic, sound or the text panel. Ore is counted only for erasing, as it has no shape yet.

### The limit

`LINE_PIXEL_LIMIT` is 500: about 77,000 T-states of lines, 35,000 of erasing and 30,000 for
everything else. Game logic is now measured (see Whole-game timing): about 10,000 typically and
45,000 at the worst, so the 30,000 held up for the typical update and not for the busiest.

A wave is at most 3 asteroids, which can split into 6 pieces.

### What made the difference

The first measurement, with five points to a quarter, was 200-240 T-states per pixel, and 4
whole asteroids took 94% of an update. Quarters now have three points, and the line setup
finds the screen address itself and writes its values straight into the loops.

## The plough and the tough asteroids

`z80/game/damage.asm` has the plough (`damage_near`, `damage_touching`, `damage_points`, `damage_plough_quarter`) and
`asteroid_damage` breaks nothing of a tough asteroid (`asteroid_break` is the plough's way in). `z80/game/tough.asm`
holds the cycle, as `js/game/tough.js`:

| Routine | Takes | Does |
|---|---|---|
| `tough_reset` | | not armed, time at nothing (a new game, level or zone) |
| `tough_restart` | | `tough_reset`, then `TOUGH_LATER` set: the next time is the longer gap |
| `tough_update` | `A` the zone number | one update: counts seconds in a zone that has a time; sets `TOUGH_ARMED` and `TOUGH_ALERT` when it runs out; clears `TOUGH_PLINK` |

`waves_spawn` makes every asteroid of a wave tough while the cycle is armed or out, and marks it out; `waves_update`
restarts the cycle when the sky clears after a tough wave. `rocket_blast_all` sets `TOUGH_PLINK` for a blast over a tough
asteroid and breaks nothing. `render_asteroid` tints a tough asteroid's cells bright blue (`render_tint_cells`, which the
ship's red flash uses too), and the panel's DOCK field says TOUGH when nothing is docking. `events_update` asks for
`EFFECT_PLOUGH`, `EFFECT_TOUGH` and `EFFECT_PLINK` (`events_marks`). Tests: `tests/spectrum/harm.fuse.js` (the plough, against
JavaScript in 360 placements), `levels.fuse.js` (the cycle and the waves), `panel.fuse.js`, `events.fuse.js`, and replays of the
Tank among asteroids, a tough wave, and the Tank among tough asteroids.

## Ship rockets and the munitions factory

The rocket's three figures are the flown ship's own (`FLEET_SPEED`, `FLEET_RANGE`, `FLEET_BLAST`) plus the munitions
factory's notches (`FLEET_BONUS_*`), each capped (`ROCKET_SPEED_MAX` 7, `ROCKET_RANGE_MAX` 127, `BLAST_SIZE_MAX` 3).
`fleet_speed`, `fleet_range`, `fleet_blast` and `fleet_rings` (in `z80/game/shiptype.asm`, in fast memory) return them in
`A`; `game_play` calls each once before the routine that needs it, and the routines take the figure in `A`, as
the JavaScript functions take it as an argument (`updateRockets(..., speed)`, `launchRocket(..., range)`,
`blastRockets(..., size)`, `updateExplosions(..., rings)`, `drawTarget(..., size)`). `game_arm_rockets` (slow, in `game.asm`)
copies row `buildings_total(BUILD_FACTORY)` of `MUNITIONS_STEPS` (3 bytes a row, in `build-tables.asm`) into the notches,
at a new game, a level and a launch.

`rocket_update_all` works out the pre-filter's limits once an update (`rocket_limits`: the reach, twice it plus one, one
more, and the height less the reach), so `rocket_gather` is the same code at any speed. The blast tables are
`BLAST_RADII`, `BLAST_WIDTH_AT`, `BLAST_WIDTHS` (58 bytes) and `BLAST_RINGS` (192); the old `BLAST_WIDTH`, `EXPLOSION_RINGS`
and `TARGET_RING` are `jsOnly` now (the browser's `ship-rockets.test.js` still checks the new ones reproduce them).

**Timing of the top rocket.** Two rockets in flight among full pools, from the frame counter
(`rocket.fuse.js`, "T-states for the rockets in flight"): 3 asteroids and 8 ore take about 9,970 T-states at speed 4
and **13,300 at speed 7**, 3,300 (2.3% of an update) more. The busiest sky (3 asteroids, 8 ore, laser, a hurt ship) over 700
updates, with the Scout's rocket and with the Fighter at speed 7 and every munitions level (`budget.fuse.js`):
typical 119,000 and 118,900 T-states, 95th percentile 148,200 and 147,400, 77 and 62 updates over the budget
(11% and 9%, nearly all with 5 or more pieces of ore). Speed 7 is **kept**: its cost is within the noise of
how busy the sky happens to be.

## Zone parameters

The zone played is a 23-byte record, `zone` (a global in `main.asm`, after `tough`): its eleven figures (`ZONE_CEILING`,
`ZONE_SPEED`, `ZONE_WAVE`, `ZONE_DELAY`, `ZONE_DRIFT`, `ZONE_LIFE`, `ZONE_PAY`, and for its turrets `ZONE_TURRETS`,
`ZONE_TURRET_HITS`, `ZONE_TURRET_RANGE`, `ZONE_TURRET_EVERY`), then the level and the difficulty steps
reached in each of the six zones. `ZONE_TABLE` (66 bytes, one row of 11 for each zone) is in the slow block with the other tables
that only a screen reads. `z80/game/zone.asm` (slow) is `js/game/zone.js`:

| Routine | Takes | Does |
|---|---|---|
| `zone_reset` | | every zone at level 1 and no steps, the figures of zone 0 (a new game) |
| `zone_load` | `A` zone | copies its row (zone x 11 as `(z << 3) + (z << 1) + z`) |
| `zone_enter` | `A` zone, `HL` stats | `zone_load`, then the level and steps reached there go to the stats |
| `zone_save` | `A` zone, `HL` stats | keeps the stats' level and steps in the zone |

`game_start` resets, the start of a level (`game_enter_zone`: from the map, or travelling to another zone) enters the zone chosen, and a launch that begins the next level
saves the new level and steps. The play loop reads the record itself, with no argument, wherever JavaScript passes
`zone`: `level_next` stops difficulty at `ZONE_CEILING`; `level_wave_size` starts from `ZONE_WAVE` and `level_speed_steps` adds
`ZONE_SPEED`; `waves_update` waits `ZONE_DELAY`; `ore_spawn` drifts at `ZONE_DRIFT` and lasts `ZONE_LIFE`; and
`mothership_add_ore` adds what a piece pays `ZONE_PAY` times, at delivery and twice in each lot of the countdown (the mission
bonus is not multiplied). The test programs that include these without the game get a `zone` of the old constants from
`tests/spectrum/scout.asm`, which is what JavaScript's defaults are.

Nothing is read in play that was not before, and nothing runs each update: the cost is a few more memory reads where a constant
was. Whole-game timing of the first level in BETA, GAMMA and DELTA (`budget.fuse.js`, 807 updates): typical 83,000, 96,000 and
77,000 T-states, 95th percentile 100,000, 116,000 and 102,000, and the only updates over the budget are those that open a screen.

## Passwords

`z80/game/password.asm` (the codec and the entry) and `z80/platform/password.asm` (the code page, the title's lines and the typing screen) are
as `js/game/password.js` and `js/platform/password.js`; the format is in `docs/game-flow.md`. Both are in the **high block**: the slow block
had no room, and they never run in play. The `password` record (18 bytes) follows `zone` in `main.asm`, and the tests' `game-records.asm`. The `held` record (17 bytes: the latest password's 16 letters and a flag) is in the high block, and follows `password` in the tests' `game-records.asm`.

| Routine | Does |
|---|---|
| `password_encode` | the game's `buildings`, `fleet` and `stats` into 16 letters in `password` (through `password_bytes`, `password_seal`) |
| `password_decode` | the letters into the game; carry set if good, and nothing changes if not |
| `password_entry` | one update of typing: W S letter, D A move; returns 1 on Space, 2 on M |
| `password_title_values`, `password_entry_words`, `password_code_page` | the arrow or the letters, the typing words, the CODE page |
| `game_title` | the title: NEW GAME, PASSWORD, the typing, and trying a code (seeds the generator as a new game does) |

The timing tests (`budget`, `ship`, `asteroid`) use `tests/spectrum/password-stubs.asm` instead: they have no room for the code and no
recorded game types a password. `memory.asm` now stops the build if the slow block runs past `0x8000` (a test program that did once hung Fuse).
The mothership's lines moved up one row (6 to 18) to make room for CODE above the keys line.

## Enemy homing rockets

`z80/game/enemyrocket.asm`, as `js/game/enemyrocket.js` (`docs/weapons.md`; `intent/enemies/homing-rockets.md`). A pool of
2 records (`enemy_rockets`, 32 bytes, in `main.asm` after `rockets`), updated by `game_play` after the blast
checks, cleared with the other pools, and drawn after the player's rockets.

- `enemyrocket_aim` (B, C = from; D, E = to; A = the angle) is also what turrets use to point their
  barrels. `enemyrocket_steps` makes the four thresholds from shifts and returns how many the shorter side
  passes. `enemyrocket_head` sets an angle and its velocity (3 times `SIN_TABLE`, a shift and an add);
  `enemyrocket_launch` puts one at x, y heading for a ship (carry set if both are in flight);
  `enemyrocket_update_all` (HL = pool, IX = ship, DE = asteroids, BC = cargo) does the rest, using
  `collision_near`, `collision_quarter_at`, `damage_mask`, `asteroid_damage` and `damage_harm`.
- `render_enemy_rocket` draws two dots and tints the head's cell red, or a plus of five dots for the flash.
- **Size:** 633 bytes of the fast block when built (601 of code and the dot tables, 32 for the pool). Since
  moved to bank 0 (`bank-code.md`), bank 2 keeps the pool, the drawing, the checks and a 22-byte stub: 14,461 then. The estimate was 350 for part 2; the code was 601
  because of the aiming (about 120), the hit tests (about 130) and the draw (about 70).
- **Time** (`enemyrocket.fuse.js`, `render.fuse.js`, frame counter, contention included): two rockets in
  flight cost about 3,000 T-states an update with no asteroids, 5,200 with 3 and 7,400 with 8 (so 1,500 to 3,700 a
  rocket), averaged over 3 updates so that the turn is in. Drawing costs about 1,700 a rocket (2 dots) and
  3,300 for the flash. Two rockets in a busy sky come to about 10,000 to 14,000 of the 57,000 an update has spare.
- **With none in flight** the update and the drawing each look at the two records' first bytes (about 40 T-states
  each); measured over a whole game that is about 175 T-states an update (`budget.fuse.js`, typical 111,506 to 111,681
  in the tough wave). That scenario was at its limit, with 5 of 600 updates over, and a sixth went over, so its
  allowance in `recordings.js` is 6.
- **The test programs** of `budget` and `replay` carry a recording and were up to 260 bytes over the 0xBB00 limit once
  the module was in. Their keys are now stored as runs (`keyScript` in `recordings.js`: a key and how long it is
  held), about half the bytes. Whole-game test programs share the game's limit, so every byte of the game costs one
  there too.
- Tests: the aim for 1,200 pairs of points (edges, corners, every distance), the velocities, flights of two rockets
  among asteroids (one tough) and a ship, a weak hull, a lost ship, the lifetime, launches and the full pool, and
  the drawing against `drawEnemyRocket`, all against JavaScript. Mutating the Z80 (the damage, the asteroid
  break) makes the flight test fail.

## Turrets

`z80/game/turret.asm`, as `js/game/turret.js` (`docs/weapons.md`; `intent/enemies/turrets.md`), in bank 0: `turret_update_all`
(HL = the pool, IX = ship, DE = enemy rockets, BC = random), `turret_blast_all` (HL = pool, DE = rockets, BC = explosions,
A = blast size; returns in A how many were destroyed), `turret_arrive_all` (HL = pool, IX = zone record, DE = random,
A = zone number, B = how many; its places are in `turret-tables.asm`, in the bank), `turret_collide_all` (HL = pool, IX = ship, DE = cargo; carry = crashed) and `turret_place` (no stub: nothing
in bank 2 calls it). The pool is `turrets`, 16 bytes in `main.asm`.
- **In bank 2:** the pool, four stubs, the arrival's countdown and the count of turrets left (`game_play`), `game_arm_turrets`
  (in the slow block), `game_any_turret` (with no turret, as nearly always, bank 0 is not called), the drawing
  (`draw_turrets`, `render_turret`) and `rocket_strikes_turret`: the player's rocket looks for a turret at every pixel, so it
  cannot go through a stub. `game_play` sets `rocket_turret_pool`; `rocket_update` looks once per rocket whether there is one.
- **Size:** 401 bytes of the fast block for the turrets (14,461 to 14,862), and 68 for the zones' turrets (to 14,930, **174
  free**) with 89 of the slow block; bank 0 grows from 460 to 1,004 bytes.
- **Armour:** 35 bytes of the fast block (26 of them `TURRET_ARMOUR_SPRITE`; 14,965, **139 free**) and 43 of bank 0 (1,047).
- **Level goal:** `level_complete` checks `STATS_GOAL` and `STATS_TURRETS`; `buildings_locked` and `buildings_beat` are in
  `game/buildings-data.asm` (slow block); `waves_spawn` caps the wave. 29 bytes of the fast block (14,994, **110 free**).
- **Turret fire sound** (`intent/sound/turret-fire.md`): `events_update` counts the enemy rockets and asks for `EFFECT_TURRET_FIRE` when
  they rise: 46 bytes of the fast block (15,040, **64 free**), a byte in `heard`, 8 in the effects table. (The build of 2026-12-25 has 15,037 used, **67 free**.)
  `turret_arrive_all` marks the turrets of zones 3 to 5, `turret_blast_all` sets `TOUGH_PLINK` for a hit that does nothing,
  and `render_turret` picks the bitmap.
- **Time** (frame counter, contention included): drawing about **4,400 T-states a turret**, and two waiting turrets about
  1,900 to update, so about 5,400 to draw and update one. The intent aimed for 3,000: **still over**, by less. The base is a
  26-byte bitmap (`TURRET_SPRITE`, drawn by `render_sprite`); with lines the draw was 8,000. The red cells are the next cost.
- **The grid:** a turret is placed with `x = 6 + 8n` (up to 246) and `y` 6 to 153 (`turret_place`, `placeTurret`), so its 13
  pixels start a screen byte and never wrap. The bitmap needs no shifted copies.
- **In the Fuse tests**, the `budget` and `replay` programs have no room for the module in bank 2, so they ask the harness for
  `banks: true`: it assembles the program, builds `z80/banks/` against its names and writes a tape like the game's. The
  stubs are the game's (`platform/bank-entries.asm` and `bank-entries-slow.asm`). Their records go to `0x5B00` (`recordCase(…, { banks: true })`):
  where the other tests keep them, `0xF500`, is in bank 7, which a bank's code cannot see.
- Tests: `turret.fuse.js` (firing and jitter, blast hits, crash, placing, the rocket striking), a drawing case in
  `render.fuse.js`, and a whole-game update with turrets in `states.fuse.js`.

## Timing the Fuse tests

A full run needs free memory: it starts `pasmo` and Fuse hundreds of times. On a tight machine it can run out of processes
(`spawnSync pasmo EAGAIN`, then many tests fail in milliseconds): that is the machine, not the code. Restart, quit other apps and run
again (`intent/spectrum/test-speed.md`, part 3: a check that stops the run with a clear message, not built).

`npm run test:spectrum` writes two logs in `build/` as it runs (`intent/spectrum/test-speed.md`): `fuse-timing.jsonl`, one line for each
piece of harness work (`swiftc`, `pasmo`, each launch of Fuse with its try number and outcome, each `runZ80` or `runTape`), and
`fuse-tests.jsonl`, one line for each test (start, end, result). After a run, `npm run timing:spectrum` prints the time by phase, the
15 slowest tests, the time waited (4 test files run at once, so it is far less than the tests' times added up; `--test-concurrency=1`
in `package.json` if memory is short), the tests where Fuse was launched again after a crash, the time by file and any test name that ran twice. It can be run
during a run, for the tests finished so far. `FUSE_TIMING=0` turns the harness log off.
