# Weapons

## Targeting laser

| Key | With the laser on |
|---|---|
| L | Switches the laser on or off |
| W A S D | Move the cursor, `LASER_SPEED` pixels per update |

- The first time, the cursor appears about 63 pixels ahead of the ship.
- The cursor is the mark. It stays where it is left, and using L again resumes from there.
- The cursor wraps at the edges of the playfield.
- With the laser on the ship cannot turn or thrust. It goes on drifting.
- While the laser is on, the mark is shown as a cross, with 8 dots around it for the blast
  radius of the ship flown (every second dot of its ring in `BLAST_RINGS`; the Scout's is 12 pixels).
- The cross is red and the ring yellow. Colour is per 8x8 cell, so anything else in those
  cells takes the same colour while the target is over it.
- With the laser off both are hidden. The mark is still kept, and Space fires at it.

`js/game/laser.js` holds the state and `drawTarget` in `js/platform/render.js` draws it.

## Rockets

Space fires at the mark, with the laser on or off. Without a mark nothing happens. Up to 2
(`MAX_ROCKETS`) can be in flight.

- The rocket flies from the ship in a straight line, the shorter way, across an edge if
  that is shorter. Moving the ship or the mark afterwards does not change it.
- It moves its ship's speed in pixels per update (the Scout's is `ROCKET_SPEED`, 4), checking every
  pixel.
- It goes off at the first asteroid quarter in its path, at the mark, or at the end of its ship's
  range (the Scout's is `ROCKET_RANGE`, 90 pixels), whichever comes first.
- A diagonal step costs half as much range again, so the range is about the same every way.
- A missing quarter does not stop it.

An exploded rocket stays for one update with `FLAG_EXPLODED`, at the point where it went
off, and `blastRockets` uses that.

A hit is within `ASTEROID_HIT_RADIUS` (14) of an asteroid's centre. `HIT_TABLE`, indexed by
`|dy| * 16 + |dx|`, gives both the answer and the angle that picks the quarter
(`quarterAt` in `js/game/collision.js`).

## Turrets

`js/game/turret.js` and `z80/game/turret.asm` (`intent/enemies/turrets.md`); a pool of 2. Every zone has them (from level 3, or from level 1 in the last three) ("Zone turrets", `docs/game-flow.md`, which also has the level goal of the last three zones); in the browser, **T** also puts one in, with 2 hits, range 80 and 3 seconds.
A turret does not move, and sits on a grid (`x = 6 + 8n`, `y` 6 to 153): a place off it is moved onto it. It has hit points,
a range, a time between shots and a timer, the first three from its zone (the table in `docs/game-flow.md`). When the timer
is at nothing and the ship is within range across and down (the shorter way round), it fires a homing rocket and sets the
timer to its time between shots plus 0 to 31 updates at random. With the ship out of range, or two enemy rockets in flight,
it waits and fires as soon as it can. The first shot is a full interval after it arrives. A player's rocket goes off on a
turret within 6 pixels, and each rocket that strikes it or has it
in its blast takes one hit (an armoured one only from a blast of size 2 or more: `TURRET_PIERCE`); at none it is gone, in a ring. It pays no credits. Flying into one (within 12 pixels) costs what a
crash into an asteroid does, for every ship, and leaves the turret whole. Asteroids pass over it. It is drawn in red: a
diamond, and one dot for the barrel in the quarter of the circle where the ship is. A relaunch or a new game clears them;
those not destroyed arrive again (`docs/game-flow.md`, "Zone turrets").

## Each ship's rocket

Rockets belong to the ship (`intent/weapons/rocket-types.md`): `Fleet.rocketSpeed`, `rocketRange` and
`blastSize` (in `js/game/shiptype.js`), from the type's figures and the munitions factory's notches.
A swap happens only at the mothership, where nothing is in flight, so every rocket in the air uses the
current figures: `updateRockets`, `blastRockets`, `blastShip` and `updateExplosions` are passed them.

| | Scout | Hauler | Tank | Fighter |
|---|---|---|---|---|
| Speed, pixels an update | 4 | 4 | 3 | 6 |
| Range, pixels (127 is the most a byte of fuel allows) | 90 | 90 | 60 | 127 |
| Blast size (radius in pixels) | 1 (12) | 1 (12) | 0 (9) | 2 (15) |

**The munitions factory** adds a notch for every third level built in all (0 to 18), in `MUNITIONS_STEPS`:
levels 3 and 6 add 1 to the speed, 9, 12 and 15 add 10, 20 and 30 to the range, and 18 adds 1 to the
blast size. Speed stops at 7, range at 127 and blast size at 3, so the Scout ends at 6, 120 and size 2
and the Fighter at 7, 127 and size 3, and the Fighter is ahead of every other ship in all three at
every notch. `Game.armRockets` sets the notches when a game or level starts and on launch.

**Blast sizes** 0 to 3 have radii 9, 12, 15 and 18 (`BLAST_RADII`); `BLAST_WIDTHS` has a row of
widths for each (at `BLAST_WIDTH_AT`). The explosion draws the rings of `BLAST_RINGS` (6, each 3
pixels wider than the last) and a blast of size k shows k + 3 of them. The Z80 has the same tables and
the same figures (`docs/spectrum.md`, "Ship rockets and the munitions factory"); the old `BLAST_WIDTH`, `EXPLOSION_RINGS` and
`TARGET_RING` are kept in the browser's tables only, for the test that the new ones reproduce them.

## Blast

Where a rocket goes off, every quarter whose middle is within the blast's radius (the Scout's is
`BLAST_RADIUS`, 12) breaks, on every asteroid, including across edges.

- A quarter's middle is `QUARTER_CENTRE_DISTANCE` (9) from the asteroid's centre
  (`QUARTER_CENTRE` table). An edge inside the dotted ring is not enough.
- `BLAST_WIDTHS`, by size and then `|dy|`, gives the circle (size 1 is the old `BLAST_WIDTH`). At most 32 quarters are tested.
- A rocket that strikes a quarter always breaks it, and a neighbour too if it lands near
  where they join.

A ship inside the blast is damaged (`docs/ship.md`). A tough asteroid (`docs/asteroids.md`) is the one
thing a blast does not break: `damageAsteroid` removes nothing from it unless the Tank's plough is the
caller, and `TOUGH_PLINK` is set for the sound.

## Explosion ring

A ring of 16 dots shows where a rocket went off, growing over `EXPLOSION_UPDATES` (4) to the
blast radius: 3, 6, 9, then 12 pixels. It is for show only.

- `js/game/explosion.js` holds up to 4. Each records its centre and age.
- `BLAST_RINGS` has one ring for each age, 32 bytes each, 6 in all, so a bigger blast shows more of
  them (the Z80 uses it too).
- The dots are erased like the target's, without boxes.

The Z80 version is `render_explosion`; a ring costs about 10,800 T-states (`docs/spectrum.md`, "The blast and its ring").

## Enemy homing rockets

A turret's rocket (`js/game/enemyrocket.js`, `intent/enemies/homing-rockets.md`). Built in the
browser and on the Spectrum (`docs/spectrum.md`, "Enemy homing rockets"). Turrets fire them (above).

- A pool of `MAX_ENEMY_ROCKETS` (2), 16 bytes each: position and velocity as ore (8.8), an angle 0 to 31,
  updates of life left (`ENEMY_ROCKET_LIFE`, 100) and updates until it may turn.
- `aimAt(x, y, x2, y2)` gives the angle to a point, the shorter way round the screen, from the signs of dx
  and dy and four shift thresholds on the smaller side against the larger (about 1/8, 5/16, 1/2 and 13/16).
  No multiply, divide or table. It is within a step (11 degrees) of the true angle once the target is 8
  pixels or more away; closer, the shifts lose bits.
- Every `ENEMY_TURN_EVERY` (3) updates it turns one step towards the ship, then its velocity is 3 times
  `SIN_TABLE` (a shift and an add): about 1.5 pixels an update. The ship's top speed is 2 on each axis, so
  it can be outrun. It cannot corner as the ship does, so it can be dodged.
- On the ship it takes `ENEMY_ROCKET_DAMAGE` (16, five hits for a full hull) and one of each ore (`harm`,
  as a collision). On an asteroid it breaks the quarter it strikes, with no ore (a tough one stays whole).
  It flies over ore and over the other rocket. Either way it ends in a flash, a plus of five dots, for one
  update, not a blast ring; running out of life ends it without one.
- Drawn as two dots (the head, and one behind it by the high byte of its velocity), red. The sound of a hit on
  the ship is the one the hull dropping already makes.
