# Ships, plough, rockets and zones: the port (plan)

Status: draft (the plan; each part has its own intent)
Depends on: ship/types, weapons/rocket-types, game-flow/mothership-shop, progression/zone-parameters, asteroids/tough, spectrum/slow-ram
Estimated size: five parts of 300 to 700 lines each; this file is only the plan

## Intent
Everything the browser has built since the Spectrum's last port step is moved to the Z80, in parts
small enough to review, each leaving the replays passing. The browser is ahead on: the four ships and
the fleet record, the shop, the plough, the tough asteroids, ship rockets and the munitions factory,
the rocket readout and the zone table.

## The parts, in order
1. `port/ship/fleet.md` (done): the type tables, the fleet record, loading a ship, and the figures taking
   effect (turning, thrust, burn, ore reach). Scout only in the replays.
2. `port/ship/plough.md`: the plough, and the tough asteroids that give it a job.
3. `port/weapons/rocket-types.md`: each ship's rocket, the munitions factory's notches, the new
   tables, and the **timing of two Fighter rockets**, which decides the speed cap.
4. `port/game-flow/zone-parameters.md`: the zone table, the `Zone` record and each zone's level.
5. `port/ship/shop.md`: the ships page, the readout and the munitions line on the building screen.

Order matters: 1 before 2 and 3 (they read the fleet); 3 before 5 (the readout shows its figures);
4 stands alone and can move before 2 if wanted. The shop is last because it is the only part the
replays do not need.

## What every part must do
- Add its records to `tests/spectrum/game-records.js` (the fleet, the zone and the tough cycle are
  not compared today, so a mistake in them is invisible to the replays). Each part names the records
  it adds. Where a part changes a field a replay already compares, JavaScript and the Z80 land in the
  same change.
- Keep the new tables out of fast memory unless play reads them: the Fuse routine tests keep
  everything in bank 2 (`docs/memory.md`), which is why the ship tables are `jsOnly` today. Each part
  that ports a table removes its `jsOnly` and says where it goes (slow block, copied to fast when
  needed).
- Record the memory used and left (fast block 13,184 of 15,104; slow block 6,548 of 8,192 after the fleet) and the whole-game timing in `docs/spectrum.md`, as the earlier ports did.

## Budget summary
| Part | Fast block | Slow block | Per update |
|---|---|---|---|
| fleet (done) | 85 | 1,550 | a few reads |
| plough and tough | about 300 | 50 | a few hundred T-states; the tough wave costs nothing extra |
| rockets | about 250 (blast and ring tables replace the old 141) | 60 | speed 7 is 75% more checking: **the thing to time** |
| zones | about 60 | 42 and the screen text | none: figures are copied on entering a zone |
| shop | none | about 600 (code and text) | none in play |
Fast memory now has 1,920 free and the slow block only **1,644**: the shop (about 600), the plough and the
zone table's text must fit there, so the slow block is the tight one after the fleet. If the sum is over, the
first things to move out are the readout and the shop (already slow), then the blast width table
(read only when a rocket goes off, so it can live in the slow block and be copied).

## Acceptance criteria
- [ ] Each part is done and ticked in its own file.
- [ ] A full game in the Fighter, with the munitions factory built, in GAMMA, replays on the Z80
  with every record matching.
- [ ] The whole-game timing is recorded for the new busiest sky.
- [ ] `docs/spectrum.md`, `docs/memory.md` and `progress.md` are up to date.

## Open questions
- Whether the tough asteroids' timer and the zone table should be one part (they are linked: GAMMA's
  row says when tough starts). Kept apart here so the first can land without the second.
- If the budget forces a cut, which: the speed cap (7), the wave of 3 in GAMMA, or the number of
  blast sizes. Decide from the timing, not before.
