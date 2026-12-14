# Ore

## Pieces

Each quarter a blast breaks off releases one piece, from the middle of where it was. A
quarter lost to a collision will release none.

| Type | Shape |
|---|---|
| 0 | Diamond, 5 pixels across |
| 1 | Small hollow square, 3 pixels across |
| 2 | Diagonal cross |
| 3 | Triangle |

- A piece drifts slowly in a random direction, wraps at the edges, and disappears after
  `ORE_LIFETIME` updates (250, or 10 seconds).
- There are at most 8. With the pool full, a broken quarter releases nothing.
- A rocket that comes within `ORE_RADIUS` (2) of a piece goes off there.
- A blast destroys the loose pieces within `BLAST_RADIUS`, before it releases new ones.

Pieces cannot be collected yet (`intent/ore/collection.md`).

## Record

16 bytes (`ORE_` offsets in `js/game/structs.js`): flags, x, y, dx, dy as for an asteroid,
then type at 9 and the updates left at 10. Code is in `js/game/ore.js`.

## Drawing

8 dots from the generated `ORE_SHAPE` table, erased with one box of radius 2. No line pixels.
The Z80 drawing is not written.
