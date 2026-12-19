# Opening zones: port

Status: done
Depends on: progression/zone-opening, port/game-flow/buildings, spectrum/slow-ram
Estimated size: 350 lines, in two parts

## Intent
Zones open in turn on the Spectrum as in the browser: closed zones are dim on the map, and
completing a zone shows the notice and plays the fanfare.

## Part 1: records and rules (done with the browser feature)
The replay tests compare the two versions' records after every update, so these had to land
together with the JavaScript:
- The three bytes `BUILD_OPEN`, `BUILD_SALE` and `BUILD_NOTICE`, and `BUILD_SIZE` 34.
- `ZONE_NEXT` and `ZONE_SHIP`, generated into `build-tables.asm` (slow block).
- `buildings_reset` opens ALPHA; `buildings_finish_zone` after a building goes up; the notice
  handling and the 2 in `BUILD_BUILT` in `buildings_update`; `map_update` picks only an open zone.
- `EFFECT_FANFARE` (one row of `EFFECT_TABLE`) and the events that ask for it.
- Fuse: completing each zone, a notice showing, and the map picking open and closed zones,
  all against JavaScript.


## Part 2: the screens (done)
As built for the map: `map_tint_name` uses `CLOSED_INK` for a zone that is not open, and `map_tint_closed` colours its
12 icon cells (85 bytes of the slow block, then 6,491 used). `build.fuse.js` compares the map with zones closed, colours included.
- **The map:** the name and the 12 icon cells of a closed zone in `CLOSED_INK` (dark blue). In
  `map_enter`, one call to `screen_tint_cell` for each cell, as for a built icon: the same cell
  count as a built zone, so the 104 colour cells of each buffer still suffice.
- **The notice:** `build_enter` draws ZONE COMPLETE, the zone's name, and `<NEXT> IS NOW OPEN` (or
  EVERY ZONE IS COMPLETE when `ZONE_NEXT` is `NO_ZONE`), centred, the names in their zone colours;
  `build_values` draws nothing while the notice shows. The text is about 100 bytes and the code about
  80, in the slow block (4,983 of 8,192 used).
- **Redrawing:** `draw.asm` treats the notice as a change of screen, as the JavaScript does by
  adding it to the screen detail, so both buffers redraw whole when it appears and goes.

## Acceptance criteria
- [x] Every record matches JavaScript after every update (part 1).
- [x] The map and the notice match the JavaScript screens, colours included (`whole: true` in
  `tests/spectrum/build.fuse.js`), with some zones closed.
- [x] The tape test shows the notice from the slow block. (The records of completing a zone, and the
  buildings and replay tests, were part 1; no separate replay was added.)

## Tests
The two screens against JavaScript in Fuse, and a recorded game that completes ALPHA and travels to
BETA, replayed in both versions.

## Documentation
`docs/spectrum.md` (the routines), `docs/memory.md` (sizes).

## As built (the notice)
`build_notice` and its helpers (`build_centred`, `build_zone_ink`) in `platform/build.asm`: 266 bytes of the slow block
(6,757 used, 1,435 free), more than the 180 planned. `build_key` returns `0xA0 | STATE_BUILD` while a notice shows (the
levels add up to 9 at most, so the high nibble never reaches 10 otherwise), so both buffers redraw when it appears and
goes. The screen pictures now run with `slowBlock: true`, as in the game, because the test program no longer fitted in
bank 2.
