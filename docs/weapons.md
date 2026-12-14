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
- The mark is a cross, longer while the laser is on. 16 dots around it show the blast radius
  (`BLAST_RADIUS`, 12 pixels, from the generated `BLAST_RING` table).

`js/game/laser.js` holds the state and `drawTarget` in `js/platform/render.js` draws it.
Rockets do not exist yet, so Space does nothing.
