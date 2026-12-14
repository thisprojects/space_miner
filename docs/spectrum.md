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
should see stars, a dot crossing the screen and red, green, cyan and yellow stripes at the
bottom.

Fuse can also be started from the command line, where `--tape` loads and runs the tape
(`--machine plus2` for the +2):

```sh
/Applications/Fuse.app/Contents/MacOS/Fuse --machine 128 --no-sound --tape build/space_miner.tap
```

## Memory map

| Address | Contents |
|---|---|
| `0x4000-0x5AFF` | Screen (bank 5, contended) |
| `0x8000-0xBAFF` | Code and tables (bank 2, not contended) |
| `0xBBBB-0xBBBD` | Jump to the frame interrupt |
| `0xBD00-0xBE00` | Interrupt vector table |
| up to `0xBFFF` | Stack, growing down |
| `0xC000-0xFFFF` | Paged area: the second screen (bank 7), no code |

The build fails if the code would reach `0xBB00`. Loading extra 128K banks is not handled
yet.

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

The loader collects results, writes them to the screen as pixels with a checksum, and the
harness decodes a screenshot of the Fuse window.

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
terms into the loop before jumping to it, so the code must be in RAM and is not re-entrant.

### Measured cost

Measured in Fuse on the 128K, drawing into screen 7, contention included. Each figure is
one line drawn 512 times and includes setting the line up.

| Line | Length in pixels | T-states per pixel |
|---|---|---|
| Horizontal | 100 | 90 |
| Vertical | 100 | 102 |
| Shallow, either way | 100 | 104 |
| Steep | 100 | 109-112 |
| Diagonal | 100 | 126 |
| Short shallow | 16 | 138 |
| Short steep | 16 | 147 |

The game's shapes use lines of about 6 pixels, which cost much more per pixel than these:
see Whole scenes below.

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

## Whole scenes

Measured by `tests/spectrum/timing.fuse.js`: scenes from a fixed seed, erased and drawn with
the Z80 routines in Fuse on the 128K. An update is 141,800 T-states.

| Scene, each with the ship | Line pixels | T-states | Of which erasing | Of an update |
|---|---|---|---|---|
| 3 whole asteroids | 362 | 103,000 | 18,000 | 73% |
| 4 whole asteroids | 468 | 133,000 | 24,000 | 94% |
| 4 whole asteroids, 8 ore | 468 | 145,000 | 34,000 | 102% |
| 5 three-quarter asteroids | 594 | 158,000 | 28,000 | 111% |
| 8 single quarters, 8 ore | 501 | 157,000 | 55,000 | 110% |

Lines in these scenes cost 200-240 T-states per pixel, because setting up each short line
costs more than drawing it. None of these figures includes game logic, sound or the text
panel. Ore is counted only for erasing, as it has no shape yet.

So 600 line pixels do not fit. With the present routines, leaving about 30,000 T-states for
the rest of the game (an estimate), the room is roughly 350-400 pixels.
