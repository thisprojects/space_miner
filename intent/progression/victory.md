# Victory

Status: done (part 1 the browser, part 2 the Spectrum)
Depends on: zone-opening, zones/zone-screens, zones/passwords
Estimated size: part 1 (the browser) about 250 lines; part 2 (the Spectrum) about 300

## Intent
Completing the last zone ends the climb with a finish, not a quiet menu. The game does not end: the zones stay open, so the
player can farm on.

## Scope
- In: a victory screen when the last zone on the spine (DELTA) is completed, with a picture and the player's totals; a victory
  sound; then the building screen as before.
- Out: a score table, an ending story, a "game won" mark in passwords (see below), a new state.

## Behaviour (decided)
- **When.** On the update a building completes DELTA. The last zone is the one whose `ZONE_NEXT` is `NO_ZONE`. It happens once for
  each game: a zone can only be completed once (levels stop at 3), and a game restored from a password has no building going
  up, so it shows nothing. Completing DELTA again needs a new game, which is a new win.
- **Where it shows.** After the zone-complete notice, not instead of it. Space on the notice, which today goes back to the building
  table, goes on to the victory page when the zone just completed was the last one; Space on that goes back to the table. No new
  state: it is page 4 (`PAGE_WIN`) of the building screen, as the ships page is page 1 and the code page 3.
- **What it shows.** YOU WIN in DELTA's colour, a picture of lines, then two figures: the ships owned (of 4) and the levels reached
  in all six zones added up (`ZONE_LEVEL`, kept as decimal digits, so added with `addDigits`). Then THE ZONES STAY OPEN, KEEP
  MINING, and SPACE GO ON. The picture is first drafted by me, reviewed in `zone-preview.html`'s way (a throwaway page), like the
  zone pictures.
- **Sound.** A new effect `EFFECT_VICTORY`, longer than `EFFECT_FANFARE` (about 1.5 seconds, a rising run of the existing tones),
  asked for in place of the fanfare: `BUILD_BUILT` gets a value 3 (the building completed the last zone) beside 1 (built) and 2
  (completed a zone), and the events ask for the victory effect on 3. Within the sound budget (`docs/sound.md`): it only plays on
  the mothership screens, where nothing else does.
- **Passwords.** No "won" bit. A game is won when the last zone is complete, which a code's levels already say, and the win screen
  is an event, not a state. The old intent said the password "shows once, marking the game won": dropped, because a code is
  shown on demand on the CODE page, and its two spare bytes must stay zero.

## Where it lives (Spectrum)
The victory screens go in the **slow block**, on their own page of the building screen, as the zone screens did before them:
- code (`victory_draw`), about 250 bytes, using `build_centred`, `line_draw` and `text_number`, which exist;
- words, about 120 bytes;
- the picture, a line list like a zone picture (a count and up to 40 lines of 4 bytes = 161 bytes), **in the slow block if it fits**.
  The slow block has 560 bytes free, so code, words and picture together (about 530) would leave almost nothing. So: code and words
  go in the slow block, and the picture is generated with the zone pictures (`picture: true` in `tools/tables.js`) into the high
  block (4,883 free), unless the build shows 200 or more bytes free in the slow block afterwards, when it moves there. The build
  report decides, not a guess.
- No fast memory: nothing here runs in play. `build_key` gets the page, as it did for the zone screen, so both buffers draw it.
- Sound: one more effect in the table (the effects' data is in the fast block: a few bytes; check the 860 free).

## Acceptance criteria
- [x] It appears once, on the update that completes the last zone, after the notice, and not on completing any other zone.
- [x] It does not appear after a password is entered, nor when a building is built in a zone already complete.
- [x] After it the game goes on as before: the building table, the mothership, farming.
- [x] The two figures are right (ships owned; the sum of the levels reached).
- [x] The victory sound plays once, and the fanfare does not play with it.
- [x] The Spectrum draws the same screen as the browser (picture, words, colours), and replays still match.

Ticked 2026-12-25 against the tests (509 Node and 237 Fuse, all passing).

## Tests
Node: reaching it (DELTA completed through the spine), once only, not on other zones, not after a password; the totals; the page
and Space flow; the effect asked for; the screen text and the picture's lines in range. Fuse: the page drawn against JavaScript,
the state flow (`states.fuse.js`), the effect against the JavaScript events (`events.fuse.js`), and a tape test that the page and
its picture come from the slow and high blocks.

## Documentation
`docs/game-flow.md` (the victory screen), `docs/sound.md` (the effect), `docs/spectrum.md` (the page, where the picture is),
`docs/memory.md`, `progress.md`.

## Split
Part 1: the browser (page, flow, events, effect, picture, tests). Part 2: the Spectrum (the page's drawing, the effect in the
Z80 table, the picture table, `build_key`, tests). Written so the recorded games still match: no recording completes DELTA.

## Open questions
- The victory picture: a ship at a gate of stars is my first draft; the user may want another.
- Whether to show total play time (there is no clock in the game, so no).

## As built (part 1)
- `PAGE_WIN` (4) and `EFFECT_VICTORY` (17, `EFFECT_COUNT` 18) in both trees' constants; `BUILD_BUILT` 3; `updateBuild` goes to the
  victory page on Space on the last zone's notice; `Game.update` takes Space on the page back to the buildings; `events.js` asks
  for the victory sound instead of the fanfare.
- `js/platform/victory.js` (`drawVictory`, the totals), `VICTORY_PICTURE` in `tools/tables.js` (`jsOnly`, `picture`: for part 2, it goes
  in the high block), and `zone-preview.html` draws it last, so the picture can be reviewed (first draft: the ship flying through a
  gate of two posts and an arch, among stars).
- `tests/victory.test.js` (7 tests). The Z80 effect table has the new row (8 bytes in the fast block, 14,252 used); events and effects
  tests pass with it.

## As built (part 2)
- `z80/platform/victory.asm` (`victory_draw`, slow block, with its words) uses `zonescreen_picture`, split out of `zonescreen_draw`; the
  picture `VICTORY_PICTURE` is in the high block with the zones' (`picture-tables.asm`). The build report decided: the slow block would
  have had 232 bytes free, too few for the picture, so it stays in the high block.
- `buildings_update` goes to `PAGE_WIN` on the last zone's notice and sets `BUILD_BUILT` 3; `game_building` takes Space on the page back to
  the table; `events.asm` asks `EFFECT_VICTORY`; `build_enter`/`build_values` draw and leave the page alone.
- Memory: fast 14,263 of 15,104, slow 7,964 of 8,192 (228 free), high 4,750 of 9,472.
- Tests: victory page against JavaScript (3 cases) in `zonescreen.fuse.js`; notice and page cases in `states.fuse.js`; events with `BUILD_BUILT`
  0-3; tape test for the page. Whole-game tests use a `victory_draw` stub in `password-stubs.asm`.
