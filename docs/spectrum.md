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
should see a black screen with red, green, cyan and yellow stripes at the bottom.

Fuse can also be started from the command line, where `--tape` loads and runs the tape
(`--machine plus2` for the +2):

```sh
/Applications/Fuse.app/Contents/MacOS/Fuse --machine 128 --no-sound --tape build/space_miner.tap
```

## Memory map

| Address | Contents |
|---|---|
| `0x4000-0x5AFF` | Screen (bank 5, contended) |
| `0x8000-0xBEFF` | Code and tables (bank 2, not contended) |
| `0xBF00-0xBFFF` | Stack |
| `0xC000-0xFFFF` | Paged area: no code |

The build fails if the code would reach the stack. Loading extra 128K banks is not handled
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
