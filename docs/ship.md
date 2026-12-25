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
| R | `ACTION_ROCKET_TYPE` | Nothing: read, but no longer used | Nothing |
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

1. A or D turns: the ship's turning, in quarter steps, is added to a byte (`SHIP_TURN`) and a step is
   made for each 4 (the Scout turns a step an update: 32 to a turn, about 1.3 seconds). Both keys
   together turn nothing.
2. W adds thrust: the ship's thrust table at the angle (the sine table shifted down by
   `SHIP_THRUST_SHIFT`, for the Scout).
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

The outline is `SHIP_SHAPE`, a generated table of 9 vertices (8 and the nose again) at each of the 32 angles.
`js/platform/render.js` draws it and notes its erase box.

## The ships

`js/game/shiptype.js` holds the **fleet**: the ships owned (a bit each, `FLEET_OWNED`), the one
flown (`FLEET_SHIP`) and its figures. The four are numbered `SHIP_SCOUT`, `SHIP_HAULER`,
`SHIP_TANK` and `SHIP_FIGHTER` (the same numbers as the bits of `BUILD_SALE`).

| | Scout | Hauler | Tank | Fighter |
|---|---|---|---|---|
| Turning, quarter steps an update | 4 | 3 | 2 | 6 |
| Thrust, times the Scout's | 1 | 3/4 | 5/16 | 1 1/2 |
| Fuel burned in an update of thrust, in halves | 2 | 1 | 3 | 4 |
| Ore picked up within, pixels | 7 | 16 | 7 | 7 |
| Rocket: speed, range, blast size | 4, 90, 1 | 4, 90, 1 | 3, 60, 0 | 6, 127, 2 |

**The shapes** (nose up; `SHIP_POINTS` in `tools/tables.js`, drawn from the reference pictures in straight lines):

| Ship | Points |
|---|---|
| Scout, a swept-wing jet | (0,-9) (8,5) (3,3) (2,8) (0,6) (-2,8) (-3,3) (-8,5) |
| Hauler, a bulky freighter | (0,-9) (4,-4) (9,3) (4,9) (0,7) (-4,9) (-9,3) (-4,-4) |
| Tank, a flat plough front | (-4,-7) (4,-7) (9,3) (5,8) (-5,8) (-9,3), the last twice |
| Fighter, a modern jet | (0,-9) (2,-4) (8,6) (5,9) (0,7) (-5,9) (-8,6) (-2,-4) |

A ship is about 52 to 63 line pixels an update (it was about 40). The shapes do not change how a ship plays except that its hit
vertices moved a pixel or two. `ship-preview.html` shows them side by side with the old ones.

The rocket's figures and the munitions factory are in `docs/weapons.md`. The Scout's figures are exactly the constants above, so it plays as it always did. Figures and
outlines are rows of `SHIP_TYPE_TABLE` (43 bytes each: turning, burn, reach, 32 thrust values, the plough flag, the rocket's speed, range and blast size, and 4 hit vertices)
and `SHIP_OUTLINES` (576 bytes each), written by `tools/tables.js`, which holds the shapes and
factors. Loading a ship (`Fleet.load`) copies its figures into the record and its outline over
`SHIP_SHAPE`, so drawing, erasing and collision read the ship flown and know nothing of types.
Every outline has 9 points: 8 and the nose again, the nose first, all within `SHIP_RADIUS`. The Tank has 6 points and repeats its last point twice, so that every ship's outline is the same size.
`Fleet.fly` loads only an owned ship; swapping touches no fuel, hull, cargo or credits. A new
game owns the Scout alone. To add a ship: a row in the figures and shapes of `tools/tables.js`,
`SHIP_TYPES` one higher, and a number for it in the constants.

The fleet is on the Spectrum (`z80/game/shiptype.asm`, `docs/spectrum.md`): the four ships' figures and
outlines are in `ship-tables.asm` in the high block, and turning, thrust, fuel burn and ore reach read the
ship flown. The plough is on it too (`damage.asm`, `docs/spectrum.md`); so are the rocket's figures
(`docs/weapons.md`); so is the ships page, where they are bought and flown (`docs/spectrum.md`).

## Fuel

| Constant | Value | Meaning |
|---|---|---|
| `FUEL_MAX` | 1280 | A full tank, held as 16 bits in the ship record |
| `FUEL_THRUST_USE` | 1 | Used by the Scout in each update of thrust, so a tank gives 51 seconds; other ships burn more or less (above) |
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

- A collision is the ship's centre, or one of its four **hit vertices** (`FLEET_HULL`, kept in each ship's row
  of `SHIP_TYPE_TABLE`: the nose and the wing tips for the Scout, Hauler and Fighter, with a vertex repeated to
  fill four; the Tank's shoulders and rear corners), inside a quarter. That quarter
  breaks off and drops no ore (but see the plough, below). The ship's movement is not changed.
- A blast damages the ship if its centre is within `BLAST_RADIUS` of where the rocket went
  off. Each rocket counts once, even during the safe time.
- Each hit, from either, also loses one of each ore type aboard (`Cargo.loseOne`), so the
  panel's ore counts go back up. A count of none stays at none. Delivered ore is safe.
- At zero the ship is destroyed: it is no longer drawn and cannot move, aim, fire or collect.
  The game is then over, and nothing aboard is delivered. Game over is `intent/game-flow/game-over.md`.

### The Tank's plough

The Tank's outline has a flat front: its two front corners (vertices 0 and 1, `damage_plough_front`) are the plough, and
the shoulders and rear corners (vertices 2 to 5) and the middle are its body. A quarter touched by a front corner alone
breaks off and costs nothing: no hull damage, no ore lost, no safe time, no debris, so
the Tank ploughs on through the next quarter. Every other ploughed quarter (the first included)
drops a piece of ore from its middle, as a rocket's blast does; a crash drops none.
A quarter touched by the body is an ordinary
collision (from the side, from behind, or when the plough and the body touch at once). **Rocket
blasts hurt the Tank in full from every direction:** the blast test is a distance and knows nothing
of facing. The ship type's plough flag (`FLEET_PLOUGH`) turns this on; `FLEET_PLOUGHED` is 1 for
an update in which the plough broke a quarter, which sounds `PLOUGH`. `intent/ship/plough.md`.

The code is in `js/game/damage.js`.

A collision also shows: 8 short streaks fly from the ship for `DEBRIS_UPDATES` (10), from the
generated `DEBRIS` table (`js/game/debris.js`), and the ship flashes red until it can be hit
again. The colour is by 8x8 cell, so anything close to the ship flashes with it. Blasts show
neither.
