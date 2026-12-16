# Ore countdown screen

Status: done
Depends on: mothership-return, sound/effects
Estimated size: 450 lines (the JavaScript prototype; the port is `port/game-flow/ore-countdown.md`)

## Intent
After a return the player watches each ore turn into credits, one type at a time, before the
screen where fuel and repairs are bought.

## Scope
- In: a full screen between the return countdown and the mothership menu, a count for each ore
  type, a coin beep for each lot of credits, a skip.
- Out: any change to what a delivery pays, and to the mothership menu.

## The screen
It fills all 24 rows: the status panel is hidden, and comes back with the menu.

```
          ORE DELIVERED

               ORE   CREDITS
    [ore 1]   0000    000050
    [ore 2]   0002    000010
    [ore 3]   0004    000000
    [ore 4]   0000    000000

    BONUS             000000
    TOTAL             000060

           SPACE
```

Each ore row shows its shape, the pieces still to count, and the credits counted for it.

## The count
- The types are counted one after another, never at once.
- One step moves one piece: the pieces go down by 1, and the row and `TOTAL` go up by
  `CREDITS_PER_ORE`. Each step plays the coin beep.
- A step every 3 updates (0.12 s), with a pause of 12 updates between types. A type with none is
  passed over at once.
- After the last type the mission bonus, if paid, is added in one lot.
- Space during the count jumps to the final figures. Space again opens the menu. The screen does
  not move on by itself.
- With nothing aboard the screen is left out, and the menu opens as now.

## How it works
The delivery is paid in full as now, at the end of the countdown. This screen only shows it: a
`Tally` record takes a copy of the four counts before the cargo is cleared, and counts it down.
So skipping cannot change what the player has, and no payment rule moves.

A new state, `STATE_TALLY`, sits between `STATE_RETURNING` and `STATE_MENU`. The logic is in
`js/game/tally.js` and the drawing in `js/platform/tally.js`. The events module sees a step and
asks for the beep; the level-complete sound still plays as the menu opens.

The coin beep is a new effect, `EFFECT_COIN`: a very short rising note, high pitched. It must end
before the next step, because a request for an effect that is still playing is ignored.

## Target hardware
No multiply: a step is a decimal subtract and add. The screen is text, and only the digits that
change are redrawn. Entering and leaving redraw the whole screen, in both buffers. The record is
31 bytes.

## Acceptance criteria
- [x] Returning with ore shows the screen before the mothership menu.
- [x] The types count one after another, pieces down as credits go up.
- [x] Each lot of credits beeps.
- [x] The final total equals what the delivery paid, bonus included.
- [x] Space skips to the end, and a second press opens the menu.
- [x] The status panel is right again on the menu.

## Tests
No ore, one type, all four, the bonus, skipping at any point, the beep on each step, and the
totals against the payment.

## Documentation
The screen and its timing in `docs/game-flow.md`, the beep in `docs/sound.md`.

## As built
Counts show 4 digits, as more than 99 pieces can be aboard. In JavaScript the numbers are all
redrawn each update; the port redraws what changes.
