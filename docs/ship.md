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

## Movement

`js/game/ship.js`. The record is described by the `SHIP_` offsets in `js/game/structs.js`.
Position and speed are 8.8 fixed point, so speeds are in 256ths of a pixel per update.

Each update:

1. A or D turns one angle step (32 to a turn, about 1.3 seconds).
2. W adds thrust: the sine table value shifted down by `SHIP_THRUST_SHIFT`.
3. Without thrust, drag takes `speed >> SHIP_DRAG_SHIFT` off each axis, and at least 1.
4. Each axis is limited to `SHIP_MAX_SPEED`. Diagonal speed can therefore reach about 1.4
   times the straight-line limit.
5. The ship moves, wrapping at 256 across and 160 down.

| Constant | Value | Effect of raising it |
|---|---|---|
| `SHIP_MAX_SPEED` | 512 (2 pixels per update) | Faster top speed |
| `SHIP_THRUST_SHIFT` | 2 | Weaker thrust |
| `SHIP_DRAG_SHIFT` | 6 | Longer drift |

The constants are in `js/game/constants.js` and `z80/game/constants.asm`; change both.

The outline is `SHIP_SHAPE`, a generated table of 5 vertices at each of the 32 angles.
`js/platform/render.js` draws it and notes its erase box.

## Fuel

| Constant | Value | Meaning |
|---|---|---|
| `FUEL_MAX` | 1280 | A full tank, held as 16 bits in the ship record |
| `FUEL_THRUST_USE` | 1 | Used in each update of thrust, so a tank gives 51 seconds |
| `FUEL_BAR_SHIFT` | 4 | The panel bar is the fuel, rounded up, shifted right by this |

Only thrust uses fuel. At zero the ship is on its reserve: the engine does nothing, but it
goes on drifting and can turn, target and fire. Refuelling comes with the mothership
(`intent/game-flow/`).

## Hull

| Constant | Value | Meaning |
|---|---|---|
| `HULL_MAX` | 80 | A full hull, one step to a pixel of the panel bar |
| `COLLISION_DAMAGE` | 20 | Flying into an asteroid: the fourth destroys the ship |
| `BLAST_DAMAGE` | 27 | Being inside a rocket blast: the third destroys it |
| `SAFE_UPDATES` | 25 | One second after a collision in which there can be no other |

- A collision is the ship's centre, nose or a tail corner inside a quarter. That quarter
  breaks off and drops no ore. The ship's movement is not changed.
- A blast damages the ship if its centre is within `BLAST_RADIUS` of where the rocket went
  off. Each rocket counts once, even during the safe time.
- Each hit, from either, also loses one of each ore type aboard (`Cargo.loseOne`), so the
  panel's ore counts go back up. A count of none stays at none. Delivered ore is safe.
- At zero the ship is destroyed: it is no longer drawn and cannot move, aim, fire or collect.
  The game is then over, and nothing aboard is delivered. Game over is `intent/game-flow/game-over.md`.

The code is in `js/game/damage.js`.

A collision also shows: 8 short streaks fly from the ship for `DEBRIS_UPDATES` (10), from the
generated `DEBRIS` table (`js/game/debris.js`), and the ship flashes red until it can be hit
again. The colour is by 8x8 cell, so anything close to the ship flashes with it. Blasts show
neither.
