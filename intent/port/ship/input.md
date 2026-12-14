# Keyboard input

Status: in progress
Depends on: record-tests
Estimated size: 200 lines

## Intent
The keys become the same action bits as in the browser.

## Scope
- In: `platform/input.asm`: held and newly pressed actions.
- Out: Joystick.

## Target hardware
Reads port `0xFE` half rows for W A S D, Space, L, R and M.

## Acceptance criteria
- [x] Each key sets its action and no other.
- [x] "Pressed" lasts one update.

## Tests
The mapping from half row bits, fed in by the test. A check of real keys by hand: still to do, with the letters on the test pattern.

## Documentation
`docs/spectrum.md`.
