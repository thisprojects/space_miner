# Ore pieces

Status: draft
Depends on: foundation (pools, random numbers), display
Estimated size: 250 lines

## Intent
Ore drops from asteroids, drifts, and shows its type by its shape.

## Scope
- In: ore records, pool of 8, random type on release, drift, wrap, a lifetime, four tiny shapes.
- Out: collection, delivery.

## Target hardware
Type is 2 random bits. The lifetime is a countdown set from the constant `ORE_LIFETIME`
(proposal: about 10 seconds). Each shape is a few pixels, copied or plotted, not rotated.

## Acceptance criteria
- [ ] All four types can be told apart at actual size.
- [ ] A rocket that strikes a piece destroys it and explodes there.
- [ ] Each quarter shot off an asteroid releases one piece.
- [ ] A blast destroys loose ore within its radius, but not the ore it has just released.
- [ ] Release into a full pool does nothing.
- [ ] A piece disappears after `ORE_LIFETIME` updates.

## Tests
Type spread for fixed seeds, wrapping, full pool.

## Documentation
Record and shapes, in `docs/ore.md`.
