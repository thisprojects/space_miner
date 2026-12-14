# Spectrum build

Status: in progress
Depends on: foundation (project setup, tables)
Estimated size: 150 lines

## Intent
One command turns the `z80/` tree into a `.tap` that loads and runs.

## Scope
- In: `z80/main.asm`, the build command, start-up code, stack and memory map.
- Out: loading extra 128K banks.

## Target hardware
Code and tables go in bank 2 (`0x8000-0xBFFF`), which is not contended.

## Acceptance criteria
- [x] One command builds the `.tap`.
- [ ] It loads and runs on 128K and +2 in an emulator.

## Tests
The build succeeds and the output stays within bank 2.

## Documentation
Tools, build and loading steps, and the memory map, in `docs/spectrum.md`.
