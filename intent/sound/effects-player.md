# Effects player

Status: done
Depends on: ay-chip, foundation (tables, game loop)
Estimated size: 250 lines

## Intent
Game code asks for an effect by number, and the player turns it into register values.

## Scope
- In: effect tables, the three channels, priorities.
- Out: the effects themselves.

## Target hardware
Called once per update. Each effect is a row of 8 bytes (a tone that slides, a fade and some
noise), not a table of register values for every step: it is much smaller. At most three
channels are stepped, so the cost is small and bounded. It must be measured with the rest
of the budget (`spectrum/timing.md`).

## Acceptance criteria
- [x] A higher priority effect takes a channel from a lower one, never the reverse.
- [x] The same requests give the same register values on every platform.

## Tests
Register output step by step; all channels busy.

## Documentation
Effect table format, in `docs/sound.md`.
