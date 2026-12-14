# Effects player

Status: draft
Depends on: ay-chip, foundation (tables, game loop)
Estimated size: 250 lines

## Intent
Game code asks for an effect by number, and the player turns it into register values.

## Scope
- In: effect tables, the three channels, priorities.
- Out: the effects themselves.

## Target hardware
Called once per update. Each effect is a table of register values per step. At most three
channels are stepped, so the cost is small and bounded. It must be measured with the rest
of the budget (`spectrum/timing.md`).

## Acceptance criteria
- [ ] A higher priority effect takes a channel from a lower one, never the reverse.
- [ ] The same requests give the same register values on every platform.

## Tests
Register output step by step; all channels busy.

## Documentation
Effect table format, in `docs/sound.md`.
