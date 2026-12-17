# Ship types and shop: port

Status: draft
Depends on: ship/types, ship/weapon-bonus, game-flow/mothership-shop, spectrum/slow-ram
Estimated size: 700 lines, in two parts: ships and weapons, then the shop screen

## Intent
The four ships and their shop on the Spectrum, matching the prototype.

## Scope
- In: the type records and outlines in the slow block, loading one into fast memory, the figures
  in the Z80 ship, damage, ore and rocket routines, and the shop screen.
- Out: the C64.

## Target hardware
- Four types of about 360 bytes, about 1,450 bytes of the slow block (about 5,400 free).
- The current outline is `SHIP_SHAPE`, already in bank 2, so a load is an `LDIR` over it, and one
  over the current figures. About 8,000 T-states, on the shop screen.
- Fast memory: the current figures and the code that reads them, about 100 bytes of 2,382 free.
- The load and the shop run from the slow block. Play never reads the slow copies.

## Acceptance criteria
- [ ] Every record matches JavaScript after every update, in each ship.
- [ ] The type records, the load and the shop are between `0x6000` and `0x8000`.
- [ ] The shop screen matches the prototype's picture.

## Tests
Fuse: each ship against JavaScript, the screen against its picture, a replay that buys and flies
a second ship, and the cost of two Fighter rockets.

## Documentation
The routines in `docs/spectrum.md`; sizes in `docs/memory.md`.
