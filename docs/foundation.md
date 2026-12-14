# Foundation

## Records

Every game object is a record in a byte array. `Struct` (`js/game/structs.js`) is a view
of one record: a byte array and a base offset.

| Read | Write | Value |
|---|---|---|
| `u8`, `s8` | `set8` | 1 byte |
| `u16`, `s16` | `set16` | 2 bytes, low byte first |

Writes wrap as they would on the hardware. 8.8 fixed-point values are 16-bit values whose
high byte is the whole part.

## Pools

`Pool` (`js/game/pool.js`) holds a fixed number of records. Create pools at start-up.

- `allocate()` returns a zeroed, active record, or `null` when the pool is full.
- `free(record)` releases it.
- To visit live records, loop over `pool.records` and skip those that are not `active`.

Do not keep a record after freeing it: its slot will be reused.

## Adding a record type

1. Add its offsets and size to `js/game/structs.js`. Offset 0 is always the flags byte.
2. Extend `Struct` with methods for that type, keeping all state in the bytes.
3. Create its pool with the size from `js/game/constants.js`.

```js
export const ORE_TYPE = 1;
export const ORE_SIZE = 8;

class Ore extends Struct {
  get type() { return this.u8(ORE_TYPE); }
}

const ore = new Pool(Ore, MAX_ORE, ORE_SIZE);
```

The Z80 tree will use the same names as `EQU` offsets when it is started.
