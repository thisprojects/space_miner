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
  radius (`BLAST_RADIUS`, 12 pixels, from the generated `TARGET_RING` table).
- The cross is red and the ring yellow. Colour is per 8x8 cell, so anything else in those
  cells takes the same colour while the target is over it.
- With the laser off both are hidden. The mark is still kept, and Space fires at it.

`js/game/laser.js` holds the state and `drawTarget` in `js/platform/render.js` draws it.

## Rockets

Space fires at the mark, with the laser on or off. Without a mark nothing happens. Up to 4
can be in flight.

- The rocket flies from the ship in a straight line, the shorter way, across an edge if
  that is shorter. Moving the ship or the mark afterwards does not change it.
- It moves `ROCKET_SPEED` (4) pixels per update, checking every pixel.
- It goes off at the first asteroid quarter in its path, at the mark, or at the end of
  `ROCKET_RANGE` (120 pixels), whichever comes first.
- A diagonal step costs half as much range again, so the range is about the same every way.
- A missing quarter does not stop it.

An exploded rocket stays for one update with `FLAG_EXPLODED`, at the point where it went
off, and `blastRockets` uses that.

A hit is within `ASTEROID_HIT_RADIUS` (14) of an asteroid's centre. `HIT_TABLE`, indexed by
`|dy| * 16 + |dx|`, gives both the answer and the angle that picks the quarter
(`quarterAt` in `js/game/collision.js`).

## Blast

Where a rocket goes off, every quarter whose middle is within `BLAST_RADIUS` (12) breaks, on
every asteroid, including across edges.

- A quarter's middle is `QUARTER_CENTRE_DISTANCE` (9) from the asteroid's centre
  (`QUARTER_CENTRE` table). An edge inside the dotted ring is not enough.
- `BLAST_WIDTH`, by `|dy|`, gives the circle. At most 32 quarters are tested.
- A rocket that strikes a quarter always breaks it, and a neighbour too if it lands near
  where they join.

A ship inside the blast is damaged (`docs/ship.md`). A tough asteroid (`docs/asteroids.md`) is the one
thing a blast does not break: `damageAsteroid` removes nothing from it unless the Tank's plough is the
caller, and `TOUGH_PLINK` is set for the sound.

## Explosion ring

A ring of 16 dots shows where a rocket went off, growing over `EXPLOSION_UPDATES` (4) to the
blast radius: 3, 6, 9, then 12 pixels. It is for show only.

- `js/game/explosion.js` holds up to 4. Each records its centre and age.
- `EXPLOSION_RINGS` has one ring for each age, 32 bytes each. Other rocket types will need
  their own rings and a type in the record.
- The dots are erased like the target's, without boxes.

The Z80 version is `render_explosion`; a ring costs about 10,800 T-states (`docs/spectrum.md`, "The blast and its ring").
