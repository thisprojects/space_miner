# Explosions

Status: draft
Depends on: blast, display (framebuffer), foundation (tables)
Estimated size: 150 lines

## Intent
The player sees where a rocket exploded and how far the blast reached.

## Scope
- In: a ring of 16 dots that expands to the blast radius over about 4 updates.
- Out: sparks, line debris, border flash, sound.

## Behaviour
The ring is for show only. Damage is applied once, when the rocket explodes (`blast.md`).

## Target hardware
Each explosion stores its centre, rocket type and age, in a pool of 4. The dot offsets come
from generated tables, one for each ring size. The addresses written are remembered for each
screen buffer and cleared next time, so dots do not use the erase box list. About 2,000 to
4,000 T-states per explosion per update (estimate, not measured).

## Acceptance criteria
- [ ] The ring ends at the radius of the rocket type that exploded.
- [ ] It wraps at the screen edges and never draws in the panel.
- [ ] No dots are left behind in either buffer.

## Tests
Ring positions at each age, wrapping, erasing across buffer swaps, a full pool.

## Documentation
Ring tables and timing, in `docs/weapons.md`.
