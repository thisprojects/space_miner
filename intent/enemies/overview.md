# Enemies: section overview

## Design
- Every zone has enemy turrets (decided 2026-12-21; `contested-zones.md`): weak in the first three, and armoured in ZETA,
  EPSILON and DELTA, where the Fighter is needed to finish a level.
- A turret is fixed in place and fires heat-seeking rockets at the ship.
- Turrets are destroyed by the player's rockets and blasts. Armoured ones need a blast of size 2, which in practice means
  the Fighter.
- Turrets do not shoot at asteroids. A homing rocket that strikes an asteroid damages it.
- Homing rockets must be cheap to draw and to update.

## Budget
Time and, now, RAM are both limits.
- **Time.** A typical update leaves about 57,000 T-states, which sound also needs (`docs/spectrum.md`, Whole-game
  timing). The busiest sky (3 asteroids, 8 ore, laser, rockets) already goes over in 5% of its updates. So: at most
  2 turrets and 2 enemy rockets at once, smaller waves where turrets are present, and every feature is measured at its
  own step, with a recorded game in a late zone before armour and the level goal count as done.
- **RAM: this is the risk.** Bank 2 had **841 bytes free** before homing rockets, which took 633, leaving **208** (`docs/memory.md`; the old estimate here said 2,005). Play code
  cannot go in the slow block (contended) or the high block (contended; only data nobody reads in play goes there). Two
  records (32 bytes each), the steering and aiming routines, drawing, hit tests, firing and placement will probably come to
  900 to 1,500 bytes of code. So each Spectrum part reports its size first, and if the three together will not fit, the
  answer is not to squeeze: it is to move cold code out of bank 2 or to page banks (`intent/spectrum/bank-paging.md`,
  since built). Decide that at the end of homing rockets, when its real size is known.
  **Decided 2026-12-20, with homing rockets built (633 bytes, 208 free): page banks, for code.** The turret's logic and its
  aiming and firing are written into bank 0 and called through stubs (`spectrum/bank-loader.md`, `bank-paging.md`,
  `bank-code.md`, in that order, each a feature of its own). Only the pools, the drawing and a two-byte "any in flight"
  check stay in bank 2. All three are done (2026-12-21), with 643 bytes of bank 2 free, so turrets can start.

## Shared aiming
Turrets and homing rockets both need the angle (0 to 31) from one point to another. One routine, `enemy_aim`
(JavaScript `aimAt`), built with homing rockets and used by the turret to point its barrel, so there is one table and one
test. Signs of dx and dy and a comparison of sizes by shifts; the shorter way round the wrapping screen.

## Build order
Each is two parts, as the zone screens and victory were: the browser, then the Spectrum.
1. `homing-rockets.md`: enemy rockets, tested by placing them (a test hook), so no turret is needed yet.
2. `turrets.md`: the turret, firing those rockets.
3. `contested-zones.md`: turrets in every zone, armour and the level goal, in four parts.
