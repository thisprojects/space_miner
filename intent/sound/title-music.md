# Title music

Status: draft
Depends on: ay-chip, game-flow (states)
Estimated size: 300 lines

## Intent
An original tune plays on the title screen.

## Scope
- In: a small pattern player, one original tune, stopping when the game starts.
- Out: music during play.

## Target hardware
Called every frame on the title screen, where time is plentiful. Tune data should stay
under 2 KB (proposal), so it fits in bank 2.

## Acceptance criteria
- [ ] The tune loops on the title screen and stops cleanly.

## Tests
Register output for the first notes; looping; stopping.

## Documentation
Tune format, in `docs/sound.md`.

## Open questions
The user writes the tune in their own ZX Spectrum audio tracker. Still to find out: the
tracker's export format, which the pattern player must read.
