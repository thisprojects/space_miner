# Zone ping

Status: done
Depends on: effects, map (choose-zone)
Estimated size: 120 lines, both versions, with tests and docs

## Intent
Moving the frame from one zone to another on the zone map makes a bright ping with a shimmer.

## Scope
- In: one new effect, `EFFECT_PING`, asked for by the events module when the map's cursor
  changes zone, in both trees.
- Out: sounds for picking a zone (the game starts or the mothership returns, which have their own
  sounds), and music.

## Decisions
- A low, soft note (about 370 Hz), plucked 3 times in 12 updates, each pluck quieter than the
  last, like an echo in a big room. The player gets a new flag, `FX_ECHO`: the volume is cut by
  0, 2, 4 and 6 over each run of 4 updates, and the fade does the rest. About 12 instructions in
  the player, and one row in the table.
- Only a change of zone sounds. Pressing against the edge of the map is silent, and so is
  arriving on the map.
- The ping must end before the next move, or the player ignores it (an effect already playing is
  not restarted): the map makes the frame wait `MAP_DELAY` (14 updates) after a move, and the ping
  is 12 updates long. Two earlier versions were too high (about 1,850 and 650 Hz with an octave
  shimmer), and went silent when the player moved quickly.
- Priority 4, as the other menu sounds.

## Target hardware
One 8-byte row in `EFFECT_TABLE`, the `FX_ECHO` flag in the effects player, one byte (`HEARD_CURSOR`) in the `heard` record, and about 25
instructions in `events_update`. Nothing per-frame beyond a compare on the map screen.

## Acceptance criteria
- [x] Moving to another zone plays `EFFECT_PING`; staying put, arriving and leaving do not.
- [x] The Z80 events match the JavaScript ones (the Fuse events test).

## Tests
`tests/events.test.js`: ping on a change, silence at an edge and on arriving.

## Documentation
The effects table in `docs/sound.md`.
