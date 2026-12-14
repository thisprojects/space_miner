# Targeting laser

Status: draft
Depends on: ship, display
Estimated size: 250 lines

## Intent
The player marks where a rocket is to go.

## Scope
- In: placing the mark, drawing it and its blast radius.
- Out: rocket flight.

## Behaviour
The player moves a free cursor to place the mark. The mark is a fixed point on the
playfield and does not follow a moving asteroid.

The laser only works while the engine is off. The ship may still be drifting. While the
laser is on, W moves the cursor and does not fire the engine; L switches the laser off.

## Target hardware
A small crosshair, with the selected rocket's blast radius shown as 16 dots from a precalculated table
(proposal: a solid circle of radius 24 would be about 135 line pixels).

## Acceptance criteria
- [ ] The engine cannot fire while the laser is on.
- [ ] The laser works while drifting, including on reserve with no fuel.
- [ ] No rocket can be fired without a mark.
- [ ] The mark stays where it was placed, including while thrusting.
- [ ] A rocket can be fired at a placed mark while thrusting.
- [ ] The blast radius is visible before firing.

## Tests
Placement, wrapping at edges, firing without a mark.

## Documentation
Controls, in `docs/weapons.md`.

## Controls
Keyboard first, with few enough actions to map to a Kempston joystick later. L switches
the laser on, and W, A, S and D then move the cursor. Space fires.

A mark already placed is kept when the ship thrusts, and the player can fire while flying.

## Open questions
- Whether the mark stays after firing. Proposal: yes, until the player moves it.
