# The status panel

Status: draft
Depends on: text
Estimated size: 300 lines

## Intent
The four panel rows, redrawn only when a value changes.

## Scope
- In: `panel.asm`: colours, labels, bars, icons and changed fields, for both screens.
- Out: What changes the values.

## Target hardware
Each screen remembers what it shows. Comparing 17 fields must be cheap when nothing changes.

## Acceptance criteria
- [ ] The panel matches JavaScript, colours included.
- [ ] The cost of an unchanged panel is measured.

## Tests
First draw, one change reaching both screens, bar ends.

## Documentation
`docs/spectrum.md`.
