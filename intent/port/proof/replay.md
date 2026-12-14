# Whole game replay

Status: draft
Depends on: all of game-flow
Estimated size: 250 lines

## Intent
Evidence that the two games behave the same, not just their parts.

## Scope
- In: A test that plays recorded inputs through both from one seed and compares every record.
- Out: New features.

## Target hardware
A test-only build reads inputs from memory instead of the keyboard.

## Acceptance criteria
- [ ] After 1,000 updates with rockets, ore and a return, every record byte matches.

## Tests
Two or three recorded games.

## Documentation
`docs/spectrum.md`.
