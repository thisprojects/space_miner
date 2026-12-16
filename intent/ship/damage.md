# Hull damage

Status: done
Depends on: ship (movement), asteroids, display (status panel)
Estimated size: 250 lines

## Intent
Collisions and rocket blasts wear down the hull, giving a reason to return.

## Scope
- In: hull value, damage from asteroids and blasts, destruction, hull shown in the panel.
- Out: repair (`game-flow/`), the ship types' tougher hull (`types.md`).

## Collisions
The quarter of the asteroid that was hit breaks off without dropping ore, so ramming is
not a way to mine. Losing the ship ends the game.

## Target hardware
One byte of hull. At most 8 box checks per update.

## Acceptance criteria
- [x] One collision damages the ship once, not on every update it overlaps.
- [x] A collision breaks off the quarter and releases no ore.
- [x] A ship inside a rocket blast is damaged once.
- [x] Each hit loses one of each ore type aboard (`Cargo.loseOne`).
- [x] At zero hull the ship is destroyed.

## Tests
Each damage source, repeated overlap, destruction.

## Documentation
Damage amounts, in `docs/ship.md`.

## Decisions
A full hull takes 4 collisions or 3 blasts. A collision does not change how the ship moves.
