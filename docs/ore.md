# Ore

## Pieces

Each quarter a blast breaks off releases one piece, from the middle of where it was. A
quarter lost to a collision releases none, except every other one the Tank's plough breaks.

| Type | Shape |
|---|---|
| 0 | Diamond, 5 pixels across |
| 1 | Small hollow square, 3 pixels across |
| 2 | Diagonal cross |
| 3 | Triangle |

- A piece drifts slowly in a random direction, wraps at the edges, and disappears after
  its life, which is the zone's (250 updates, or 10 seconds, in most; `docs/game-flow.md`, "Zone parameters").
- There are at most 8. With the pool full, a broken quarter releases nothing.
- A rocket that comes within `ORE_RADIUS` (2) of a piece goes off there.
- A blast destroys the loose pieces within `BLAST_RADIUS`, before it releases new ones.

## Collecting

Flying within `ORE_COLLECT_RADIUS` (7) of a piece, across and down, picks it up. There is no
limit to how much the ship can carry.

`Cargo` in `js/game/ore.js` has a count for each type: 4 packed decimal digits in 2 bytes,
stopping at 9999, so the panel can show it without dividing. `clear()` empties it, for when
the ship is destroyed. Delivery and credits are the mothership's (`docs/game-flow.md`).

## Record

16 bytes (`ORE_` offsets in `js/game/structs.js`): flags, x, y, dx, dy as for an asteroid,
then type at 9 and the updates left at 10. Code is in `js/game/ore.js`.

## Drawing

8 dots from the generated `ORE_SHAPE` table, erased with one box of radius 2. No line pixels. The
Spectrum draws the same dots from a ready-shifted bitmap (`ORE_SPRITE`).
The Z80 version is `render_ore` (`docs/spectrum.md`, "Ore").
