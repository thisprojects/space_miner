# Ore pieces

Status: draft
Depends on: weapons (blast), display (dots)
Estimated size: 300 lines

## Intent
Broken quarters drop ore that drifts and fades.

## Scope
- In: `ore.asm`: release, update, blast, and rockets striking ore.
- Out: Collecting.

## Target hardware
At most 8 records.

## Acceptance criteria
- [ ] The routine leaves the same record bytes as JavaScript.
- [ ] The same seed gives the same types.

## Tests
Release, lifetime, full pool, rocket strikes.

## Documentation
`docs/spectrum.md`.
