# Game flow

## States

```
TITLE --space--> PLAYING --M--> RETURNING --countdown--> MENU --launch--> PLAYING
                    |               |
                    +--ship destroyed--> OVER --space--> TITLE
```

`js/game/state.js` holds the state byte and a table of the changes allowed; `change` refuses
any other. `js/game/game.js` holds every record in the game, and `update` runs one update of
the current state.

| State | Now |
|---|---|
| Title | The name and "PRESS SPACE". Space starts a new game |
| Playing | The game |
| Returning, menu | Allowed by the table, but nothing leads to them yet |
| Game over | "GAME OVER" and "PRESS SPACE". Space goes to the title |

After the ship is destroyed the game plays on for `GAME_OVER_DELAY` (50 updates, 2 seconds)
so the wreck is seen. A new game resets every record. The random numbers carry on, so it is
not a repeat of the last one.

The text screens do not move: each buffer is cleared and drawn once when the state changes.

## Levels

Each level asks for an amount of each of the 4 ore types. The panel shows it as
delivered/required. `js/game/level.js` chooses the amounts, counts deliveries and says when
the level is complete.

Difficulty goes up one step with each level, and stops at `DIFFICULTY_MAX` (15), level 16.

| What | Rule | Constants |
|---|---|---|
| Ore of each type | 2, plus 1 per step, plus 0-3 at random | `ORE_REQUIRED_MIN`, `ORE_REQUIRED_SPREAD` (a mask: 1, 3, 7 or 15) |
| Asteroids in a wave | 2, then 3 from level 3 | `WAVE_SIZE_MIN`, `WAVE_SIZE_MAX` |
| Speed of new asteroids | A quarter faster every 4 levels, up to 3 quarters | `SPEED_STEPS_MAX` |

So level 1 asks for 2-5 of each type, and level 16 on for 17-20. The wave size and speed are
worked out here but used by the waves feature. Nothing can be delivered until the mothership
return is built.
