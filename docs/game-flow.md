# Game flow

## States

```
TITLE --space--> PLAYING --M--> RETURNING --countdown--> TALLY --space--> MENU --launch--> PLAYING
                    |               |
                    +--ship destroyed--> OVER --space--> TITLE
```

With nothing aboard, the countdown goes straight to the menu. From the menu, BUILD opens the
building screen, and BACK returns.

NEW GAME on the title opens the zone map, and Space there, then on the zone's screen, starts the game. TRAVEL on the menu opens
the same map.

`js/game/state.js` holds the state byte and a table of the changes allowed; `change` refuses
any other. `js/game/game.js` holds every record in the game, and `update` runs one update of
the current state.

| State | Now |
|---|---|
| Title | The name, NEW GAME and PASSWORD (W and S, Space). NEW GAME starts at the zone map; PASSWORD types a code ("Passwords", below) |
| Playing | The game |
| Returning | The game, with the controls locked and a countdown |
| Tally | The ore countdown (below) |
| Menu | The mothership screen: buy fuel and repairs, launch, build, travel, ships, code |
| Build | The building screen (below) |
| Map | The zone map (below) |
| Game over | "GAME OVER". With a password held, CONTINUE and TITLE (W and S move the arrow, Space picks): CONTINUE starts a game from the held code and opens the map on its zone, TITLE goes to the title. With none held, "PRESS SPACE" goes to the title |

After the ship is destroyed the game plays on for `GAME_OVER_DELAY` (50 updates, 2 seconds)
so the wreck is seen. A new game resets every record, except the held password.

**The held password** (`held`, 16 letters and a flag, 17 bytes; `intent/zones/continue.md`) is the latest code. It is set
at each LAUNCH from the mothership (the code of what the ship flies out with) and when a typed or continued code is accepted.
The title's PASSWORD screen starts with it, and game over offers CONTINUE with it. A new game keeps it until its first launch
replaces it. Nothing is saved: with the machine off it is gone. Levels are not in a code, so a continued zone starts at level 1. The random numbers carry on, so it is
not a repeat of the last one.

The text screens do not move: each buffer is cleared and drawn once when the state changes.

## Levels

Each level asks for an amount of each of the 4 ore types. The panel shows how many of
each are still to be collected. `js/game/level.js` chooses the amounts, counts deliveries and says when
the level is complete.

Difficulty goes up one step with each level, and stops at the zone's ceiling (6 to 16; `DIFFICULTY_MAX`, 15, is the
game's own limit). The wave size and speed also start from the zone's figures ("Zone parameters", below).

| What | Rule | Constants |
|---|---|---|
| Ore of each type | 2, plus 1 per step, plus 0-3 at random | `ORE_REQUIRED_MIN`, `ORE_REQUIRED_SPREAD` (a mask: 1, 3, 7 or 15) |
| Asteroids in a wave | 2, then 3 from level 3 | `WAVE_SIZE_MIN`, `WAVE_SIZE_MAX` |
| Speed of new asteroids | A quarter faster every 4 levels, up to 3 quarters | `SPEED_STEPS_MAX` |

So level 1 asks for 2-5 of each type, and a level at difficulty 15 for 17-20. Ore is delivered by returning to the mothership (below).

## Waves

`js/game/waves.js`. A game starts with a wave, and another arrives when there has been no
asteroid for `WAVE_DELAY` (25 updates, 1 second). Loose ore and rockets do not hold it back,
and waves go on arriving however much ore has been delivered.

- Size and speed come from the level (above).
- Each asteroid is centred on the left or top edge, so it shows on both sides of that edge.
- One that would be within `WAVE_SAFE_DISTANCE` (39) of the ship, across and down, goes half
  way round the same edge instead.

## Returning to the mothership

M, at any time in play, starts a countdown of `RETURN_SECONDS` (5). The panel shows "DOCK"
and the seconds left. It cannot be cancelled.

While it counts, the controls do nothing. The ship drifts, can still be harmed and still
picks up ore it touches. Destruction ends the game and the carried ore is lost.

At zero the ore is delivered:

| Payment | Constant |
|---|---|
| 10 credits for every piece, needed or not, times the zone's pay (1 to 3) | `CREDITS_PER_ORE` |
| 100 more for the whole level on the first trip | `MISSION_BONUS` |

An empty return counts as a trip. Credits are 6 decimal digits and stop at 999999. The two
constants are written in hex, so that the digits are the amount: `0x0010` is ten.

The mothership screen says what was paid and whether the level is complete. Launching on the next
level if it is, or with the progress kept if not. The ship starts at rest in the middle with
the fuel and hull it came back with, under a new wave. Loose ore and rockets are gone.

## The ore countdown

A full screen, with the status panel hidden, showing what the delivery paid. For each type of
ore it shows the pieces still to count and the credits counted, with the bonus and total below.

- The types are counted one after another. Each step takes one piece off and adds
  `CREDITS_PER_ORE`, with a coin beep. A step every `TALLY_STEP` (3) updates, and a pause of
  `TALLY_PAUSE` (12) before each type. A type with none is passed over.
- The mission bonus, if paid, is added last in one lot.
- Space during the count jumps to the final figures. Space again opens the mothership screen.
  It does not move on by itself.

The delivery has already been paid in full when the screen opens: it counts down its own copy
of the cargo, so skipping changes nothing. The logic is `game/tally` and the drawing
`platform/tally`, in both trees. On the Spectrum both are in the slow block.

## The mothership screen

W and S move the arrow and Space picks the line. It starts on launch.

| Line | One press | Constant |
|---|---|---|
| Buy fuel | Up to 8 steps of the fuel bar at 1 credit each | `FUEL_PRICE`, `BUY_STEPS` |
| Repair hull | Up to 8 points of hull at 1 credit each | `REPAIR_PRICE` |
| Launch | Back out | |
| Build | The building screen (below) | |

The price of a press is shown after each line, and falls as buildings go up (below). A TRAVEL
line follows, to the zone map (below), then SHIPS, to the ships for sale, and CODE, to the password (both below).

### The rocket readout

The ships page shows, under the list, the rocket of the ship at the arrow (the ship flown when it is on
BACK): `SPD 4+2 RNG 90 BLAST 12`, speed in pixels an update, range in pixels and the blast radius, each with
what the munitions factory has added after a `+`. The building page shows, under the munitions factory's
name, what its next level adds (`BONUS +10 RANGE`; nothing when that level gives no notch). Both read
the figures through `js/game/readout.js`, from the tables the game fires from
(`intent/weapons/rocket-readout.md`).

### Zone parameters

Each zone plays differently from one row of `ZONE_TABLE` (`js/game/zone.js`,
`intent/progression/zone-parameters.md`), copied into the `Zone` record when the zone is entered:

| Zone | Ceiling | Speed (quarters added) | Wave | Wave delay | Ore drift shift | Ore life | Pay |
|---|---|---|---|---|---|---|---|
| ALPHA | 6 | 0 | 2 | 25 | 2 | 250 | x1 |
| BETA | 8 | 1 | 2 | 25 | 1 | 200 | x1 |
| GAMMA | 12 | 2 | 3 | 10 | 2 | 250 | x2 |
| ZETA | 10 | 1 | 2 | 25 | 2 | 250 | x2 |
| EPSILON | 14 | 2 | 2 | 25 | 2 | 250 | x3 |
| DELTA | 16 | 2 | 2 | 25 | 1 | 200 | x3 |

A level's difficulty step is its number, up to the zone's ceiling (the levels go on). The speed adds
quarters to new asteroids on top of those the difficulty gives; the wave is its size at the lowest
difficulty (one more every second step, at most 3); the delay is how long the screen stays clear before
the next wave; the drift shift makes loose ore drift at the sine value >> it (1 is twice as fast as 2);
the life is how many updates loose ore lasts; and the pay multiplies what each piece pays at delivery and
in the count (not the mission bonus). Each zone keeps its own level and steps: leaving and returning
resumes them, and a new game forgets them. To tune a zone, change its row in `tools/tables.js` and run
`node tools/tables.js`. The Spectrum has the same table (in the slow block) and record
(`z80/game/zone.asm`, `docs/spectrum.md`, "Zone parameters").

### The ships for sale

`js/game/shop.js` and `js/platform/shop.js`. SHIPS opens a second page of the building screen (the
same state, with `BUILD_PAGE` set to 1: the state masks are one byte and all 8 bits are used). The
arrow starts on the ship flown; W and S move it, and BACK (or Space on it) returns to the SHIPS line.

| A ship's line says | When |
|---|---|
| FLYING | it is the ship flown |
| OWNED | bought, not flown: Space flies it, free |
| its price and CR | its zone is complete (its bit in `BUILD_SALE`): Space buys it if the credits cover the price, and flies it |
| LATER | its zone is not complete |

Prices (`SHIP_PRICES`): Hauler 500, Tank 1,200, Fighter 2,500, each a sixteenth less for every point
the shipyard takes off (up to 5 points: the price falls to 69%). Changing ship touches no fuel,
hull, cargo or credits. Buying sounds as any change of credits does.

The Spectrum has the same page (`z80/game/shop.asm`, `docs/spectrum.md`, "The ships page"), with the readout and
the factory's NEXT line (`intent/port/ship/shop.md`).

An empty bar costs 80 credits to fill, the price of 8 pieces of ore. Buying stops when the
bar is full or the credits run out. On docking, a tank below `FREE_FUEL` (a quarter) is
topped up to it for nothing. It is not added to what is there, so returning again and again
does not fill the tank.

New ships are sold here (`intent/game-flow/mothership-shop.md`). Rockets are unlimited, so there is no ammunition.

## Buildings

The logic is `game/buildings` and the screen `platform/build`, in both trees; on the Spectrum the
logic is in bank 0 and the screen in the slow block. BUILD is the line under LAUNCH.

A zone has 3 buildings of 3 levels. There are 6 zones, chosen on the map (below). A zone with all three at level 3 is complete.

Every piece delivered pays credits and counts towards the level as before, and also joins the
**ore stock**, which stops at 9999 of each type. Building takes from the stock.

| Level | Favoured ore | Each other ore |
|---|---|---|
| 1 | 6 | 2 |
| 2 | 12 | 4 |
| 3 | 19 | 7 |

The shipyard favours ore type 1, the fuel refinery type 2, the munitions factory type 3. The
table is `BUILD_COSTS`.

**Discounts.** One press of BUY FUEL or REPAIR HULL gives 8 points. Building means fewer are
charged for, counting that building's levels in every zone (`PAID_POINTS`). Fuel follows the
refinery and repair the shipyard. The paid points come first.

| Levels built | 0 | 1-2 | 3-5 | 6-10 | 11-15 | 16-18 |
|---|---|---|---|---|---|---|
| Credits for a press | 8 | 7 | 6 | 5 | 4 | 3 |

The munitions factory also improves every ship's rocket (`docs/weapons.md`), and the shipyard
lowers the prices of ships as well as repairs. A new game has nothing built and an empty stock.

The building screen fills all 24 rows, so the status panel is hidden while it shows, as for the
ore countdown, and comes back when it is left. A blank row separates each line of text. It is a
table whose columns are the four ores, their icons drawn once at the top. The first row is the ore in stock. Each building has its graphic (as on the map), name and
level, and under it a COST row: what its next level takes of each ore, in the same columns, or
COMPLETE at the top level. Each ore's column has its own colour (`ORE_INKS`): red, green, cyan
and yellow, for its icon, its stock and its costs.

```
        BUILD  ALPHA
                      ◇     ▫     ✕     △
IN STOCK           0012  0008  0008  0008

> SHIPYARD                      LEVEL 0

  COST                06    02    02    02
```

## The zone map

Six zones in two rows of three, joined by lines, named ALPHA, BETA, GAMMA, DELTA, EPSILON and
ZETA. The map fills all 24 rows, so the status panel is hidden while it shows, as on the building
screen. Under each name, after a blank row, are its three buildings, 16x16
icons, a cell apart, of our own (4 character cells each, `BIG_OUTLINES` and `BIG_ICONS`, written by
`tools/icons.js`). One not yet built is an outline in the dim white; once built it is filled in,
coloured cyan, yellow or magenta in all 4 cells, with its level two rows below. The building screen uses the
smaller 8x8 graphics. Each name is in its own colour: ALPHA red,
BETA green, GAMMA cyan, DELTA yellow, EPSILON magenta, ZETA white, all bright. A zone with all three at
level 3 shows DONE, and an arrow after its name marks the zone the player is in.

**Opening zones.** Only ALPHA is open in a new game (`BUILD_OPEN`, a bit for each zone). Completing a
zone opens the next on the spine, ALPHA, BETA, GAMMA, ZETA, EPSILON, DELTA (the way the map's lines run:
`ZONE_NEXT`), and puts a ship on sale (`BUILD_SALE`, from `ZONE_SHIP`: the Hauler after ALPHA, the Tank
after BETA, the Fighter after GAMMA; the ships page sells them). A zone not open is drawn
in dark blue, name and icons. The frame can rest on it, but Space does nothing. Open zones can be visited
again at any time.

**The notice.** The building that completes a zone replaces the building table with ZONE COMPLETE, the
zone's name and which zone is now open (or EVERY ZONE IS COMPLETE after DELTA), with a fanfare
(`EFFECT_FANFARE`, with the buy sound). While it shows only Space does anything: it clears the notice
(`BUILD_NOTICE`, the zone + 1) and shows the table again.

W, A, S and D move the frame along the lines, and Space picks. After a move the frame waits
`MAP_DELAY` (14 updates, over half a second) before it can move again, so it cannot race across the
map and each move's ping (`EFFECT_PING`, 12 updates long) is heard in full. Every zone can be reached and
chosen. From the title it starts a new game there. From TRAVEL it moves there and returns to the
mothership: credits, cargo, stock, fuel and hull go along, and each zone keeps its own
buildings and level number. Travelling to another zone starts a fresh level there, with that zone's figures; picking
the zone already in hand keeps the level as it was. The logic is `game/map` and the drawing `platform/map`, in both trees; on the Spectrum
they are in the slow block.

Completing all six wins the game ("Victory", below).


## Zone turrets

From level 3 in ALPHA, BETA and GAMMA, and from level 1 in ZETA, EPSILON and DELTA, a zone has turrets (`intent/enemies/contested-zones.md`). They arrive 10 seconds (250 updates) after the
level starts, and again after each launch, at different places of the zone's four (`ZONE_TURRET_PLACES`), chosen with
the game's random numbers. A destroyed one stays gone until the next level (`STATS_TURRETS` counts those left).

| Zone | Turrets | Hits | Range (pixels) | Fires every |
|---|---|---|---|---|
| ALPHA | 1 | 1 | 64 | 5 s |
| BETA | 1 | 1 | 80 | 4 s |
| GAMMA | 1 | 2 | 80 | 3 s |
| ZETA | 2 | 2 | 96 | 3 s |
| EPSILON | 2 | 3 | 112 | 2.5 s |
| DELTA | 2 | 3 | 120 | 2 s |

**Armour.** The turrets of ZETA, EPSILON and DELTA are armoured, drawn with sides two pixels thick. A blast smaller than
size 2 does nothing to them but a plink: the Fighter's rocket is size 2, and the others reach it only with every munitions
level built, so in practice only the Fighter can destroy one. A level there also needs them destroyed (below).

**The goal in the last three.** In ZETA, EPSILON and DELTA a level with turrets is finished only when its ore is delivered
**and** its turrets are destroyed (`STATS_GOAL`, `levelComplete`). The mothership screen says TURRETS LEFT and how many.
Until such a level has been finished in a zone, BUILD does nothing there (LOCKED, WIN A TURRET LEVEL); it then stays
open (`BUILD_BEATEN`), and a password with a building in the zone keeps it open. A password keeps no level numbers, so
with nothing built there the zone is locked again. While a zone with two turrets has any left, a wave is at most 2
asteroids. Each zone's screen says when its turrets come and whether they must be destroyed.

## Pacing

`node tools/pacing.js` prints how long each zone takes, from the tables, so that the length of a zone is chosen on
purpose (`intent/progression/pacing-tool.md`). It does not play the game. For each zone, in the order they open:

- **ore**: what the three buildings cost at all their levels (`BUILD_COSTS`, 228 pieces: 63 of each of three types and 39 of the
  fourth);
- **levels**: how many levels deliver enough of every type. A level asks for `2 + difficulty` of each type, plus 1.5 on
  average (the random part), and the difficulty rises one a level up to the zone's ceiling (`ZONE_TABLE`). The tool assumes the
  player delivers exactly what each level asks;
- **credits**: what those levels pay: the pieces times 10 times the zone's pay, and the 100 mission bonus for each level;
- **minutes**: levels times `ASSUMED.minutesPerLevel` (2.5, a guess: set it from play);
- **ship, price, extra**: the ship the zone puts on sale, its full price, and how many more levels it would take to
  afford it from what the zone paid (0 when the zone paid enough).

A zone outside 20 to 30 minutes is marked. The tool exits with an error, and `tests/pacing.test.js` fails, when a zone is
below 10 or above 60 minutes. To tune: change `BUILD_COSTS`, `ZONE_TABLE` (ceiling and pay) or `SHIP_PRICES` in
`tools/tables.js`, run `node tools/tables.js`, then `node tools/pacing.js`.

What it shows now: every zone takes 9 levels (22.5 minutes), because the buildings cost the same ore in every zone and a
zone starts at difficulty 0, so the ceiling never matters; zones differ only in pay (1, 1, 2, 2, 3, 3 times). A zone pays
3,480 to 9,000 credits against ships of 500, 1,200 and 2,500, so every ship can be bought the moment it is on sale.

## A zone's screen

Space on an open zone on the map (at the start, or from TRAVEL) does not start the level at once: it shows that zone's screen
(`js/platform/zonescreen.js`, `intent/zones/zone-screens.md`), and Space on that goes on, to the level or back to the mothership. The screen
has the zone's name in its colour, a picture in white lines (`ZONE_PICTURES`, drawn in a 192 by 80 box), OBJECTIVE (the same in
every zone: build the three buildings to level 3) or, once the zone is complete, COMPLETE and a word to farm it, and NEW HERE: two
lines on what the zone does that the earlier ones did not (from its row of `ZONE_TABLE`, and tough asteroids in GAMMA). It is the map's
`BUILD_PAGE` 2, not a state. The Spectrum has the same screen. To see all six drawn at once in the browser, open `zone-preview.html`.

## Passwords

`js/game/password.js`, `intent/zones/passwords.md`. A password is the game's progress as 16 letters (no I, O, 0 or 1), in groups
of four. Ten bytes: the 18 building levels (2 bits each), the ships owned (3), the zone (3) and the credits in hundreds (6, so at
most 6,300), then two zero bytes, then a Fletcher checksum of those eight. Each byte is rotated left 3 and XORed with a key
(`PASSWORD_KEY`), and the 80 bits are written 5 to a letter (`PASSWORD_LETTERS`). The zones open and the ships on sale are worked
out from the levels, so a code cannot claim more than the buildings say. Not kept: ore, fuel, hull, the ship flown (the Scout) and
the credits under 100. Any one wrong letter is refused (a guarantee of the checksum and the zero bytes, tried for every letter in
`tests/password.test.js`), and so is a code for a zone that is not open or a ship that is not on sale.

- **Seeing it:** CODE, the seventh line of the mothership menu, opens page 3 (`PAGE_CODE`) of the building screen, which shows the code as it
  is now. Space goes back.
- **Typing it:** the title has NEW GAME and PASSWORD (W S, Space). The entry uses only the game's own keys: W and S change the
  letter, D and A move along, Space tries the code, M gives up. A bad code says BAD CODE; a good one starts a new game in that state,
  at the map with the cursor on its zone. The title's `STATE_CURSOR` is 0, 1 or 2 (typing); the letters are the `password` record.

## Victory

`js/platform/victory.js`, `intent/progression/victory.md`. Completing the last zone on the spine (DELTA, whose `ZONE_NEXT` is `NO_ZONE`)
sets `BUILD_BUILT` to 3 (1 built, 2 completed a zone) and shows the zone-complete notice as for any zone. Space on that notice, for the last
zone only, goes to page 4 (`PAGE_WIN`) of the building screen, and Space on that goes back to the building table, so play goes on. The
page has YOU WIN in DELTA's colour, a picture of lines (`VICTORY_PICTURE`, drawn in the same 192 by 80 box as a zone's), the ships owned
(of 4) and the levels reached in all six zones added up, and a word that the zones stay open. The sound is `EFFECT_VICTORY`, a longer
rising run than the fanfare, asked for in place of it (with the buy sound). It happens once for each game and not after a password: the
event is a building completing the last zone, which a restored game does not have. There is no flag in the password.
On the Spectrum `z80/platform/victory.asm` (slow block, about 330 bytes with its words) draws it; the picture is in the high block with the zones'. `buildings_update`, `game_building` and `events.asm` do the page, the value 3 and the sound.
