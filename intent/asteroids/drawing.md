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
Estimated line pixels per asteroid (to be measured):

| Sections | Pixels |
|---|---|
| 4 | 90 |
| 3 | 105 |
| 2 adjacent | 80 |
| 1 | 55 |

A damaged asteroid with three sections costs more than a whole one. Five of them come to
about 525 pixels, close to the 600 limit once the ship is added.

## Acceptance criteria
- [ ] A full asteroid has no internal lines.
- [ ] Every exposed cut edge is drawn, for all section masks.
- [ ] An asteroid crossing a screen edge appears on both sides.
- [ ] Pixels are included in the live count.

## Tests
Compare framebuffer output with expected lines for each mask; wrapping cases.

## Documentation
Edge rules and measured pixel costs, in `docs/asteroids.md`.
