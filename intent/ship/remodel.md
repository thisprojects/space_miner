# Ship remodel: outlines from the reference pictures

Status: draft (the four shapes are agreed; nothing is built; the room it needs is there)
Depends on: ship/types (fleet), ship/plough, spectrum/banked-data (step 1, done: the room)
Estimated size: 450 lines in both trees, with tests and docs
Part of: `types.md` (a visual change to the ships it describes)

## Intent
The four ships look like the pictures in `scout.png`, `hauler.png`, `tanks.png` and `Fighter.png`
(in the project folder), as straight-line approximations: a jet, a bulky freighter, an armoured
box and a strike fighter, each easy to tell from the others at 20 pixels across. The ships keep
their roles and figures; only the drawing changes.

## The agreed shapes
Nose up at angle 0, x across and y down, as `SHIP_POINTS` in `tools/tables.js`. Each is closed by
joining the last point to the first. **Every ship has 8 points**, because the outline tables give
every ship the same size. The Tank has 6 drawn points, so its outline is padded to 8 by repeating
its last point twice (a repeated point draws no pixel).

| Ship | Points | Idea |
|---|---|---|
| Scout | (0,-9) (8,5) (3,3) (2,8) (0,6) (-2,8) (-3,3) (-8,5) | a swept-wing jet with a forked tail |
| Hauler | (0,-9) (4,-4) (9,3) (4,9) (0,7) (-4,9) (-9,3) (-4,-4) | a bulky freighter: wide body, broad wings, a stepped tail |
| Tank | (-4,-7) (4,-7) (9,3) (5,8) (-5,8) (-9,3) | a flat plough front, wide shoulders, short rear |
| Fighter | (0,-9) (2,-4) (9,6) (5,9) (0,7) (-5,9) (-9,6) (-2,-4) | a modern fighter: slim nose, swept wings, a tailplane at each side |

`ship-preview.html` (a throwaway page in the project folder) shows old and new side by side at any
of the 32 angles, with the pixel count of each. Change the numbers there first when tuning.

What was tried and dropped, so it is not tried again: a rocket-shaped Scout (looked phallic), a
Scout with square tail notches (11 points, too many), a Hauler as a flat-backed lozenge and as a
11-point cargo plane (the first too abstract, the second too dear), and a bat-winged Fighter.

## Scope
- In: the four outlines; the table size (`SHIP_OUTLINE_SIZE`, `SHIP_SHAPE_VERTICES`) in both trees;
  the hit points the collision code reads; the erase and flash reach; tests and docs.
- Out: an engine flame (a later feature if wanted); the Spectrum drawing code beyond its table
  size and vertex count; any change to a ship's figures, rockets or price.

## Behaviour and decisions
- **Looks only; play unchanged.** The plough is still the Tank's two front corners, and a hit is
  still the centre, nose or tail corners touching a quarter. The collision code reads outline
  vertices by number (`HULL_POINTS` 0, 1, 3 in `js/game/damage.js`; the same on the Z80), and the
  new outlines have different numbers of points, so **each ship needs its own list of hit
  vertices** (nose, two tail corners, and for the Tank the two front corners and the two tail
  corners) kept in its row of `SHIP_TYPE_TABLE`. They are chosen from the new outline to be as
  near the old ones as the shape allows, so a Hauler and a Scout are about as easy to hit as
  before. This moves hit points by a pixel or two; it does not need a second outline table. If
  exact old hit points are wanted instead, the cost is a second 5-point outline table per ship
  (1,280 bytes), which does not fit.
- **The Tank's plough keeps its meaning:** vertices 0 and 1 are the flat front corners
  (-4,-7) and (4,-7), exactly as now.
- **Size.** Every point is within `SHIP_RADIUS` (10) of the centre except the Fighter's wing tips,
  (±9,6), which are 10.8 away. Before building, either pull them in to (±8,6) (10.0) or raise
  `SHIP_RADIUS` and `FLASH_REACH` in both trees; the first is preferred, as the radius also sizes
  the erase box. The Hauler's (±4,9) is 9.8 and its (±9,3) 9.5, which fit.
- **Drawing cost.** An 8-line ship is about twice the lines of the 4-line one (about 40 line pixels
  now, 80 to 90 after), against the limit of 500 an update. The busiest sky must be timed again in
  Fuse (`budget.fuse.js`).

## Target hardware
- **High block:** `SHIP_OUTLINES` goes from 5 to 9 entries of 2 bytes at 32 angles: 320 to 576 bytes
  a ship, **1,024 more** across four. The tables are in the high block now (bank 7, `0xDB00`), which has
  8,036 bytes free, so this fits with room over, and the slow block keeps its 2,800 for the shop (about 600).
- **Fast block:** `SHIP_SHAPE`, the flown ship's outline, goes from 320 to 576 bytes: 256 more of
  the 1,122 free. `fleet_load` copies 576 bytes instead of 320 and the draw loop runs 8 lines.
- **Room (done): bank 7's high block.** The ships' tables moved there in step 1 of
  `spectrum/banked-data.md`, so no angles need dropping. (The other idea, storing 8 of the 32 angles and
  rotating by 90 degrees with a swap, would save about 1,700 bytes but change the drawing code in both
  trees; it stays as a fallback.)

## Acceptance criteria
- [ ] Each ship draws as its table above at every angle step, with no point further than
  `SHIP_RADIUS` from the centre.
- [ ] Each ship is hit and ploughs as before in the collision tests, at the same distances to
  within a pixel; the Tank's plough still breaks quarters only at its two front corners.
- [ ] No outline erases or flashes outside its box (the existing erase tests, at the new size).
- [ ] The four ships look different from each other and from the old ones at real size
  (checked by eye on `ship-preview.html`, then in play).
- [ ] The Z80 draws the same pixels as the browser for each ship (the Fuse drawing tests) and the
  replays still match.
- [ ] The busiest sky stays within the budget figures in `docs/spectrum.md`, or the cost is
  recorded and accepted.

## Tests
`tests/` for the outline table (size, radius, the repeated Tank points), each ship's hit vertices and
the plough; Fuse: the ship drawing tests for every ship, `fleet.fuse.js` for the larger copy, the
replays, and the budget timing.

## Documentation
`docs/ship.md` (the outlines and their hit vertices), `docs/spectrum.md` and `docs/memory.md` (table
sizes, the new line counts), `progress.md`.

## Open questions
- The Fighter's wing tips: pull in to (±8,6), or raise the radius?
- An engine flame while thrusting, as in the pictures (a later feature).
