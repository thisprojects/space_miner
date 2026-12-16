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
The tune is written in the Music Editor of `~/zx-editor` (`zxe/utils/musicExport.ts`), which
exports Z80 assembly: a period table, 16-step instrument volume envelopes, patterns of 5 bytes a
row (note, instrument, volume, effect, parameter) for each channel, an order table, and a
50 Hz `music_tick` player (`examples/music/music_player_demo.asm`). Things to settle:
- The space. At 5 bytes a row, 64 rows over 3 channels is 960 bytes a pattern; a few patterns
  would pass the 2 KB proposal. Packing the rows (a note and an instrument in 2 bytes, or
  skipping empty rows) may be needed, and is part of this feature.
- The player is called every 50 Hz frame (each game update is 2 frames), and its notes use the
  editor's period table, which is clock / (16 * period) as in `docs/sound.md`.
- Its mixer byte uses 1 for "on" inside the player and inverts it before the write; our chip
  takes the chip's own 0 for on.
