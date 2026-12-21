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

The Z80 tree uses the same names as `EQU` offsets (`z80/game/structs.asm`).

## Random numbers

`Random` (`js/game/random.js`) is a 16-bit xorshift with 2 bytes of state. Each step is:

```
x ^= x << 7
x ^= x >> 9
x ^= x << 8
```

`next16()` returns 1 to 65535 and repeats after 65535 calls. It never returns 0, so a
masked result is very slightly less likely to be zero. A seed of 0 is replaced by 1.

### Choosing the seed

Add `?seed=1234` (0 to 65535) to the page address. Without it a seed is taken from the
clock. The page shows the seed in use, so a game can be repeated.

### Testing shortcut

`?cheat=1` (`js/platform/cheat.js`, `intent/foundation/cheat.md`) starts each new game with every
zone open, every ship on sale, 999,999 credits and 9,999 of each ore in stock, and the page says
CHEAT. It is the page's doing alone: the game's rules and the Spectrum do not know of it. It combines
with the seed: `?seed=1234&cheat=1`.

## Lookup tables

`tools/tables.js` writes `js/game/tables.js` and `z80/game/tables.asm` with the same signed
byte values. Commit both, and never edit them by hand.

```sh
node tools/tables.js
```

To add a table, add an entry (`name`, `comment`, `values`) to `TABLES` in the script, run it
and commit the output. A test fails if the committed files do not match the script.

### Sine table and angles

`SIN_TABLE` has 32 entries, with 127 standing for 1.0. Angle 0 points up the screen and
angles increase clockwise, so a direction is:

```
dx =  SIN_TABLE[angle]
dy = -SIN_TABLE[(angle + 8) & 31]
```

## Game loop

The game updates 25 times a second (`js/platform/clock.js`), whatever the display's refresh
rate, and runs at most one update per refresh. After a slow or hidden tab it carries on
from the present and does not catch up.

An update that reports going over budget lasts 60 ms and not 40 ms, as a missed frame would
on the Spectrum. This rule is based on estimates, not measured timing. The limit is in
`docs/display.md`.

| Key | Action |
|---|---|
| P | Pause or resume |
| Full stop | While paused, run one update |
| O | While playing, add five asteroids to go over budget; again to remove them |
| T | While playing, place a turret (two at most) |

The line below the screen shows the update number, `PAUSED` and `OVER BUDGET`.
