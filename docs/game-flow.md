# Game flow

## States

```
TITLE --space--> PLAYING --M--> RETURNING --countdown--> TALLY --space--> MENU --launch--> PLAYING
                    |               |
                    +--ship destroyed--> OVER --space--> TITLE
```

With nothing aboard, the countdown goes straight to the menu.

`js/game/state.js` holds the state byte and a table of the changes allowed; `change` refuses
any other. `js/game/game.js` holds every record in the game, and `update` runs one update of
the current state.

| State | Now |
|---|---|
| Title | The name and "PRESS SPACE". Space starts a new game |
| Playing | The game |
| Returning | The game, with the controls locked and a countdown |
| Tally | The ore countdown (below) |
| Menu | The mothership screen: buy fuel and repairs, then launch |
| Game over | "GAME OVER" and "PRESS SPACE". Space goes to the title |

After the ship is destroyed the game plays on for `GAME_OVER_DELAY` (50 updates, 2 seconds)
so the wreck is seen. A new game resets every record. The random numbers carry on, so it is
not a repeat of the last one.

The text screens do not move: each buffer is cleared and drawn once when the state changes.

## Levels

Each level asks for an amount of each of the 4 ore types. The panel shows how many of
each are still to be collected. `js/game/level.js` chooses the amounts, counts deliveries and says when
the level is complete.

Difficulty goes up one step with each level, and stops at `DIFFICULTY_MAX` (15), level 16.

| What | Rule | Constants |
|---|---|---|
| Ore of each type | 2, plus 1 per step, plus 0-3 at random | `ORE_REQUIRED_MIN`, `ORE_REQUIRED_SPREAD` (a mask: 1, 3, 7 or 15) |
| Asteroids in a wave | 2, then 3 from level 3 | `WAVE_SIZE_MIN`, `WAVE_SIZE_MAX` |
| Speed of new asteroids | A quarter faster every 4 levels, up to 3 quarters | `SPEED_STEPS_MAX` |

So level 1 asks for 2-5 of each type, and level 16 on for 17-20. Ore is delivered by returning to the mothership (below).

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
| 10 credits for every piece, needed or not | `CREDITS_PER_ORE` |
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

An empty bar costs 80 credits to fill, the price of 8 pieces of ore. Buying stops when the
bar is full or the credits run out. On docking, a tank below `FREE_FUEL` (a quarter) is
topped up to it for nothing. It is not added to what is there, so returning again and again
does not fill the tank.

Rocket ammunition and modules will be sold here (`intent/game-flow/mothership-shop.md`).
