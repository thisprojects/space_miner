# Ship rockets and the munitions factory: port

Status: done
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
- [x] For each ship and each of the 19 notch levels, the rocket's speed, range and blast reach match
  JavaScript after every update of a replay (rockets, explosions and the fleet compared).
- [x] A blast of each size breaks the same quarters, destroys the same ore and hurts the ship as
  JavaScript, at, inside and outside the radius, across edges.
- [x] The explosion shows `size + 3` rings and the target ring matches the size.
- [x] The timing of two top Fighter rockets in the busiest sky is recorded, and the cap is kept or
  lowered because of it.
- [x] The Scout's recorded games still match.

## Tests
Fuse: `rocket-types.fuse.js` (each ship and notch), the blast at each size, ring counts, a replay that
builds munitions levels and fires from the Fighter; the timing test added to `budget.fuse.js`.

## Documentation
`docs/spectrum.md` (the new busiest sky and its timing), `docs/weapons.md`, `docs/memory.md`.

## As built
About 750 lines with the tests, over the 600 estimated: the test changes (every routine that takes a blast size,
a range or a speed was called from several tests) were most of it.
- The figures travel in `A`, as JavaScript's arguments do: `rocket_aim` and `rocket_launch` take the range,
  `rocket_update_all` the speed, `rocket_blast_all`, `ore_blast`, `damage_blast_ship`, `collision_quarters_within`
  and `collision_in_blast` the blast size, `explosion_update_all` the ring count, `render_target` the size. Only
  `game_play` knows the fleet: it calls `fleet_speed`, `fleet_range`, `fleet_blast` and `fleet_rings` (fast, in
  `shiptype.asm`) before each. `game_arm_rockets` (slow) is `Game.armRockets`.
- `STRIKE_REACH` (19) became `STRIKE_ASTEROID` (15) in both trees: `rocket_update_all` adds the speed to it and
  fills `rocket_limits`, which `rocket_gather` compares with.
- The target ring takes every second dot of `BLAST_RINGS` ring `size + 2` in a loop, so there is no table for it.
- The new tables are `BLAST_RADII`, `BLAST_WIDTH_AT`, `BLAST_WIDTHS` and `BLAST_RINGS` in the fast block (258 bytes)
  and `MUNITIONS_STEPS` in the slow block (`build-tables.asm`). They stay fast because a blast reads them in play;
  the old three are `jsOnly` (157 bytes saved).
- Cost: 294 bytes of the fast block (13,945 used, 1,159 free) and 94 of the slow (6,651 used, 1,541 free).
- **Timing.** Two rockets at speed 7 among 3 asteroids and 8 ore take about 13,300 T-states against 9,970 at speed 4.
  In the busiest sky the Fighter at speed 7 with every level went over in 6% of updates against the Scout's 7%. The
  cap of 7 stays (`docs/spectrum.md`, "Ship rockets and the munitions factory").
- The whole fleet record is compared in the replays now, and two new ones (`munitions`, `munitionsScout`) fire the
  Fighter with 18 levels and the Scout with 7. Fixing `tough`'s address in `game-records.asm` showed that it had been
  pointing 3 bytes early.
- The busiest-sky and whole-game timing tests run with `slowBlock`, as the whole game no longer fits in bank 2 without it.
