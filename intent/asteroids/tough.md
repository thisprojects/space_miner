# Tough asteroids

Status: done, in the browser and on the Spectrum
Depends on: asteroids (damage, drawing), waves, ship/plough (done), progression/zone-parameters
Estimated size: 500 lines in the browser; the Spectrum is a port intent of its own
Replaces: the idea of walls only the plough breaks (dropped)

## Intent
The Tank needs a problem only it can solve. On the zones that call for it, after a while the
asteroids turn tough: **rockets cannot break them, only the plough can.** The player who is not
in a Tank finds the sky full of rocks they cannot clear, and returns to the mothership to swap.

## Scope
- In: a tough flag on an asteroid; the rule that only the plough breaks a tough quarter; a timer
  that arms the tough wave on the zones that have it; the tough wave replacing normal waves
  until it is cleared, then normal waves again; how a tough asteroid looks; sound; tests; docs.
- Out: the Spectrum; which zones have it beyond GAMMA (a column of the zone table); turrets.

## Behaviour
- **A tough asteroid** looks like any other but is coloured (below), moves like any other and
  has four quarters like any other.
  - A **rocket** that strikes it explodes against it as ever, but breaks nothing of it. A **blast**
    breaks none of its quarters, wherever it goes off.
  - A **collision** by a ship's body hurts as for any asteroid (full damage, one ore of each lost,
    the safe pause) but **the quarter does not break**, for any ship.
  - The **plough** (a front corner alone, `ship/plough.md`) breaks a tough quarter as it does a
    normal one: free, no pause. A ploughed tough quarter **always drops a piece of ore** (the
    normal asteroid's quarter drops one every other time, for the Tank): the tough wave is where
    the Tank earns.
- **The timer.** Each zone has a time, in seconds, after which its asteroids turn tough, or none
  (`progression/zone-parameters.md`: only the zones that call for the Tank, GAMMA first). The
  first tough wave of a level comes after a short wait (`TOUGH_AFTER`, GAMMA 60 s) to introduce the
  idea; after each one is cleared, the next comes after a long one (`TOUGH_GAP`, GAMMA 3 minutes). It
  counts only while playing in that zone, from the start of a level, and keeps counting through the
  whole level. When it runs out the zone is **armed**: a short rising warning sounds and the
  status panel says TOUGH.
- **Armed.** Asteroids already on the screen stay as they are, and can be broken as usual. **Every
  asteroid that enters from then on is tough.** A new wave comes when the screen is clear, as
  now, so the first tough wave arrives only after every normal asteroid has been broken; the
  tough wave then replaces all the asteroids on the map. It has the zone's wave size (at most 3), speed and everything else.
- **Cleared.** When the last tough asteroid is gone, the zone is **disarmed**: normal waves come
  again and the timer starts over, at the long gap. A new level starts at the short wait again.
- **Returning to the mothership while armed** keeps it armed: the player swaps ship, launches, and
  meets a tough wave at once (launching clears the sky and sends a wave, as now). Level progress
  is kept, as for any return. A new level or a new zone starts disarmed with the timer at zero.
- **Without a Tank** the player can dodge, but gets no ore from the tough wave, and no new wave
  comes while it lives. The M key always works, so nobody is stuck; the cost is a trip back.
- Every other rule of the asteroids is as before: movement, splitting when a quarter is broken,
  collision with rockets, one crash counts once.

## How it looks
A tough asteroid is **drawn with blue lines** instead of white (decided; `CLAUDE.md`'s "Colour"
row now lists it among the exceptions to the white playfield). It costs no more line pixels.
- **Which blue:** the bright blue (`BLUE | BRIGHT`), since plain blue on black is hard to see on
  a real Spectrum screen. To be checked in Fuse and on a real television.
- **Attribute clash:** a colour belongs to a whole 8x8 cell, so anything else drawn in a cell a tough
  asteroid touches (the ship, ore, a rocket) shows blue there too while they overlap. This is
  the same as the red mark's cells today, and the red of the mark and the yellow of its ring
  are drawn over the blue (the later tint wins), so aiming at a tough asteroid stays readable. On the Spectrum it costs colour cells: a whole asteroid is up to about 25
8x8 cells, 3 asteroids 75, and the screen module's tint list holds 104 (`MAX_TINTS`) for everything
coloured at once (the mark, the ring, the flash). The port must check the worst sky fits; if
not, colour only the middle cells.

## How it works
- `AST_FLAGS` has spare bits: `FLAG_TOUGH = 0x02`. No record grows.
- **One place for the rule.** `damageAsteroid(asteroids, asteroid, hit, plough = false)` removes
  nothing from a tough asteroid unless `plough`. Rocket blasts, collisions and the plough all go
  through it, so the rule is in one test. (The collision code still hurts the ship, as now.)
- **The cycle record** (`Tough`, `TOUGH_*`, 6 bytes, kept out of the game's compared records): the
  state (0 off, 1 next, 2 out), the updates counted towards a second, the seconds, and two
  one-update flags for the sounds (`TOUGH_ALERT`, `TOUGH_PLINK`) and `TOUGH_LATER`, which says the long gap applies. The time is counted in
  seconds, a byte, so nothing is multiplied: 25 updates make a second.
- **Spawning.** `spawnWave` makes every asteroid of the wave tough when the state is not off.
  A split piece copies its parent's flags, so it stays tough.
- **The timer** is counted once an update in play (`updateTough`) and the cycle is advanced in
  `updateWaves` (it already runs once an update),
  adding one. When it reaches the zone's time, it sets armed. The wave that follows a cleared
  tough wave clears armed and zeroes the timer. No multiply, no divide: the time is a table
  entry in updates, made by `tools/tables.js`.
- **Sound:** a warning for arming (a new effect, `EFFECT_TOUGH`, rising, medium priority); a short
  dull plink when a rocket strikes a tough asteroid (`EFFECT_PLINK`, low priority) so the player
  knows why nothing broke.

## Target hardware
Per update: one flag test in `damageAsteroid`, one timer add and compare in the waves routine.
Per spawn: one flag write. No new objects, no new tables except the per-zone time (`TOUGH_AFTER` and `TOUGH_GAP`, 6 bytes each) and two effect rows. The sky is the same, at most 3 whole asteroids, so the
drawing budget is untouched. Spectrum port: about 60 bytes of code, 6 bytes of state.

## Acceptance criteria
- [x] A rocket strikes a tough asteroid and explodes, and no quarter of it breaks; a blast over it
  breaks none; ore is not released.
- [x] A ship's body colliding with a tough asteroid hurts as for any asteroid and breaks nothing.
- [x] The plough breaks a tough quarter at no cost, and it always drops a piece of ore.
- [x] A zone with a timer arms after that time of play and not before; one without never arms.
- [x] Armed: asteroids on the screen stay normal and can be broken; every new one is tough; the
  first tough wave comes only when the screen is clear.
- [x] When the tough wave is cleared, normal asteroids enter again and the timer restarts.
- [x] Returning while armed keeps it armed; a new level or zone starts disarmed.
- [x] A normal zone plays exactly as before: recorded games unchanged.
- [x] The warning and the plink sound once each.

## Tests
The flag through `damageAsteroid` with each source (rocket, blast, crash, plough); the timer in a
zone with and without one; each phase of the cycle; a return while armed; ore from a ploughed
tough quarter; the record layout; the sounds.

## Documentation
The tough asteroid and its timer in `docs/asteroids.md`; the zone table column in
`progression/zone-parameters.md`; the colour in `CLAUDE.md` (done).

## As built
Colour is bright blue (`tintAsteroid`); the panel shows TOUGH in the DOCK field while the cycle is
not off (DOCK wins while docking); the Spectrum has all of it, including the blue colour, the panel text and both sounds (`port/ship/plough.md`).

## Open questions
- The times in GAMMA (first guess: 60 seconds for the first wave of a level, 180 between the rest), set with the pacing tool. Whether the short wait should be once a game rather than once a level.
- Whether a tough asteroid ploughs for every quarter's ore (proposed), or every other like the
  normal ones.
- A mixed phase before the full tough wave (one tough asteroid in each wave) as a warning: not in
  this version, so that the cycle has one rule.
- Whether the Fighter, with no way to break them, should be allowed to hurt them at all (no).
