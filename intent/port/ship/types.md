# Ships, plough, rockets and zones: the port (plan)

Status: done (all five parts; part 5 is `shop.md`)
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
2. `port/ship/plough.md` (done): the plough, and the tough asteroids that give it a job.
3. `port/weapons/rocket-types.md` (done): each ship's rocket, the munitions factory's notches, the new
   tables, and the **timing of two Fighter rockets**, which decides the speed cap.
4. `port/game-flow/zone-parameters.md` (done): the zone table, the `Zone` record and each zone's level.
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
- Record the memory used and left (fast block 14,230 of 15,104; slow block 5,392 of 8,192 and high block 2,476 of 9,472 after the remodel; after the shop and the zone screens, slow 6,757 of 8,192, with 1,435 free) and the whole-game timing in `docs/spectrum.md`, as the earlier ports did.

## Budget summary
| Part | Fast block | Slow block | Per update |
|---|---|---|---|
| fleet (done) | 85 | 1,550 | a few reads |
| plough and tough (done) | 467 | 9 | a few hundred T-states; the tough wave costs nothing extra |
| rockets (done) | 294 | 94 | speed 7 is 75% more checking: 3,300 T-states more for two rockets, the cap stays |
| zones (done) | 37 | 177 | none: figures are copied on entering a zone |
| shop | none | about 600 (code and text) | none in play |
As planned: fast memory 874 free, the slow block **2,800** and the high block 6,996 (the ship tables moved there):
the shop (about 600) fits the slow block with room to spare. As built the shop took 1,014 (`shop.md`), so with the zone
screens the slow block has 1,435 free. If the sum is over, the
first things to move out are the readout and the shop (already slow), then the blast width table
(read only when a rocket goes off, so it can live in the slow block and be copied).

## Acceptance criteria
- [x] Each part is done and ticked in its own file.
- [ ] A full game in the Fighter, with the munitions factory built, in GAMMA, replays on the Z80
  with every record matching.
- [x] The whole-game timing is recorded for the new busiest sky.
- [ ] `docs/spectrum.md`, `docs/memory.md` and `progress.md` are up to date.

Ticked 2026-12-25. Left open: the Fighter recording with every munitions level plays in ALPHA, not GAMMA, and the
figures in `docs/memory.md` are behind the build.

## Open questions
- Whether the tough asteroids' timer and the zone table should be one part (they are linked: GAMMA's
  row says when tough starts). Kept apart here so the first can land without the second.
- Room: step 1 of `spectrum/banked-data.md` is built: the ship tables moved to a high block in bank 7, so
  the slow block had **2,800** free and the high block 6,996 (after the remodel). The shop and the ship remodel both fit (1,435 are left after the shop and zone screens).
- If the budget forces a cut, which: the speed cap (7), the wave of 3 in GAMMA, or the number of
  blast sizes. Decide from the timing, not before.
