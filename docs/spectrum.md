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

## Memory map

| Address | Contents |
|---|---|
| `0x4000-0x5AFF` | Screen (bank 5, contended) |
| `0x8000-0xBEFF` | Code and tables (bank 2, not contended) |
| `0xBF00-0xBFFF` | Stack |
| `0xC000-0xFFFF` | Paged area: no code |

The build fails if the code would reach the stack. Loading extra 128K banks is not handled
yet.
