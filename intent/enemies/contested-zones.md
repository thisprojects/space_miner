# Turrets in every zone (was: contested zones)

Status: done 2026-12-21 (parts 1 the harness, 2 turrets in every zone, 3 armour, 4 level goal), except tuning by play. Decisions taken 2026-12-21
Depends on: turrets (parts 1 to 3), zones/choose-zone, progression/zone-parameters
Estimated size: about 700 lines in all, so four parts (below)

## Intent
Turrets are in every zone: from level 3 in ALPHA, BETA and GAMMA, and from level 1 in ZETA, EPSILON and DELTA (changed 2026-12-22). They are weak in ALPHA, BETA and GAMMA, and much tougher in ZETA, EPSILON and DELTA,
where the Fighter is needed. The Fighter goes on sale when GAMMA is completed, just before them.

## Decisions
| Topic | Decision |
|---|---|
| Needing the Fighter | Turrets in ZETA, EPSILON and DELTA are **armoured**: only a blast of size 2 or more damages them |
| Level goal | In those three zones a level is finished only when its ore is delivered **and** its turrets are destroyed |
| First level | Level 3 in ALPHA, BETA and GAMMA; level 1 (the very start) in ZETA, EPSILON and DELTA (was level 5 everywhere until 2026-12-22). Levels get harder as they always have |
| Zone completion | In those three zones BUILD is locked until a level has been finished there (every level there has turrets), and then stays unlocked |
| Arrival | About 10 seconds after a level starts. A destroyed turret stays gone until the next level |
| Places | Picked at random from a few set places in each zone, never near where the ship launches |
| Reward | None: turrets earn no credits |

## Change 2026-12-22: turrets come earlier (built)
The player asked for turrets to come earlier: **from level 3 in ALPHA, BETA and GAMMA** (was 5) and **from level 1, the very
start, in ZETA, EPSILON and DELTA**, where the Fighter is needed anyway. What it changes:
- **First level with turrets:** 3 in the first three zones, 1 in zones numbered `TURRET_ARMOURED_ZONE` (3) and up.
  `TURRET_LEVEL` becomes 3 and a second constant, `TURRET_LEVEL_LATE` = 1, is used from zone 3 up. One check in `armTurrets`
  / `game_arm_turrets`, in both versions, and the same condition for `STATS_GOAL`.
- **The goal and the lock follow:** the first level finished in each of the last three zones needs its turrets destroyed, and
  that one level opens BUILD there (was: a level of 5 or later)
  **Built:** 12 bytes of slow memory, none of bank 2; the Fuse cases begin zones at levels 2, 3 and 1.. So their BUILD opens after the first level.
- **Passwords get simpler:** they keep no level numbers, and a restored late zone used to be without turrets until level 5 again.
  Now it has them at once, so the quirk noted under part 4 goes away.
- **The Fighter is needed at once.** Armoured turrets can be destroyed only by its blast, so with only a Scout, Hauler or Tank
  a level in these zones cannot be finished. That is the intent ("so that the fighter is required"), and the Fighter is on sale
  when GAMMA is complete, but a password that owns no Fighter would leave the player stuck: the zone screen already says so.
- **A zone has about 9 levels** (`tools/pacing.js`), so a zone meets turrets for 7 of them (3 to 9) in the first three and for
  all of them in the last three. ALPHA's single 1-hit turret comes at level 3, when the player has had two levels to learn the
  rockets: check it is gentle enough.
- **Words:** the zone screens' turret line reads `TURRETS FROM LEVEL 3.` and, in the last three, `KILL ARMOURED TURRETS: LV 1+` (28 characters at most); `docs/game-flow.md`, the table below and `CLAUDE.md` change.
- **Time:** the first levels of a zone are easier (slower, smaller waves), so these skies are lighter than the level-5
  late-zone skies timed on 2026-12-22 (`docs/spectrum.md`). No new measurement is needed, but the timing test could run level 1.
- **Size:** about 50 changed lines and a few tests; a few bytes of bank 2 (110 free) and of slow memory.
- **Open:** should the turrets arrive 10 seconds in at these levels too, or sooner at level 1 to teach the lesson? Assumed: the
  same 10 seconds.

## The ramp (first figures, to be tuned by play)
| Zone | Turrets | Hits | Range | Fires every | Armoured |
|---|---|---|---|---|---|
| ALPHA | 1 | 1 | 64 | 125 updates (5 s) | no |
| BETA | 1 | 1 | 80 | 100 (4 s) | no |
| GAMMA | 1 | 2 | 80 | 75 (3 s) | no |
| ZETA | 2 | 2 | 96 | 75 (3 s) | yes |
| EPSILON | 2 | 3 | 112 | 62 (2.5 s) | yes |
| DELTA | 2 | 3 | 120 | 50 (2 s) | yes |

Levels 1 and 2 of ALPHA, BETA and GAMMA have no turrets. From its first level with turrets a zone's turret figures do not change with the level number
(the rest of the game still gets harder), so that each step of the ramp is tuned in one place. A zone takes about 9
levels (`tools/pacing.js`), so turrets are met in the normal course.

## Scope
- In: the figures above in the zone table, places for each zone, arrival, armour and its look, the level goal, the
  BUILD lock, and telling the player.
- Out: new kinds of turret, turrets that move, and changes to ship or rocket figures.

## Behaviour
**Arrival.** From a zone's first level with turrets, they still to be destroyed arrive 250 updates after the level starts, and again after each
launch from the mothership (so a relaunched ship has the same 10 seconds). Each picks a free place with the game's
random numbers. Places are on the turret grid (`x = 6 + 8n`, `y` 6 to 153), 4 to a zone, at least 64 pixels from
where the ship launches. A damaged turret that is placed again is whole.

**Destroyed stays destroyed** for the level: a byte in the stats counts the turrets still to be destroyed. Travelling
to another zone starts a new level (as it does for ore now), so they all return.

**Armour.** An armoured turret takes no hit from a blast below size 2. The rocket still goes off on it. The Fighter's
blast is size 2 from the start. The others reach 2 only with every munitions level built, which is the end of the
game, so in practice **only the Fighter** can destroy one. Armoured turrets have their own bitmap, with a thicker
outline, so that the player can see the difference; a hit that does nothing makes the armour sound.

**Level goal.** At every level there, `levelComplete` is false in ZETA, EPSILON and DELTA while a turret is left. In the other zones a
turret is only a hazard.

**BUILD lock.** In those three zones BUILD does nothing until a level has been finished there. It is
remembered as a bit a zone, set when such a level is delivered, so that travelling before LAUNCH (which loses the level,
as now) does not lock it again. A password that holds a building in the zone sets the bit. The screen says why.

**Telling the player.** Each zone's screen says whether its turrets must be destroyed and whether they are armoured.
The mothership screen shows the turrets left, so that a level with all its ore in but not finished is explained.

**Waves** have at most 2 asteroids while a zone with 2 turrets has any alive.

## Target hardware
- **Time.** A turret is about 5,400 T-states to draw and update (`turrets.md`, part 3), and an enemy rocket 3,000 to
  7,000. One turret fits. Two with their rockets add about 25,000 to a busiest sky of 112,000 of 141,800: **some
  updates will run late** in the last three zones. Two is the most.
- **Fast memory.** 242 bytes are free in bank 2. The zone record grows by 4 (count, hits, range, interval), the stats by
  1, plus a counter, a stub and the checks: estimated 60 to 100 bytes. Turret code goes in bank 0; places go in the high block.
- **Slow memory.** 228 bytes free, and the BUILD lock and its words go there. If they do not fit, say so before moving
  anything.
- **Recorded games** now meet turrets in every zone, so the `budget` and `replay` programs need the real bank 0.

## Parts
1. **Harness** (done): the `budget` and `replay` programs build and load bank 0, through the game's own stubs
   (`z80/platform/bank-entries.asm`), with their records below the paged area.
2. **Turrets in every zone** (done): the zone figures, places and arrival, the count left. Browser and Spectrum. A turret's
   range and time between shots are in its record. It cost 68 bytes of bank 2 (174 free), 89 of slow memory (139 free) and
   bank 0 is 1,004. It also fixed TRAVEL, which did not enter the zone picked.
3. **Armour** (done): the blast size check, the second bitmap and the sound. Armoured turrets are those of zones numbered 3 to
   5 (DELTA, EPSILON, ZETA), marked by a bit in the turret's flags (`TURRET_ARMOURED`), so the zone table did not grow. The
   sound is the tough asteroid's plink. It cost 35 bytes of bank 2 (139 free) and 43 of bank 0 (1,047).
4. **Level goal** (done, after `spectrum/bank-menu-logic.md` made the space): `levelComplete`, the BUILD lock, the words on
   the zone and mothership screens, the smaller waves. Two new bytes: `STATS_GOAL`, set at a new level whose turrets must
   be destroyed, so that `level_complete` needs to know nothing about zones; and `BUILD_BEATEN`, a bit a zone. The
   mothership screen says TURRETS LEFT and, under BUILD, LOCKED and WIN A TURRET LEVEL; each zone's screen has a line on
   its turrets. A wave is at most `TURRET_WAVE_MOST` (2) while a zone with two turrets has any left. It cost 29 bytes of
   bank 2 (110 free), 301 of slow memory (340 free) and 32 of the high block.
   **To know:** a password keeps no level numbers, so a zone finished with nothing built is locked again after it (and
   its first level has turrets again). The `?cheat=1` start opens BUILD in all of them.

## Acceptance criteria
- [x] Each zone has the turrets of the table, arriving after 10 seconds, the same in both versions.
- [x] An armoured turret is destroyed by the Fighter and unharmed by a new Scout, Hauler or Tank.
- [x] No turrets before a zone's first turret level (3, or 1 in the last three). From then, a level in ZETA, EPSILON or DELTA does not finish with a turret left.
- [x] BUILD is locked in those zones until such a level has been finished.
- [x] A password, a partial return and a launch neither unlock a zone wrongly nor bring back a destroyed turret.
- [x] The busiest sky of a late zone is timed and its cost reported (2026-12-22, `docs/spectrum.md`): the turrets and their rockets add
  about 15,000. With 8 pieces of ore 43% of updates run late, with 3 pieces 13%, and with none the sky fits.


## Tests
Node tests for arrival, armour, the level goal and the lock; Fuse record comparisons for each in the Spectrum's
routines; a recorded game in a late zone, replayed in both versions and timed.

## Documentation
`docs/game-flow.md`, `docs/weapons.md`, `docs/spectrum.md`, `CLAUDE.md` (settled decisions and budget).

## Open questions
- The ramp's figures, and the places in each zone: tune by play.
- ALPHA's one 1-hit turret comes at level 3: check that it is gentle enough.
