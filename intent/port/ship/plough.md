# The plough and the tough asteroids: port

Status: done
Depends on: port/ship/fleet, ship/plough, asteroids/tough, port/asteroids/damage, port/ship/harm, sound/effects
Estimated size: 800 lines; split in two (plough, then tough) if it passes 700

## Intent
The Tank's plough and the blue asteroids that give it a job work on the Spectrum as in the browser:
the front of the Tank breaks asteroid quarters for free and drops ore, tough asteroids can be broken
by nothing else, and they arrive on GAMMA's timer.

## Part A: the plough
- `damage.asm`: the plough flag in the fleet; front corners of the Tank's flat nose break quarters
  without damage; the body, side and rear still damage; rockets and blasts hurt in full. `FLEET_PLOUGHED`
  (bit 0 a quarter broke this update; bit 1 skip the next one's ore, so every other quarter, first
  included, drops ore).
- `EFFECT_PLOUGH` (one row of `EFFECT_TABLE`) and the event that asks for it.
- Per update: nothing outside a collision; a collision already costs a quarter test.

## Part B: tough asteroids
- A tough flag on the asteroid record (the browser keeps it in a bit of `AST_FLAGS`; the equates must
  match) and the rule in `damageAsteroid`: a rocket, blast or body hit removes nothing from a tough
  asteroid unless the plough is the caller, which always drops ore. `TOUGH_PLINK` is set for the sound.
- The `Tough` record (6 bytes: armed, ticks, seconds, alert, plink, later) and `tough_update`: counts
  seconds in play, arms after `TOUGH_AFTER` (60) then `TOUGH_GAP` (180) after each cleared tough
  wave; once armed, the next wave (when the normals are cleared) is all tough.
- Drawing: tough asteroids and the built buildings use the blue attribute (BLUE|BRIGHT), through the
  colour cells already drawn; `render` tints the cells of a tough asteroid.
- The panel shows TOUGH in the DOCK field; `EFFECT_TOUGH` and `EFFECT_PLINK` (rows 15 and 16 of
  `EFFECT_TABLE`, which is 17 long).
- Only GAMMA (zone index 2) arms it. Until `port/game-flow/zone-parameters.md`, the Z80 has no zone,
  so this part uses a constant check on `BUILD_ZONE`.

## Target hardware
- Fast memory about 300 bytes. Per update: `tough_update` a counter and two compares; a few tests more
  in `damageAsteroid`. The all-tough wave draws the same asteroids, so the pixel count does not change.
- The sound effects add rows, not a player change; the busy-moment figure for sound (5,000) is
  re-measured.

## Acceptance criteria
- [x] A Tank collision from the front breaks quarters with no damage and ore on every other one; from
  the side or behind it damages as any ship.
- [x] A tough asteroid survives a rocket, a blast and a body hit of any other ship, and breaks to the
  plough with ore.
- [x] In GAMMA the first tough wave comes 60 s into the level, later ones 180 s after the last cleared;
  nowhere else.
- [x] Blue tint, panel TOUGH and both sounds match the browser.
- [x] A recorded game in the Tank in GAMMA (cheat start) matches JavaScript after every update,
  with the tough record compared.
- [x] Fast memory stays within budget, and the sound budget is re-measured.

## Tests
Fuse: `plough.fuse.js` (front, side, rear, with and without ore; the every-other rule), `tough.fuse.js`
(arming times, the all-tough wave, the rules in `damageAsteroid`), a replay. `tough` added to
`game-records.js`.

## Documentation
`docs/spectrum.md`, `docs/sound.md` (17 effects), `docs/memory.md`, `docs/asteroids.md`, `progress.md`.

## As built
Done as one part, in about 700 lines with the tests (the split into A and B was not needed).
- The plough is in `damage.asm`: `damage_collide_ship` now takes the pool of ore in `BC` and the random generator in `IY`
  (for the ore a ploughed quarter drops), and reads `FLEET_PLOUGH` and `FLEET_PLOUGHED` from `fleet`. `FLEET_PLOUGHED` moved to byte
  41 in both trees, before the munitions notches, so `game-records.js` now compares it (the first 42 bytes of the fleet record).
- The cycle is `tough.asm` (`tough_update` takes the zone number, so it needs no `buildings`); `TOUGH_AFTER` and `TOUGH_GAP`
  are in `tables.asm` (12 bytes). There is no zone on the Z80 yet, so GAMMA is zone number 2 of the table.
- The tint reuses the ship flash's cell loop (`render_tint_cells`).
- Tests: the plough against JavaScript in 360 placements with ore and random numbers compared (`harm.fuse.js`), the cycle and waves
  (`levels.fuse.js`), the panel and the events, and three replays (the Tank among asteroids, a tough wave under the Scout's rockets,
  the Tank among tough asteroids). The tough record is compared in every replay.
- Cost: 467 bytes of the fast block (13,651 used, 1,453 free) and 9 of the slow block (6,557 used, 1,635 free).
