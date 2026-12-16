# Game flow: section overview

## Design
- A level requires a random amount of each of the 4 ore types.
- The level is complete when all of it has been delivered to the mothership.
- "Return to mothership" is a key, usable at any time. The mothership is not flown to.
- A partial delivery is paid for and counts towards the level.
- The mission bonus is earned only by completing the level on the first go.
- Returning takes a countdown, with the ship frozen and still vulnerable.
- The main reasons to return are low fuel and hull damage. Both cost credits to restore.
- Losing the ship ends the game.
- Each piece is worth a fixed number of credits, spent at the mothership on fuel, repairs, rockets and modules.
- A new wave of asteroids arrives when the screen is clear.

## Build order
1. `states.md`
2. `level-requirements.md`
3. `waves.md`
4. `mothership-return.md`
5. `game-over.md`
6. `mothership-menu.md`
7. `mothership-shop.md` (after modules and rocket types)
8. `ore-countdown.md`, then `spectrum/slow-ram.md` and `port/game-flow/ore-countdown.md`
