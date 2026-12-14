# Movement, decimal digits and shared checks

Status: draft
Depends on: record-tests
Estimated size: 250 lines

## Intent
The small routines many features call.

## Scope
- In: `motion.asm` (move and wrap, signed shift towards zero) and `bcd.asm` (next, add, subtract).
- Out: Anything that uses them.

## Target hardware
8.8 adds and `DAA`. No multiply or divide.

## Acceptance criteria
- [ ] The routine leaves the same record bytes as JavaScript.
- [ ] Digits stop at their limits as in JavaScript.

## Tests
Each edge wrap, negative shifts, every digit carry and borrow.

## Documentation
`docs/spectrum.md`.
