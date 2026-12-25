# Passwords

Status: done, in the browser and on the Spectrum. A password with a building in ZETA, EPSILON or DELTA also leaves BUILD open there
(`BUILD_BEATEN`, not stored: worked out from the buildings; `enemies/contested-zones.md`).
Depends on: buildings, choose-zone, progression
Estimated size: 350 lines

## Intent
The player can write down a code and go back to that point in a later game. A game over
still resets everything, but the latest code is held while the machine is on and CONTINUE restores it (`continue.md`).

## Scope
- In: encoding the building state and chosen zone into a password, a new one shown after
  each building is built, entering one on the title screen, and rejecting a bad one.
- Out: saving to tape or a file.

## Behaviour
- The state is 18 building levels (2 bits each, 5 bytes), the zones open (3 bits), the ships
  owned (3 bits), the zone and a checksum: about 10 bytes, shown as 16 letters from a 32-letter
  alphabet. A new one is shown whenever a zone is completed.
- The scramble uses XOR, add and rotate only. A password with a wrong checksum is refused.
- Credits are kept coarsely (about 3 bits, in steps of 100 credits, rounded down), which adds
  under a byte. The ore stock is not kept: a restored game starts with an empty stock.
- Entry uses the keyboard routines and our font: letters in, delete, and Space to accept.

## Target hardware
About 200 to 400 bytes of code and no per-frame cost, so it can live in contended RAM.

## Acceptance criteria
- [x] Every reachable state encodes and decodes to itself.
- [x] Any single changed character is refused.
- [x] JavaScript and Z80 give the same password for the same state.

Ticked 2026-12-25 against the tests (509 Node and 237 Fuse, all passing). The round trips are over random states, not every one.

## Tests
Round trips for random states, every one-character change, and the same passwords in Fuse.

## Documentation
The format, in `docs/game-flow.md`.

## Open questions
- The size of the coarse credit step: tune by play.
- (Decided: ships owned are kept, and so are the zones open, so a password is a real checkpoint.)

## How it is built (decided)
- **Format.** 10 bytes, 16 letters of 5 bits from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`. Bytes 0-5 hold the state: 18 levels of 2
  bits (4 to a byte, bytes 0-3 and half of 4), the ships owned (Hauler, Tank, Fighter: 3 bits), the zone (3 bits) and the
  credits in hundreds (6 bits, at most 6,300). Bytes 6 and 7 are zero. Bytes 8 and 9 are a Fletcher checksum of bytes 0-7.
  Each byte is scrambled by a rotate left of 3 and an XOR with its own key (`PASSWORD_KEY`, generated).
- **Why every single wrong letter is refused.** A letter covers at most 2 neighbouring bytes, and the Fletcher sums catch any
  change to two neighbours; a change to byte 6 or 7 is refused by the zero rule. There is no spreading of a change, so this is
  a guarantee, not a probability; the test tries every one-letter change of many states.
- **Not stored, worked out.** The zones open and the ships on sale come from the levels (a complete zone opens its
  `ZONE_NEXT` and puts its `ZONE_SHIP` on sale), so a code cannot say something the buildings do not. The ship flown is the
  Scout, the ore stock is empty and the fuel and hull are full, as in a new game.
- A code is also refused when its zone is not open or it owns a ship that is not on sale.
- **Showing it.** A seventh line on the mothership menu, CODE, opens page 3 of the building screen, which shows the code as it
  is then, in four groups of four. (Not every update: it is worked out when the page opens.)
- **Entering it.** On the title the choice is NEW GAME or PASSWORD (W and S, Space). The entry has no keyboard layer: W and S
  change the letter under the cursor through the 32, D moves on, A goes back, M gives up, and Space tries the code. This uses
  the actions every machine and a joystick already have. A bad code says BAD CODE and stays; a good one starts a new game with
  that state and opens the map on its zone.
- No new state: the title's `STATE_CURSOR` is 0 NEW GAME, 1 PASSWORD, 2 the entry. The entry's letters and cursor are a small
  record, `password` (18 bytes).
- **Split.** Part 1: the codec, the record, the title, the entry, the CODE page, the tables and the tests, in JavaScript.
  Part 2: the Z80 for all of it.

## As built (part 1)
- `js/game/password.js` (codec, `updateEntry`), `js/platform/password.js` (screens), `PASSWORD_KEY` and `PASSWORD_LETTERS` (generated, slow
  block), `PASS_*` in `structs.js` and `z80/game/structs.asm`, `PAGE_CODE`, `MENU_CODE`, `TITLE_*`; the title lost "PRESS SPACE" for the two
  lines. `tests/password.test.js` (10 tests).
## As built (part 2)
- `z80/game/password.asm` and `z80/platform/password.asm`, both in the high block (the slow block was full); `game_title`, the CODE line and
  page in `game.asm`, `build.asm`, `render.asm`, `draw.asm` and `menu.asm`. The slow block grew by 271 bytes (560 free), the fast block by 14,
  the high block by 1,147 (4,883 free).
- The mothership's lines moved up a row: the playfield ends at row 19, and the keys line there collided with CODE.
- Tests: `password.fuse.js` (encode and decode against JavaScript for random and good, changed and rubbish codes; the entry for 120
  cases; the title, typing and code pictures), cases in `states.fuse.js`, and a tape test for the high block.
- The timing tests use stand-ins for the code (no room in their programs). `memory.asm` now refuses a slow block past `0x8000`.
