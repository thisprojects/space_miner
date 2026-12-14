# Hull damage

Status: draft
Depends on: ship (movement), asteroids, display (status panel)
Estimated size: 250 lines

## Intent
Collisions and rocket blasts wear down the hull, giving a reason to return.

## Scope
- In: hull value, damage from asteroids and blasts, destruction, hull shown in the panel.
- Out: repair (`game-flow/`), shield modules (`modules.md`).

## Collisions
The quarter of the asteroid that was hit breaks off without dropping ore, so ramming is
not a way to mine. Losing the ship ends the game.

## Target hardware
One byte of hull. At most 8 box checks per update.

## Acceptance criteria
- [ ] One collision damages the ship once, not on every update it overlaps.
- [ ] A collision breaks off the quarter and releases no ore.
- [ ] A ship inside a rocket blast is damaged once.
- [ ] At zero hull the ship is destroyed and carried ore is lost (`Cargo.clear`).

## Tests
Each damage source, repeated overlap, destruction.

## Documentation
Damage amounts, in `docs/ship.md`.

## Open questions
Damage amounts, and whether a collision changes how the ship moves.
