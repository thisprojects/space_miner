# Pixel and object counts

Status: done
Depends on: lines, erasing, foundation (game loop)
Estimated size: 150 lines

## Intent
Show what each update costs, so designs that would not fit are seen early.

## Scope
- In: line pixels per update, active objects, bytes cleared, over-limit flag passed to the
  game loop.
- Out: real Z80 timing.

## Target hardware
A development aid for the prototype only. The limit of 500 line pixels comes from `spectrum/timing.md`.
The counts are shown outside the game screen, so they cost nothing and use no panel space.

## Acceptance criteria
- [x] Counts are correct and reset every update.
- [x] Going over 500 is visible and slows the loop.

## Tests
Known shapes give known counts; the flag at 500 and 501.

## Documentation
What the counts mean, in `docs/display.md`.
