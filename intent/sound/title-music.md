# Title music

Status: done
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
- [x] The tune loops on the title screen and stops cleanly.

## Tests
Register output for the first notes; looping; stopping.

## Documentation
Tune format, in `docs/sound.md`.

## Decisions
- The tune is written in the Music Editor of `~/zx-editor` and exported as `music/title.asm`.
  `tools/music.js` packs it (`docs/sound.md`). The file there now is a placeholder.
- The editor's effect columns and noise are not played.
