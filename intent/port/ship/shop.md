# The ships page and the rocket readout: port

Status: draft
Depends on: port/ship/fleet, port/weapons/rocket-types, port/game-flow/buildings, game-flow/mothership-shop, weapons/rocket-readout
Estimated size: 550 lines

## Intent
On the Spectrum the player can open the ships page from the mothership's SHIPS line, buy and fly ships,
see each ship's rocket with the notches, and see what the munitions factory's next level gives.

## Scope
- In: `BUILD_PAGE`, the ships page of `build_update` and its drawing; `SHIP_PRICES` and `PAID_POINTS`
  use; buying (`BUILD_BUILT`, the build sound), flying; `fleet_own`/`fly` from the page; the readout
  line (row 17) and the factory's `NEXT` line (row 16 under the munitions name); a binary-to-decimal
  routine for the numbers.
- Out: the menu's SHIPS line itself (done, it exists but does nothing).

## How it works
- `shop_update` (slow): W and S move `STATE_CURSOR` over the four ships and BACK; Space buys an on-sale
  ship that is affordable (price from `SHIP_PRICES` by shipyard points: `((ship - 1) * 6 + (8 - points)) * 3`
  as `x + x + x` and a table of 3-byte BCD), flies an owned one, or returns on BACK.
- The page draws names, outlines (`drawShape` at 9 points each, `SHIP_SHAPE_VERTICES`, from `SHIP_OUTLINES` angle 0), status
  words (FLYING, OWNED, price, LATER) and credits, as `js/platform/shop.js`.
- The readout: base figures from `SHIP_TYPE_TABLE`, the notch from `MUNITIONS_STEPS` for the factory's
  total, capped, as `js/game/readout.js`. Numbers up to 127 are printed by subtracting 100 and 10, with no
  division. The added part reads `4+2`.
- The factory's `NEXT` line: `NEXT +n SPEED/RANGE/BLAST`, `NEXT NONE`, blank on a finished zone.
- All of it is slow block code and data; the page redraws when the arrow moves or something is bought.

## Target hardware
No play cost. About 600 bytes of the slow block (2,800 free since the ship tables moved to the high block,
`spectrum/banked-data.md`; if over, the outlines' angle-0 copies are drawn from `SHIP_OUTLINES`
already there, costing nothing extra).

## Acceptance criteria
- [ ] Space on SHIPS opens the page; BACK returns to the menu.
- [ ] Buying, flying and the prices (with the shipyard's discount) match JavaScript after every update
  (cheat start: credits and stock).
- [ ] The readout and the factory's `NEXT` line show what the JavaScript screens show, at every notch.
- [ ] Both screens match the prototype's pictures, drawn once.
- [ ] A replay that buys and flies a second ship matches.

## Tests
Fuse: `shop.fuse.js`, the screens as pictures against JavaScript's, the readout at each of 19 levels
for each ship by text comparison, a replay.

## Documentation
`docs/spectrum.md`, `docs/memory.md`, `docs/game-flow.md`, `progress.md`.
