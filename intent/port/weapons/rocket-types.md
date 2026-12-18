# Ship rockets and the munitions factory: port

Status: draft
Depends on: port/ship/fleet, weapons/rocket-types, port/weapons/rockets, port/weapons/blast, port/budget
Estimated size: 600 lines

## Intent
Each ship's rocket (speed, range, blast size) and the munitions factory's notches work on the Spectrum,
and the cost of the fastest rocket is measured, so the speed cap is decided by timing and not by guess.

## Scope
- In: the three figures and the three notches read from the fleet record; `armRockets` at new game,
  level and launch; the notch table; the blast tables for four sizes; the explosion's ring count;
  the target ring's size; the pre-filter reach.
- Out: any screen (`port/ship/shop.md` shows the figures).

## How it works
- `ROCKET_SPEED_MAX` 7, `ROCKET_RANGE_MAX` 127, `BLAST_SIZE_MAX` 3, `BLAST_RINGS_MIN` 3 are already
  in `constants.asm`; `ROCKET_RANGE` is 90 on both sides.
- `MUNITIONS_STEPS` (19 rows of 3 bytes, 57 in all) goes in the slow block, and `rocket_arm` copies the
  row for `buildings_total(BUILD_FACTORY)` into `FLEET_BONUS_*`: levels x 3 by `x + x + x`, no multiply.
  `buildings_total` sums 6 levels.
- The rocket takes `speed = min(base + bonus, 7)` and `range = min(..., 127)` once at launch, so the
  update loop reads one byte. The range is already `ROCKET_FUEL = range * 2`.
- The old `BLAST_WIDTH` (13) and `EXPLOSION_RINGS` (128) are replaced by `BLAST_WIDTHS` (58, indexed by
  `BLAST_WIDTH_AT`) and `BLAST_RINGS` (192). `inBlast` takes the size; the explosion draws
  `size + 3` rings. These are read only when a rocket goes off or an explosion draws, so they may live
  in the slow block and be copied (decide from the memory sum in `port/ship/types.md`).
- `STRIKE_REACH` becomes the rocket's speed plus 15 (4 -> 19 as now; 7 -> 22), held in a byte set at
  launch.
- The target ring is every second dot of ring `size + 2` of `BLAST_RINGS`, as in `render.js`.

## Target hardware
- Fast memory: about 250 bytes net (new tables 250 against 141 removed, code about 100).
- **Time:** a rocket checks every pixel it moves against all asteroids and ore, so speed 7 checks 7
  times to the Scout's 4. The busiest sky (3 asteroids, 8 ore, laser) with **two Fighter rockets at
  speed 7** is timed in Fuse against the same sky with two Scout rockets (`docs/spectrum.md`, "Whole-game
  timing"). If it goes over in more than 5% of updates, the cap comes down to 6, or the first speed notch
  becomes a range notch; the data decides, and that change is made in both trees together.

## Acceptance criteria
- [ ] For each ship and each of the 19 notch levels, the rocket's speed, range and blast reach match
  JavaScript after every update of a replay (rockets, explosions and the fleet compared).
- [ ] A blast of each size breaks the same quarters, destroys the same ore and hurts the ship as
  JavaScript, at, inside and outside the radius, across edges.
- [ ] The explosion shows `size + 3` rings and the target ring matches the size.
- [ ] The timing of two top Fighter rockets in the busiest sky is recorded, and the cap is kept or
  lowered because of it.
- [ ] The Scout's recorded games still match.

## Tests
Fuse: `rocket-types.fuse.js` (each ship and notch), the blast at each size, ring counts, a replay that
builds munitions levels and fires from the Fighter; the timing test added to `budget.fuse.js`.

## Documentation
`docs/spectrum.md` (the new busiest sky and its timing), `docs/weapons.md`, `docs/memory.md`.
