# Turret fire sound

Status: done (built 2026-12-22)
Depends on: effects, enemies/homing-rockets (done), enemies/turrets (done)
Estimated size: 120 lines, both versions, with tests and docs

## Intent
A turret that fires makes a sound, so that the player hears the shot (and turns to look) before the rocket arrives, as
they do for their own rocket (`LAUNCH`). Until 2026-12-22 turrets fired in silence, and the first sign was a homing rocket on screen.

## Scope
- In: one new effect, `EFFECT_TURRET_FIRE`, asked for by the events module when a turret's rocket appears, in both trees;
  one byte in the `heard` record; the records the Fuse events test gives its program; tests and docs.
- Out: a sound for a turret arriving, being hit or destroyed (the rocket's blast and the ring already sound as
  `EXPLOSION`), and music.

## Decisions
- **How it is heard:** like the player's rocket. After the game's own update, `events` counts the enemy rockets in flight
  and, if there are more than at the last update, asks for the sound. No game code learns about sound. If one rocket
  ends in the same update that another is fired the count does not rise and the shot is silent; that is rare, and the
  player's rocket has the same limit.
- **The sound:** a low, falling whoosh that is not the player's `LAUNCH` (period 120 rising, 6 noise) and keeps well away
  from the alarm (880 and 1,760 Hz): 8 updates, period 260 (about 430 Hz) falling 18 an update, volume 12 with fade 2, noise
  14, so it is lower and rougher. First figures, to be tuned by ear.
- **Priority 4**, as `LAUNCH`: an explosion, a hit or the alarm still win, and a second shot while one plays is not restarted
  (the turrets are 2 and fire every 2 to 5 seconds, so shots do not usually overlap).
- **Both turrets, one sound:** the sound does not say which turret fired. Panning is not available on the AY with one speaker.

## Target hardware
- One 8-byte row in `EFFECT_TABLE` (the table grows from 144 to 152 bytes), `EFFECT_COUNT` 18 to 19, one byte
  (`HEARD_ENEMY_ROCKETS`) in `heard` (21 to 22), and about 30 bytes of `events_update` in bank 2, which has 110 free.
- Time: counting 2 records, about 150 T-states an update during play. Sound is 3,800 T-states idle and 5,000 busy, and
  the late-zone skies are the ones that go over (`docs/spectrum.md`), so this is the part to measure: it must not tip an
  update over that fits now.

## Acceptance criteria
- [x] A turret's rocket appearing plays `EFFECT_TURRET_FIRE` in both versions; a rocket that is already flying, ending, or
  nothing at all does not.
- [x] The Z80 events match the JavaScript ones (the Fuse events test, with the enemy rockets as one more record).
- [x] The two effects do not clash: the new one is not a pitch of the alarm, and the alarm still wins.
- [x] The cost is reported: sound is now 4,018 T-states in a quiet update and 5,436 in a busy one (was about 3,800 and 5,000), so the
  shot costs about 200 an update. The `budget` cases time the game without sound, so they are unchanged.

## Tests
`tests/events.test.js`: a sound when the count rises, none when it falls or stays, the sound's tones; the Fuse events test
(`events.fuse.js`, `events-records.asm` shifted by the new record) and the effects test for the new row.

## Documentation
`docs/sound.md` (the table of effects, the sizes), `docs/spectrum.md` (the cost), `progress.md`, `CLAUDE.md` (sound cost).

## As built (2026-12-22)
- **Cost:** 46 bytes of bank 2 (14,994 to 15,040, **64 free**), more than the 30 estimated: the table row, the count of the
  enemy rockets, the compare and the store. `HEARD_SIZE` 22, `EFFECT_COUNT` 19, the table 152 bytes.
- **Tests:** `events.test.js` (the shot, the second shot, none while it flies or ends, and the sound's figures relative to the
  launch and the alarm) and the Fuse events test, which gives the program the enemy rockets as a record.
- **Decided:** no sound when a turret arrives.

## Open questions
- The figures of the sound: tune by ear once it plays (the laser sounds were just lowered for the same reason).
