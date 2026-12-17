# Keyboard input

Status: done
Depends on: foundation (game loop)
Estimated size: 150 lines

## Intent
The game reads a small set of actions, not keys, so other controls can be added later.

## Scope
- In: actions (up, down, left, right, fire, laser, rocket type, mothership) as bits in one byte, held
  and newly pressed, the key mapping.
- Out: joystick, redefining keys.

## Keys
| Key | Normal | Laser on |
|---|---|---|
| W | Thrust | Cursor up |
| A | Turn left | Cursor left |
| S | Nothing | Cursor down |
| D | Turn right | Cursor right |
| Space | Fire | Fire |
| L | Laser on | Laser off |
| R | Next rocket type (to be removed: the rockets belong to the ship, `weapons/rocket-types.md`) | Next rocket type |
| M | Return to mothership | Return to mothership |

## Target hardware
The input byte is read once per update. On the Spectrum it comes from the keyboard ports.
The prototype's pause and step keys must not clash with these.

## Acceptance criteria
- [x] A held key stays set; a new press is reported once.
- [x] A tap shorter than one update is not lost.
- [x] Game logic sees only the input byte.

## Tests
Held, pressed and tapped keys, several at once.

## Documentation
Keys and actions, in `docs/ship.md`.
