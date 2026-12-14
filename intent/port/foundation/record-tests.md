# Record layouts and comparison tests

Status: draft
Depends on: spectrum (test harness)
Estimated size: 300 lines

## Intent
Every later port can check a Z80 routine against its JavaScript original with a few lines.

## Scope
- In: `z80/game/structs.asm`; a test helper that loads records into Z80 memory, runs a routine and reads them back.
- Out: Any game routine.

## Target hardware
Offsets are `EQU`s with the names in `structs.js`. Many cases go on one tape, as Fuse is slow to start.

## Acceptance criteria
- [ ] Every offset and flag equals its JavaScript export, checked by `node --test`.
- [ ] A test can set records, call a routine and compare the bytes that result.

## Tests
The offset comparison, and a trivial routine run through the helper.

## Documentation
`docs/spectrum.md`.
