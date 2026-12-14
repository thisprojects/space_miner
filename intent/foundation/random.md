# Random numbers and seed control

Status: draft
Depends on: project-setup
Estimated size: 150 lines

## Intent
A repeatable 16-bit generator, with a seed the developer can choose.

## Scope
- In: the generator, seeding, choosing the seed in the prototype (for example in the URL).
- Out: input record and replay.

## Target hardware
Shifts and XOR only (a 16-bit xorshift is the proposal). State is 2 bytes.

## Acceptance criteria
- [ ] The same seed gives the same sequence.
- [ ] A zero seed is replaced, so the generator cannot stick.

## Tests
Fixed expected values, to compare with Z80 later; full period.

## Documentation
Algorithm and seed control, in `docs/foundation.md`.
