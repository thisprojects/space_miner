# The ships page and the rocket readout: port

Status: done
Depends on: port/ship/fleet, port/weapons/rocket-types, port/game-flow/buildings, game-flow/mothership-shop, weapons/rocket-readout
Estimated size: 550 lines (built: about 570 lines of Z80 and 350 of tests, more than planned; see As built)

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
- The factory's `NEXT` line: `BONUS +n SPEED/RANGE/BLAST`, blank when the level gives none and on a finished zone.
- All of it is slow block code and data; the page redraws when the arrow moves or something is bought.

## Target hardware
No play cost. About 600 bytes of the slow block (2,800 free since the ship tables moved to the high block,
`spectrum/banked-data.md`; if over, the outlines' angle-0 copies are drawn from `SHIP_OUTLINES`
already there, costing nothing extra).

## Acceptance criteria
- [x] Space on SHIPS opens the page; BACK returns to the menu.
- [x] Buying, flying and the prices (with the shipyard's discount) match JavaScript after every update
  (cheat start: credits and stock).
- [x] The readout and the factory's `NEXT` line show what the JavaScript screens show, at every notch.
- [x] Both screens match the prototype's pictures, drawn once.
- [x] A replay that buys and flies a second ship matches.

## Tests
Fuse: `shop.fuse.js`, the screens as pictures against JavaScript's, the readout at each of 19 levels
for each ship by text comparison, a replay.

## Documentation
`docs/spectrum.md`, `docs/memory.md`, `docs/game-flow.md`, `progress.md`.

## As built
- Modules, named as JavaScript's: `z80/game/shop.asm` (`shop_update`, `shop_status`, `shop_price`),
  `z80/game/readout.asm` (`readout_base`, `readout_total`, `readout_next`, `readout_radius`) and
  `z80/platform/shop.asm` (`shop_enter`, `shop_values`, `shop_readout`, `shop_decimal`). All are in the slow block.
  `SHIP_PRICES` stopped being `jsOnly` and is now a `slow` table in `build-tables.asm` (54 bytes).
- `build_enter` and `build_values` hand over to the page when `BUILD_PAGE` is 1; `game_menu_picked` opens it from
  SHIPS (the arrow on the ship flown) and `game_building` goes back to the SHIPS line. `build_next` draws the
  factory's NEXT line on the buildings page, which the picture test had skipped.
- **Cost: 1,014 bytes of the slow block** (6,406 used, 1,786 free), against the 600 planned: the readout, the status and
  price routines and the word tables are bigger than estimated. Nothing in the fast block, so nothing in play.
- No division: `shop_decimal` subtracts 100 and 10; the price is `((ship - 1) * 6 + 8 - points) * 3` as adds.
- Tests: `tests/spectrum/shop.fuse.js` (the update against `updateShop` for 180 cases and 40 random ones, every
  price, the page as a picture, 76 readouts as pictures, 19 NEXT lines as pictures) and a `shopping` replay (buys the
  Hauler, fails to buy the Tank and the Fighter, flies the Scout and the Hauler, launches). The picture helpers moved
  from `build.fuse.js` into `tests/spectrum/screens.js`; they now copy only the five records a screen reads, because
  copying every record of every case no longer fitted in bank 2 beside the ships' tables.
- The change came to about 1,150 changed lines with the moved test helpers counted twice, a little over the 1,000
  limit; the Z80 itself is about 570 and the tests about 350.
