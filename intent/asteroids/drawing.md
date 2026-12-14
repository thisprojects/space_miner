# Asteroid drawing

Status: draft
Depends on: display (line drawing, erasing, pixel count), shapes, movement
Estimated size: 250 lines

## Intent
Draw each asteroid so that its joined sections look like one rock.

## Scope
- In: outline of each present section; a cut edge only where the neighbouring section is
  missing; wrapping across screen edges.
- Out: filling, dotted seams.

## Target hardware
Line pixels per asteroid, from the generated shapes (a quarter edge is about 27, a cut edge
12 to 17 depending on angle):

| Sections | Pixels |
|---|---|
| 4 | 106 |
| 3 | 110 |
| 2 adjacent | 83 |
| 1 | 56 |

A damaged asteroid with three sections costs a little more than a whole one. Four of them
come to about 440 pixels, or about 485 with the ship.

## Acceptance criteria
- [ ] A full asteroid has no internal lines.
- [ ] Every exposed cut edge is drawn, for all section masks.
- [ ] An asteroid crossing a screen edge appears on both sides.
- [ ] Pixels are included in the live count.

## Tests
Compare framebuffer output with expected lines for each mask; wrapping cases.

## Documentation
Edge rules and measured pixel costs, in `docs/asteroids.md`.
