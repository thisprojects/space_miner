# Breaking and splitting

Status: draft
Depends on: collision
Estimated size: 200 lines

## Intent
Quarters break off and diagonal pairs drift apart.

## Scope
- In: Damage and separation in `asteroid.asm`.
- Out: What causes it.

## Target hardware
Mask operations and `SPLIT_TABLE`.

## Acceptance criteria
- [ ] The routine leaves the same record bytes as JavaScript.

## Tests
Every mask and hit, full pool.

## Documentation
`docs/spectrum.md`.
