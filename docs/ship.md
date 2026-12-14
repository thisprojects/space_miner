# Ship

## Input

Keys are turned into two bytes once per update. Game code reads only these.

| Byte | Meaning |
|---|---|
| `INPUT_HELD` | Actions down during this update |
| `INPUT_PRESSED` | Actions that went down since the last update |

`js/game/input.js` defines the bits; `js/platform/input.js` fills them from the keyboard.

| Key | Action bit | Normal | Laser on |
|---|---|---|---|
| W | `ACTION_UP` | Thrust | Cursor up |
| A | `ACTION_LEFT` | Turn left | Cursor left |
| S | `ACTION_DOWN` | Nothing | Cursor down |
| D | `ACTION_RIGHT` | Turn right | Cursor right |
| Space | `ACTION_FIRE` | Fire | Fire |
| L | `ACTION_LASER` | Laser on | Laser off |
| R | `ACTION_ROCKET_TYPE` | Next rocket type | Next rocket type |
| M | `ACTION_MOTHERSHIP` | Return to mothership | Return to mothership |

What each action does is decided by the features that read it.

- A tap shorter than one update counts as held and pressed for one update.
- A held key is pressed once; auto-repeat adds nothing.
- All keys are released when the window loses focus.
- Keys with Ctrl, Alt or Command are left to the browser.
- Keys tapped while paused arrive with the next update.

P (pause), full stop (step) and O (overload test) are development keys, not actions.
