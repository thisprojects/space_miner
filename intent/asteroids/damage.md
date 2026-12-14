# Asteroid damage and separation

Status: done
Depends on: movement, drawing, ore (release)
Estimated size: 300 lines

## Intent
A blast or collision chips off quarters. Each quarter shot off releases one piece of ore.

## Scope
- In: remove a given section, release one ore (not for a collision with the ship), separate diagonal pairs, free empty records.
- Out: hit detection (`weapons/`), ore behaviour (`ore/`), score.

## Target hardware
Mask operations and a small table indexed by the 4-bit mask. Nothing runs per update.

Separation needs one free record. One full asteroid can never use more than two, so waves
of up to three cannot fill the pool of 8. If the pool is full, the pair stays joined.

A single section left by separation still rotates about the old centre, which may look like
a wobble. Proposal: try it, and move the centre to the section only if it looks wrong.

## Acceptance criteria
- [x] Each section named is removed, and reported to the caller.
- [x] A diagonal pair becomes two asteroids drifting apart.
- [x] Removing the last section frees the record.

## Tests
Every mask and hit position, including the full pool case.

## Documentation
State changes by mask, in `docs/asteroids.md`.

## Notes
Ore does not exist yet, so releasing it is in `ore/ore-pieces.md`. Releasing nothing for a
collision is in `ship/damage.md`.
