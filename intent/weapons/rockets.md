# Rockets

Status: done
Depends on: targeting, asteroids
Estimated size: 350 lines

## Intent
A fired rocket flies to the mark by itself and strikes whatever is in the way.

## Scope
- In: launch, straight flight, striking objects, pool of 4.
- Out: blast effects (`blast.md`).

## Behaviour
If an asteroid lies between the ship and the mark, the rocket hits its near side. If
nothing is in the way, it explodes at the mark, or where its range ends if that comes
first. Ore counts as an object: a rocket that
strikes a piece destroys it and explodes there.

Rockets may cross screen edges.

## Target hardware
The path is set at launch and stepped as a Bresenham line, using adds only. Each step is
checked, so a fast rocket cannot pass through a quarter.

## Acceptance criteria
- [x] The rocket follows a straight line and needs no steering.
- [x] It explodes at the first thing it strikes, at the mark, or at the end of its range.
- [x] No rocket can be fired without a mark.
- [x] A rocket can be fired at a placed mark while thrusting.
- [x] Moving the ship after launch does not change the path.

## Tests
All directions, near side hits, misses, wrapping, full pool.

## Documentation
Flight and hit rules, in `docs/weapons.md`.

## Notes
The rocket takes the shorter way to the mark, across an edge if need be.

Ore does not exist yet, so a rocket striking it is checked in `ore/ore-pieces.md`.
