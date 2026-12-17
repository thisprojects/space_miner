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
- A high note (about 1,850 Hz) that falls a little as it fades over about half a second, with
  the effects player's octave flag on: the pitch jumps up and down an octave every 4 updates,
  which gives the ring of a ping with an echo. No new player code, one table row.
- Only a change of zone sounds. Pressing against the edge of the map is silent, and so is
  arriving on the map.
- Priority 4, as the other menu sounds.

## Target hardware
One 8-byte row in `EFFECT_TABLE`, one byte (`HEARD_CURSOR`) in the `heard` record, and about 25
instructions in `events_update`. Nothing per-frame beyond a compare on the map screen.

## Acceptance criteria
- [x] Moving to another zone plays `EFFECT_PING`; staying put, arriving and leaving do not.
- [x] The Z80 events match the JavaScript ones (the Fuse events test).

## Tests
`tests/events.test.js`: ping on a change, silence at an edge and on arriving.

## Documentation
The effects table in `docs/sound.md`.
