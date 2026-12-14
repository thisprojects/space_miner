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
