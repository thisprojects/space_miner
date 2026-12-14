# Asteroids: section overview

Design shared by the feature intents in this folder.

## Design
- A full asteroid is four quarter sections, about 32 pixels wide.
- It is a white outline on black. Edges between joined sections are not drawn.
- A rocket blast destroys every quarter within its radius. Each drops one piece of ore, and
  the newly exposed edges are drawn.
- Two diagonally opposite quarters separate into two single-section asteroids.
- A single section is destroyed by one hit.
- A new wave arrives when the screen is clear (`game-flow/waves.md`).
- Asteroids rotate slowly as they drift.
- Quarters use about four jagged outlines. Their cut edges are straight and identical in
  length, so any quarter fits any other.

## Build order
1. `shapes.md`
2. `movement.md`
3. `drawing.md`
4. `damage.md`

Rocket hit detection, including which quarter was hit, belongs in `weapons/`. Ore belongs
in `ore/`. Wave design belongs in `game-flow/`.
