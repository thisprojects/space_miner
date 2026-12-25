# Ship rockets

Status: done in the browser (part 4 of `ship/types.md`); the Spectrum has each ship's rocket and the munitions factory (`port/weapons/rocket-types.md`); its readout is `port/ship/shop.md`
Depends on: rockets, blast, explosions, ship/fleet (done), ship/plough (done), zones/buildings
Estimated size: 600 lines in the browser; the Spectrum is `port/ship/types.md`. If it grows past
800, split the munitions factory (steps 1 to 4 below) from the ship figures (steps 1 to 3).
Replaces: the rocket types and ammunition (R key) of the earlier draft

## Intent
Each ship fires its own rocket, so swapping ships changes how the player shoots, with nothing
more to manage. The Tank's rocket is short and small (it ploughs instead), the Fighter's is the
longest, fastest and largest, and the munitions factory lifts them all without changing the order.

## Scope
- In: speed, range and blast size as figures of the ship type (in the fleet record), flown into
  the rocket; the munitions factory's steps; the blast tables for the sizes; tests; docs.
- Out: choosing a rocket, ammunition, the R key and the ammunition screen (all gone); turrets'
  rockets (`enemies/turrets.md`); the Spectrum.

## The figures (first guesses; `progression/pacing-tool.md` and play will move them)
| | Scout | Hauler | Tank | Fighter |
|---|---|---|---|---|
| Speed, pixels an update | 4 | 4 | 3 | 6 |
| Range, pixels | 90 | 90 | 60 | 127 |
| Blast size (radius in pixels) | 1 (12) | 1 (12) | 0 (9) | 2 (15) |

- **Range tops out at 127.** A rocket's fuel is one byte (twice the range, as now), so no ship can
  reach further than 127 pixels along its path. That is most of the width of the screen, and "any
  mark" in earlier drafts is gone. To leave room above the others, **the Scout's range falls from
  120 to 90.** The Z80's `ROCKET_RANGE` changes to 90 in the same change, so the recorded games
  agree until the port reads it from the ship.
- **Blast sizes** are 0 to 3, with radii 9, 12, 15 and 18. The Tank's blast (9) is a little
  smaller than its own length of ship; it must not fire at things beside itself.
- The Scout's speed (4) and size (12) are what it has now.

## The munitions factory
The factory has 3 levels in each of 6 zones, as the other buildings. Its **total** of levels
built, 0 to 18 (as the shipyard's, `Buildings.paidPoints`), is the "rocket step". Every third
level, from the third, raises every ship's rocket one notch, in this order (the order from
`progression/overview.md`: speed, then range, then blast size):

| Total levels | Notch | Effect on every ship |
|---|---|---|
| 3 | 1 | speed +1 |
| 6 | 2 | speed +1 more |
| 9 | 3 | range +10 |
| 12 | 4 | range +10 more |
| 15 | 5 | range +10 more |
| 18 | 6 | blast size +1 |

- A figure is capped: speed at 7, range at 127, blast size at 3. So the Scout ends at speed 6,
  range 120 and size 2 (radius 15); the Fighter at speed 7, range 127 and size 3 (radius 18). **The
  Fighter's rocket is ahead of every other ship's at every notch**: its base speed is 6 and no
  other ship gets past 6, its range is the top and its blast is a size bigger than the Scout's.
- The notches are a table (`MUNITIONS_STEPS`, by total level 0 to 18: speed bonus, range bonus,
  blast bonus), made by `tools/tables.js`, so play does no sums beyond adding two bytes at launch.
- The munitions factory's cost and the notch sizes are first guesses for the pacing tool.

## Behaviour
- The rocket the player fires is the flown ship's, with the notch added. A mark beyond its range
  is reached no further: the rocket explodes where its range ends (as now, at the Scout's range).
- The target ring the laser shows is the blast the ship's next rocket will make, so the player
  sees its size.
- A bigger blast can hurt the ship that fired it: blasts hurt in full, wherever, as ever
  (`ship/damage.md`, `ship/plough.md`). That is the cost of the Fighter's reach.
- Switching ship changes the rocket at once. (There are no rockets in flight at the mothership.)

## How it works
- **Figures.** The fleet record gains the ship's three figures (`FLEET_SPEED`, `FLEET_RANGE`,
  `FLEET_BLAST`, the last bytes of a type's record, so a load copies them) and three bytes for the
  munitions notches (`FLEET_BONUS_*`, set by `Game.armRockets` on launch). **As built, they are not copied into
  each rocket:** a swap only happens at the mothership, where nothing is in flight, so every rocket in
  the air uses the current figures, which are passed to `updateRockets`, `blastRockets`, `blastShip`
  and `updateExplosions`. This keeps the rocket and explosion records as the Z80's, so the replays still
  compare. `launchRocket` sets the range into `ROCKET_FUEL`.
- **One ring table for every size.** An explosion's ring at age `a` is a ring of radius
  `3 * (a + 1)`. A blast of size `k` shows the first `k + 3` rings (3, 4, 5 or 6 updates; a
  bigger blast takes longer to show). So **one table of 6 rings** (`BLAST_RINGS`, 6 x 32 = 192
  bytes) serves all four sizes; the ship's blast size gives how many rings `updateExplosions` shows
  (`Fleet.rings`, size + 3), so the explosion record has no size field. The target ring is every
  second dot of the ring of its size (8 dots, as now), so it needs no table. A ring's radius is a
  multiple of 3 (9, 12, 15 and 18 are exact).
- **Blast reach.** `BLAST_WIDTHS` has one row for each size (10 + 13 + 16 + 19 = 58 bytes, at
  `BLAST_WIDTH_AT`), and `inBlast` takes the size. Everything that asks "is it in the blast" (quarters,
  ore, the ship) passes the ship's size.
- `STRIKE_REACH` (19, the Z80's pre-filter) is unchanged: the browser does not use a pre-filter, and the
  Z80 still has only the Scout's rocket. The port will have to make it the speed plus 15
  (`port/ship/types.md`).

## Target hardware
- Three bytes in each type's record (39 in all) and six in the fleet record (the figures and the
  notches); none in the rocket or the explosion. About 330 bytes of tables in all (192 rings, 58
  widths, 57 notches, and a few more), which would replace the present 128-byte ring table and
  13-byte width table on the Z80.
- **Time:** a rocket checks every pixel it moves against all the ore and asteroids, so a rocket
  of speed 7 does 7 checks to the Scout's 4: about 75% more work for a rocket in flight. This is
  the cost to measure first. Two Fighter rockets at speed 7, with the laser, in the busiest sky
  must stay inside the budget that two Scout rockets do today, else the cap on speed comes down
  (to 6, or the notches 1 and 2 swap with range). If the measurement says so, that is the change
  to make, not a reason to cut the checks per pixel.
- All figures stay in bytes, and nothing is multiplied: sizes are table rows, the notch is a table.

## Acceptance criteria
- [x] Each ship's rocket has its own speed, range and blast size, and only that ship's.
- [x] A mark beyond the range explodes at the range, in every ship and at every notch.
- [x] Each munitions notch changes the rocket as the table says, for every ship, and the caps hold.
- [x] The Fighter's rocket outranges, outruns and out-blasts every other ship's at every notch.
- [x] A blast of each size breaks exactly the quarters, destroys exactly the ore and hurts the
  ship within its own radius, and no more.
- [x] The ring and the target ring match the size, and the ring ends with its blast.
- [x] Every rocket in flight uses the current ship's figures: a swap happens only at the mothership, where none is in flight.
- [x] The Scout at notch 0 plays as before except its range (90): the recorded games are checked.
- [ ] The busiest sky with two top Fighter rockets is measured, and fits the budget. (Measured in the port:
  114,200 T-states typically, but 142,900 at the 95th percentile and 6% of updates late, so it fits typically and not
  always; the Scout's rocket gives the same. `docs/spectrum.md`, "Ship rockets".)

## Tests
Each ship's figures at notch 0; range limits (straight and diagonal); each notch and the caps;
the Fighter ahead at all 7 notches in every figure; each blast size at, inside and outside the
radius, across edges; ring lengths; the table lengths.

## Documentation
The figures, the notches and how to add a ship's rocket, in `docs/weapons.md` and `docs/ship.md`;
the new tables and records in `docs/memory.md`; the buildings table in `zones/buildings.md`.

## Decided
- No rocket choice and no ammunition; rockets belong to the ship (user).
- The Fighter has the longest range and the most damaging rockets (user); here "most damaging" is
  the largest blast and the fastest flight, since damage to asteroids is a quarter whatever the
  size.
- The speed, range, blast order is from `progression/overview.md`.

## Open questions
- Whether the Tank's blast of 9 is too small to be useful (a quarter's middle is 9 from an
  asteroid's centre, so it still breaks the quarter it hits).
- The numbers in the tables above, for the pacing tool.

## As built
The Z80's `ROCKET_RANGE` changed to 90 with the browser's, so the recorded games compare. The Z80 has the
Scout's rocket only: its ring, width and target tables are the old ones (the new ones are `jsOnly`).
The munitions factory's notches are shown on the ships and building pages (`rocket-readout.md`).
