# Mothership menu

Status: done
Depends on: mothership-return
Estimated size: 250 lines

## Intent
One screen, after every return, where the player spends credits and launches again.

## Scope
- In: delivery summary, refuel, repair, free fuel, launch.
- Out: rocket ammunition and modules (`mothership-shop.md`).

## Target hardware
A text screen using the 8x8 font. Prices are constants in the type tables.

## Acceptance criteria
- [x] The player chooses how much to refuel and repair.
- [x] Nothing can be bought without enough credits, and credits never go below zero.
- [x] A tank below a quarter is always topped up to it.

## Tests
Exact, insufficient and surplus credits; full bars.

## Documentation
Menu controls and prices, in `docs/game-flow.md`.

## Decisions
1 credit for each step of a bar, 8 steps to a press. Free fuel tops the tank up to a quarter.
Buying rockets and modules was split into `mothership-shop.md`.
