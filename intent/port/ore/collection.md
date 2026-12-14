# Collecting ore

Status: draft
Depends on: pieces, display (panel)
Estimated size: 150 lines

## Intent
Flying into ore counts down the panel's ore row.

## Scope
- In: The cargo record and collection.
- Out: Delivery.

## Target hardware
Decimal counts with `DAA`.

## Acceptance criteria
- [ ] The routine leaves the same record bytes as JavaScript.

## Tests
Hits and near misses, across edges.

## Documentation
`docs/spectrum.md`.
