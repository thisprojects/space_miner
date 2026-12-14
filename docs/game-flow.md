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
