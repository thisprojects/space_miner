# Continue from the latest password

Status: built 2026-12-22 (browser and Spectrum)
Depends on: zones/passwords (done), game-flow (states, game over)
Estimated size: about 250 lines, both versions, with tests and docs

## Intent
Make a password easier to use while the machine stays on. The game holds your **latest password** and:
1. fills the PASSWORD screen with it, so you press Space instead of typing 16 letters;
2. offers **CONTINUE** on the game over screen, which restores it at once.

Nothing is saved: switch the machine off and the held code is gone, as the player asked ("only works when the machine has been
kept live"). The password itself and its format do not change (`passwords.md`).

## Decisions (asked 2026-12-22)
| Topic | Decision |
|---|---|
| The latest password | Refreshed **each time the ship launches from the mothership**, and set when a typed or continued code is accepted |
| After the ship is destroyed | The game over screen offers CONTINUE (restore the held code) and a second choice. With no held code only the second shows |
| A new game | Keeps the held code until the first launch of the new game replaces it |

Why launch and not dock: docking pays for ore, but the player then buys fuel and repairs, builds and buys ships before
launching. A code made at docking would lose those. A code made at launch is the state the ship flies out with. A new game
that dies before its first launch can still CONTINUE from the previous game's code, which is what keeping it means.

## Scope
- In: a held code (the 16 letters and whether there is one); refreshing it at each launch and on accepting a code; the PASSWORD
  screen starting filled with it; CONTINUE on the game over screen, with a cursor and its words; the state change
  OVER to MAP; tests and documentation, in both versions.
- Out: saving to tape, disk or file; more than one held code; keeping level numbers in a code (they are still not stored,
  so a continued zone starts at its level 1: `passwords.md`).

## Behaviour
- **Held code:** 16 letters and a flag, separate from the typing buffer (`password` record), because typing edits the buffer and
  a failed try must not lose the good code. On the Spectrum it is 17 bytes in the high block.
- **Refresh:** `encodePassword` into the held code at each LAUNCH, and a copy of the letters when `decodePassword` accepts a code
  (title typing and CONTINUE). A refused code changes nothing.
- **PASSWORD on the title:** copies the held code into the typing buffer instead of clearing it (blank when none is held). The
  player can press Space at once, or change letters. The cursor starts on the first letter, as now.
- **Game over screen:** GAME OVER, then two lines with an arrow: CONTINUE and TITLE (W and S move, Space picks). Without a held
  code there is one line, TITLE, which behaves as Space does today. CONTINUE starts a fresh game, decodes the held code and opens the
  map on its zone, exactly as the title's PASSWORD path does, including the seed taken from the frame count.
- **Second choice reads TITLE, not NEW GAME:** a new game needs a seed from the frame count and the title already does that, so
  TITLE goes back to the title as today. (If the player wants NEW GAME to start at once, it is the same seeding in one more place.)
- **States:** `ALLOWED` for OVER gains MAP (`state.js`, `state.asm`).
- **Replays and tests:** the recorded games already seed on the title's Space; the harness (`oneUpdate`) must also seed when
  CONTINUE is picked, as it does for the typing path.

## Target hardware
- **Time:** once per launch (one `password_encode`, a few thousand T-states, on an update that already redraws a screen) and
  once per game over. Nothing per update in play.
- **Memory:** bank 2 has 64 bytes free. The new code is on slow screens: the held code's refresh and copy in the slow block
  (`game_launch`, `game_title`), the game over choice and its words in the slow block, the 17 bytes of held code in the high
  block (4,782 used of 9,472). Estimate: under 20 bytes of bank 2 (the dispatch for the game over choice), about 150 of slow
  memory (340 free) and 17 of the high block. If bank 2 cannot take it, say so before moving anything.

## Acceptance criteria
- [x] After a launch, the PASSWORD screen starts with the code that describes the game as it left the mothership (buildings,
  ships, credits and zone after buying).
- [x] Typing a code that is accepted holds it; a refused code does not change the held one.
- [x] After the ship is destroyed, CONTINUE restores the held code (zone, buildings, ships, credits) and opens the map; TITLE goes
  back to the title as before. Without a held code only TITLE shows.
- [x] Starting a new game keeps the held code until its first launch replaces it.
- [x] The Z80 matches JavaScript in a recorded game that launches, is destroyed and continues.
- [x] The game over screen and the PASSWORD screen are the same in both versions.

## Tests
Node: the refresh at launch, the copy on accepting, none on a refusal, a new game keeping it, CONTINUE (state, records, zone), the
screen without a held code, the cursor. Fuse: `states.fuse.js` cases for the title's PASSWORD with and without a held code, the game
over choices and CONTINUE (the held code in the record list, `game-records.asm` shifted by it), a screen case for the game over
words, and a replay that dies and continues.

## Documentation
`docs/game-flow.md` (the game over screen, the title, the held code), `docs/spectrum.md` (the record and the cost),
`intent/zones/passwords.md` (a note), `CLAUDE.md` (the settled decision on game over), `progress.md`.

## Open questions
- Should the second choice be NEW GAME rather than TITLE (above)?
- Should opening the CODE page on the mothership also update the held code with what it shows? During a visit the page shows the
  state after buying and building, while the held code is still the one from the last launch, so a death cannot happen until the next
  launch refreshes it; updating it on CODE would change nothing the player can reach. Assumed: no.

## As built
- JavaScript: `Game.held` (a 17-byte record, `HELD_FLAG`, `HELD_SIZE`), `holdPassword` and `recallPassword` in `password.js`,
  `Game.gameOver`, `OVER_CONTINUE` and `OVER_TITLE`; `drawGameOver(screen, held)` and `drawGameOverCursor`.
- Z80: `held` in the high block (`main.asm`), `password_hold`, `password_recall`, `game_over`, `game_resume`, `render_game_over` (A = held),
  `render_over_cursor`. The OVER state may now go to MAP. Bank 2 went from 15,040 to 15,037 bytes (the old game over code left it),
  the slow block from 7,852 to 8,012, the high block from 4,782 to 4,836 (the record and a few bytes).
- The second choice reads TITLE, as proposed. Opening the CODE page does not update the held code.
- Tests: `tests/continue.test.js`, three Fuse cases in `states.fuse.js` and a screen case in `password.fuse.js`; the replay
  scenarios seed CONTINUE as the title does.
