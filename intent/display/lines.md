# Line drawing

Status: draft
Depends on: framebuffer
Estimated size: 300 lines

## Intent
The one line routine used by every shape, matching the Z80 algorithm.

## Scope
- In: integer Bresenham lines, wrapping at the playfield edges, drawing a shape from a
  vertex table around a centre.
- Out: clipping, dotted or thick lines.

## Target hardware
Adds and compares only. X wraps naturally as a byte; Y needs a compare to wrap at 160.
This is the most time-critical routine in the game and sets the real pixel budget, so
timing it in Z80 early is worthwhile (`spectrum/`).

## Acceptance criteria
- [ ] Lines in all directions include both end points.
- [ ] A shape crossing an edge continues on the opposite side.
- [ ] Nothing is ever drawn in the panel.

## Tests
Exact pixels for each octant, single points, wrapping on all four edges.

## Documentation
Algorithm and coordinate rules, in `docs/display.md`.
