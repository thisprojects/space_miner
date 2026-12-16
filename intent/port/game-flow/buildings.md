# Buildings, discounts and the zone map: port

Status: part 1 done; part 2, the zone map, to do
Depends on: zones/buildings, zones/choose-zone, spectrum/slow-ram
Estimated size: 800 lines, in two parts

## Intent
The building screen and discounts on the Spectrum, matching the prototype.

## Scope
- In, as a first part (done): `z80/game/buildings.asm`, `z80/platform/build.asm` (which needs the building graphics, so
  they come in this first part), the BUILD line and prices on the
  mothership screen, the discount in the buying routines, the ore stock at delivery, and the
  build sound.
- In, as a second part: `z80/game/map.asm`, the map in `z80/platform/map.asm` (which holds the
  graphics already), the TRAVEL line and the state. It removes the game's `showMap` switch.
- Out: contested zones and winning.

## Target hardware
The routines, the screen, its words and `z80/game/build-tables.asm` (55 bytes, already
generated) go in the slow block. The building record is 30 bytes. Bank 2 gets the record and
the calls only: part 1 took 70 bytes there and 1,045 in the slow block.

## Acceptance criteria
- [x] The building record matches JavaScript after every update.
- [x] The building and mothership screens match the prototype's pictures, graphics included.
- [x] The routines and tables are between `0x6000` and `0x8000`.
- [ ] The zone map matches the prototype's (part 2).

## Tests
Fuse: building and buying against JavaScript, the screen against its picture, and a replay that
builds.

## Documentation
The routines in `docs/spectrum.md`; sizes in `docs/memory.md`.
