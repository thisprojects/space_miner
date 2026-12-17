# The zone map: choosing and changing zone

Status: done (the opening of zones is a change still to build: `progression/overview.md`)
Depends on: buildings, game-flow (states)
Estimated size: 450 lines, in the browser. The Spectrum is a port intent of its own.

## Intent
The player picks one of 6 zones (ALPHA to ZETA) after pressing start, and can move to another from the
mothership. One map serves both, and shows what is built in each zone.

## Scope
- In: the map screen, its three building graphics, a new state reached from the title and from a
  new TRAVEL line of the mothership menu, and the current zone.
- Out: contested zones, the victory screen, the Spectrum.

## The screen
The zones are boxes joined by lines, in two rows of three:

```
              CHOOSE A ZONE

      ALPHA ------ BETA ------ GAMMA
      S F M        S F M        S F M
        |            |            |
      DELTA ----- EPSILON ----- ZETA
      S F M        S F M        S F M

          W A S D MOVE   SPACE GO
```

- `S`, `F` and `M` stand for our own 16x16 icons (2 by 2 cells): a shipyard, a fuel refinery and a
  munitions factory. Under each is its level, 1 to 3. A building not yet built is an outline in the dim white; built, it is filled and
  coloured.
- Each zone's name has its own colour (red, green, cyan, yellow, magenta, white, all bright).
  On the Spectrum that is 30 more colour cells, so the tint lists grow to 104 cells and both
  now sit in the body of the fast block (the free space at `0xBB00` was too small).
- The chosen zone has a frame round it. The zone the player is in is marked with an arrow.
- A complete zone is marked as such.
- A zone not yet open is drawn dim (name and icons). The frame can rest on it, but Space does
  nothing there (`progression/overview.md`). Only ALPHA is open in a new game.
- The lines are drawn with the line routine.

## Behaviour
- Space on the title opens the map, on ALPHA. Space there starts the game in the zone chosen.
- TRAVEL, under BUILD, opens it on the current zone. Space moves there and returns to the
  mothership menu; choosing the current zone leaves things as they were.
- After a move the frame waits `MAP_DELAY` (14 updates) before it can move again (one byte,
  `BUILD_DELAY`). Pressing against an edge starts no wait, and Space is never delayed.
- W, A, S and D move along the lines. The lines show the way the cursor moves: any zone can be
  reached, from any other; only open zones can be chosen.
- Moving is free. Credits, cargo, the ore stock, ships, fuel, hull and the level go with the
  player, and each zone keeps its own buildings.

## Target hardware
Three 16x16 icons, each as an outline and filled (192 bytes), the 6 zone names, the positions of 6 zones and 7 lines, all for the slow block. The map covers the status panel, as the building screen does. The map
is drawn once into each buffer; only the frame moves. The state table gains one state.

## Acceptance criteria
- [x] A game starts in the zone chosen, and the building screen names it.
- [x] From the mothership the player can move, and nothing carried is lost.
- [x] Each building shows at its level, in its own zone.
- [x] The cursor stops at the edges of the map.

## Tests
The cursor, start and travel, the allowed state changes, and the picture.

## Documentation
The screen and states, in `docs/game-flow.md`.

## Decided
- The level (ore asked, asteroid speed) carries on when moving.
- Completing all 6 zones wins the game, with a short victory screen.
- The map is the only picture of the zones: there is no separate screen for each.
