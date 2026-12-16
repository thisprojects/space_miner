# Buildings, discounts and the zone map: port

Status: draft
Depends on: zones/buildings, zones/choose-zone, spectrum/slow-ram
Estimated size: 800 lines, in two parts

## Intent
The building screen and discounts on the Spectrum, matching the prototype.

## Scope
- In: `z80/game/buildings.asm`, `z80/platform/build.asm` (which needs the building graphics, so
  they come in this first part), the BUILD line and prices on the
  mothership screen, the discount in the buying routines, the ore stock at delivery, and the
  build sound. It removes the game's `showZones` switch.
- In, as a second part: `z80/game/map.asm`, `z80/platform/map.asm`, the TRAVEL line and
  the state.
- Out: contested zones and winning.

## Target hardware
The routines, the screen, its words and `z80/game/build-tables.asm` (55 bytes, already
generated) go in the slow block. The building record is 28 bytes. Bank 2 gets the calls only,
an estimate of 80 bytes of 2,585 free.

## Acceptance criteria
- [ ] The building record matches JavaScript after every update.
- [ ] The screens match the prototype's pictures, the building graphics on both included.
- [ ] The routines and tables are between `0x6000` and `0x8000`.

## Tests
Fuse: building and buying against JavaScript, the screen against its picture, and a replay that
builds.

## Documentation
The routines in `docs/spectrum.md`; sizes in `docs/memory.md`.
