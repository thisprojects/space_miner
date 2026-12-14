# Table generator

Status: draft
Depends on: project-setup
Estimated size: 250 lines

## Intent
One script produces identical lookup tables for JavaScript and Z80.

## Scope
- In: the generator, a 32-step sine table as its first output.
- Out: asteroid shapes (`asteroids/shapes.md` adds them).

## Target hardware
Tables are signed bytes. The script may use floating point, because it does not run in
the game.

## Acceptance criteria
- [ ] One command writes both the JavaScript and Z80 files.
- [ ] Running it twice gives identical output.
- [ ] Output files are marked as generated.

## Tests
JavaScript and Z80 files hold the same values; committed files match the generator.

## Documentation
How to add a table, in `docs/foundation.md`.
