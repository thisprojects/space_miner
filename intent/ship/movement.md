# Ship movement

Status: draft
Depends on: input, foundation (structs, tables), display (lines, erasing)
Estimated size: 300 lines

## Intent
The player can turn, thrust and drift around the wrapping playfield.

## Scope
- In: ship record, turning, thrust, drag, speed limit, wrapping, ship shape and drawing.
- Out: fuel (`fuel.md`), collisions (`damage.md`), weapons.

## Target hardware
Position and velocity are 8.8 fixed point. Thrust comes from the sine table. Drag takes a
shifted fraction of the velocity away each update, so no multiply is needed. The shape is a
generated table for all 32 angles, about 16 pixels long (proposal).

## Acceptance criteria
- [ ] A full turn takes 32 updates.
- [ ] Without thrust the ship slows gently and comes to a complete stop.
- [ ] Drag behaves the same in every direction, including small negative speeds.
- [ ] Position wraps at all four edges, and speed never exceeds the limit.

## Tests
Turning, thrust at each angle, drag to zero in both signs, speed limit, wrapping.

## Documentation
Handling constants and how to tune them, in `docs/ship.md`.
