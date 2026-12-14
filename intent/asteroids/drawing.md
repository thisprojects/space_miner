# Asteroid drawing

Status: done
Depends on: display (line drawing, erasing, pixel count), shapes, movement
Estimated size: 250 lines

## Intent
Draw each asteroid so that its joined sections look like one rock.

## Scope
- In: outline of each present section; a cut edge only where the neighbouring section is
  missing; wrapping across screen edges.
- Out: filling, dotted seams.

## Target hardware
Average line pixels per asteroid:

| Sections | Pixels |
|---|---|
| 4 | 91 |
| 3 | 99 |
| 2 adjacent | 76 |
| 1 | 54 |

Three whole asteroids and the ship come to about 320 pixels.

## Acceptance criteria
- [x] A full asteroid has no internal lines.
- [x] Every exposed cut edge is drawn, for all section masks.
- [x] An asteroid crossing a screen edge appears on both sides.
- [x] Pixels are included in the live count.

## Tests
Compare framebuffer output with expected lines for each mask; wrapping cases.

## Documentation
Edge rules and measured pixel costs, in `docs/asteroids.md`.
