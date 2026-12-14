# Flying the ship

Status: in progress
Depends on: foundation, input, display (shapes)
Estimated size: 300 lines

## Intent
The ship turns and thrusts on the Spectrum: the first playable build.

## Scope
- In: `ship.asm` update; a main loop in `main.asm` that replaces the test pattern.
- Out: Fuel, hull.

## Target hardware
Table lookups and 16-bit adds. The loop is read, update, erase, draw, swap.

## Acceptance criteria
- [x] The routine leaves the same record bytes as JavaScript.
- [ ] The ship can be flown in Fuse at 25 updates a second.

## Tests
Turning, thrust at all 32 angles, drag, speed limit, wrapping. The speed of the loop is
tested; flying it by hand is still to do.

## Documentation
`docs/spectrum.md`.
