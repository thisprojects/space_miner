# Progression: section overview

Status: in progress (the plan; only the pacing tuning is left. Of the build order, zone opening, ships, rockets, zone parameters, zone screens, passwords and victory are done in the browser and on the Spectrum; turrets are in every zone, with the level goal and the BUILD lock; pacing tuning is not done)
Depends on: zones, ship (types), game-flow (shop, levels), enemies
Estimated size: planning only. The features below are each a few hundred lines.

## Intent
The game is a climb, not a wander. The player works through the six zones in order. Each zone
sets one new problem, and the ship that solves it goes on sale when the zone before it is
complete. The player keeps every ship and swaps between them to suit the job.

## The spine
The zones unlock in the order the map's lines run:

ALPHA, BETA, GAMMA (top row, left to right), then down to ZETA, then left to EPSILON and DELTA.

- Only ALPHA is open in a new game. Completing a zone (all three buildings at level 3) opens the
  next on the spine.
- Open zones can be visited again at any time, from the mothership's TRAVEL line.
- A zone not yet open is shown dim on the map, and the frame can rest on it but Space does
  nothing. (Decided: it still shows, so the player can see what is ahead.)

| Zone | New problem | Opens when complete |
|---|---|---|
| ALPHA | The basics: fly, shoot, deliver, build | Hauler on sale, BETA opens |
| BETA | Ore scattered far apart | Tank on sale, GAMMA opens |
| GAMMA | Dense, fast asteroids | Fighter on sale, ZETA opens |
| ZETA | The first turrets | EPSILON opens |
| EPSILON | Turrets among dense asteroids | DELTA opens |
| DELTA | Everything together | The game is won |

## Ships
Each ship has one job, and one weakness (`ship/types.md` has the figures).

| Ship | Job | On sale | Price (first guess) |
|---|---|---|---|
| Scout | All-rounder, and the start | owned | |
| Hauler | Mining: wide ore pickup, light fuel burn | ALPHA complete | 500 |
| Tank | Tough asteroids that rockets cannot break (they replace the normal ones after a timer): a plough at the front takes no damage from asteroids, and breaks them (rockets still hurt) | BETA complete | 1,200 |
| Fighter | Turrets: longest range, strongest rockets | GAMMA complete | 2,500 |

- A ship is bought once, anywhere, and kept. Swapping is free at any mothership.
- Rockets belong to the ship (range, speed and blast radius are part of its record). There is
  no choice of rocket type, no ammunition and no R key. The Fighter's are the best.
- The munitions factory raises the rockets of every ship a notch for every third level built in all
  zones (speed twice, then range three times, then blast radius once); the Fighter stays ahead. The shipyard cheapens repairs and ship prices.

## Levels and farming
- A zone has no last level. The level counter is kept for each zone, so a zone can be played as
  long as the player likes, to earn ore and credits for building and ships.
- Difficulty rises one step a level as now, up to a ceiling for the zone, which is higher in
  later zones. At the ceiling every level is the same, so farming is a steady wage, not an
  exploit.
- Pay per ore is fixed, and grows by zone (first guess: x1, x1, x2, x2, x3, x3 in spine order), so
  an old zone pays less than a new one and farming it catches the player up but does not replace
  moving on. A level asks for more ore as difficulty rises, so it pays more up to the ceiling.
- The first-go mission bonus grows with the level.

## Checkpoints
Completing a zone shows a password. Passwords keep building levels, the zones open, the ships
owned and coarse credits (`zones/passwords.md`). A game over loses the run since the last
password, not everything.

## Zone title screens
Entering a zone shows a picture and its objective (`zones/zone-screens.md`).

## Build order
Each is a feature of its own, in the browser first, then its port.
1. `zone-opening.md`: zones open in turn (and `zones/choose-zone.md`'s dim zones). Done in the
   browser.
2. `ship/types.md`, `weapons/rocket-types.md` and `game-flow/mothership-shop.md`: ships, the
   Tank's plough, rockets in the ship record, the munitions factory's steps, buying.
   Done so far, in the browser: the four ships (`ship/fleet.md`) and buying and flying them
   (`game-flow/mothership-shop.md`). Plough also done (`ship/plough.md`), with the tough asteroids that give it a job (`asteroids/tough.md`).
   Ship rockets and the munitions factory's notches are done too (`weapons/rocket-types.md`).
3. `zone-parameters.md`: each zone plays differently, with its own level counter. Done in the browser.
4. `pacing-tool.md`: sets the pay, the costs and the prices, which the steps above only guess. The tool is done; tuning with it is not (every zone is 9 levels, 22.5 minutes, and ships are affordable at once).
5. `zones/zone-screens.md`: done, in the browser and on the Spectrum.
6. `zones/passwords.md`, with ships and zones, and the title's PASSWORD line. Done, with CONTINUE (`zones/continue.md`).
7. Enemies (`enemies/`: homing rockets, turrets, turrets in every zone). Done; tuning by play is left.
8. `victory.md`: done, in the browser and on the Spectrum.
Sound goes with each: a fanfare for a zone completed, a swap effect, a plough crunch.

## Pacing
Not guessed: `tools/pacing.js` prints, from the cost and pay tables, how many levels each
zone takes, so the length of a zone is chosen on purpose. Target: about 20 to 30 minutes a zone.

## Decided
- The munitions factory's 18 levels raise every ship's rocket, a notch every third level, in this
  order: speed, range, blast radius (`weapons/rocket-types.md`).
- A zone's problem is a row of `zone-parameters.md`. "Dense" is fast and relentless, never more than
  3 asteroids: the budget limit stands.

## Open questions
- The price ladder and the pay multipliers: by the pacing tool and play.
- Whether a zone's difficulty ceiling shows on the map.
