# The Tank's plough

Status: done in the browser
Depends on: ship/fleet (done), ship/damage, asteroids/damage
Estimated size: 300 lines, in the browser; the Spectrum is `port/ship/types.md`
Part of: `types.md` (part 3 of 4)

## Intent
The Tank can be flown nose-first through asteroids without harm, so it is the ship for dense,
fast fields. It is not safe: anything that is not the plough hurts it as any ship, and **rockets
hurt it in full wherever they hit, the front included**. So the Tank clears rocks by driving into
them, and still needs the Fighter's reach for turrets, whose rockets come at it.

## Scope
- In: a flat-fronted Tank outline, the plough rule in the collision test, the crunch sound, tests
  and docs.
- Out: turret rockets (`enemies/turrets.md`; they will hurt as any rocket), the Spectrum, the
  Tank's own rocket figures (`weapons/rocket-types.md`).

## Behaviour
- **The plough is the two front corners.** The Tank's outline changes from a wedge to a flat
  front: (-4,-7) (4,-7) (7,7) (-7,7), nose-up at angle 0, still within `SHIP_RADIUS` (the back
  corners are where they were). Vertices 0 and 1 are the plough; 2 and 3 are the tail corners.
- **A plough hit:** a front corner, and only a front corner, is in a quarter of an asteroid
  (the centre and both tail corners are clear of every quarter). That quarter breaks off and costs
  the ship nothing: no hull damage, no ore lost, no pause in which nothing can be hit. The Tank
  carries on and can plough the next quarter the next update.
- **Ploughing mines, at half a rocket's rate.** Every other ploughed quarter, the first one
  included, drops a piece of ore from the middle of the quarter, as a rocket's blast does; the
  ones between drop none. (A rocket's blast can break up to 4 quarters and drop 4 pieces at once;
  the plough breaks one quarter an update.) So the Tank is the close-in mining ship: it rams rocks and
  gathers what falls, where the Hauler collects from a wide area. Other ships' collisions still
  drop nothing: ramming is not a way to mine, for them.
- **Any other hit** is an ordinary collision: the centre or a tail corner in a quarter, from the
  side or behind, or while sliding sideways into a rock. Full damage, one ore of each lost, the
  safe pause. If a quarter is touched by the plough and the body in the same update, the body
  counts: the Tank is damaged.
- **Rockets and blasts hurt in full,** from any direction. The blast test is a distance from the
  blast centre and knows nothing of facing, so this needs no new code, only a test that keeps it
  so. (Without this the Tank would make the Fighter pointless.)
- Every other ship has no plough: its collisions are unchanged, as the recorded games are.
- The Tank is sluggish (thrust 5/16 of the Scout's, burn 1 1/2 times, turning half: `fleet.md`),
  so reaching the rocks takes time, and a rocket's blast, which hurts it in full, is the risk of
  working among them.
- **Sound:** a short dull crunch (`EFFECT_PLOUGH`, low priority, so a bigger effect is not
  masked) each update a quarter is ploughed. The Tank's own engine and the effects player keep
  their rules (an effect already playing is not restarted).

## How it works
- A ship type has a plough flag in its figures (the type table gains a byte; `FLEET_PLOUGH`).
- The collision test (`touching` in `damage.js`) already tests the centre and then outline
  points, using the table `HULL_POINTS` of vertices 0, 1, 3 for the dart shape. For a plough ship
  it tests the centre and the tail corners (2, 3) first, and the front corners (0, 1) only if
  those are clear. A front-only hit then breaks the quarter and moves on to the next asteroid
  without setting `SHIP_SAFE`. No square roots, no new checks over the dart's four, at most
  8 asteroids as now.
- The crunch needs a one-update flag the events routine can read. `SHIP_SIZE` is full (16 bytes), so
  the byte goes in the fleet record (`FLEET_PLOUGHED`), cleared and set by the collision test.

## Target hardware
Three extra byte reads and a branch in the collision test, only for the Tank. The plough flag is
one byte of the 35-byte type record. The new effect is one row of `EFFECTS` (6 bytes). No change
to drawing: 5 points as every ship.

## Acceptance criteria
- [x] Front corner alone in a quarter: the quarter breaks, no hull or ore lost, no safe pause.
- [x] Ploughing two quarters in two successive updates costs nothing.
- [x] Every other ploughed quarter, the first one included, drops one piece of ore from the middle
  of the quarter; crashes, and every other ship's collisions, drop none.
- [x] Side, back and middle hits damage the Tank as any ship, once per collision.
- [x] A hit by the plough and the body at once damages it.
- [x] A rocket blast at the front, side and back each damage the Tank in full.
- [x] The other ships' collisions are as before; recorded games in the Scout play the same.
- [x] The Tank's outline is within `SHIP_RADIUS` at all 32 angles, drawn and erased correctly.
- [x] The crunch sounds once per ploughed update and not for ordinary collisions.

## Tests
Place a Tank and an asteroid quarter so only the front corner, only a tail corner, and both,
touch it, at several angles; two quarters in a row; blast at each side; the Scout and Hauler
unchanged; the outline within the radius; the effect.

## Documentation
The plough rule in `docs/ship.md` (damage section); the new outline in `docs/ship.md` and
`intent/ship/fleet.md`; the effect in `docs/sound.md`.

## Later: a reason for the zone to need it (not built)
Option 1 above gives the plough a job; the zone should give it a problem. GAMMA (and later the
zones that are dense and fast) should make a gun too slow and a dodge too risky: asteroids fast
enough that a rocket often misses and the sky is never quiet, with the ore settling in the field
they cross, so that only a ship that can sit in the field and survive contact collects it. That is
a change to `progression/zone-parameters.md` (the speed, the wave gap and the ore's lifetime in
GAMMA), to be tried with the pacing tool and the Tank in play. Until then the Tank is a ship the
player chooses for the feel of it, not because a zone asks for it.

## Open questions
- (Decided at build: the flag is `FLEET_PLOUGHED`, in the fleet record, not the events' own record.)
- Whether a ploughed quarter should slow the Tank slightly (no: a collision does not change how
  the ship moves, `ship/damage.md`).
- Whether half a rocket's rate (every other quarter) is the right ore yield: all, a third, or a
  chance. Tune by play.
