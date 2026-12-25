# Banked code, part 3: the enemy rockets move into bank 0

Status: done (part 3 of 3; built 2026-12-21)
Depends on: spectrum/bank-loader (part 1), spectrum/bank-paging (part 2), enemies/homing-rockets (done)
Estimated size: 250 lines
Next: `enemies/turrets.md`, whose Spectrum part is written straight into the bank

## Intent
Prove the banks on real game code, and win back the bank 2 the enemy rockets took. `z80/game/enemyrocket.asm` (457 bytes;
`homing-rockets.md`) moves into bank 0 and its callers reach it through `BANK_ENTRY` stubs. Nothing in the game changes: the same
records after every update, the same times to within the stub's cost (about 138 T-states). Then the turret, its aiming and its firing are
written in the bank from the start, and bank 2 keeps its 208 bytes plus what this frees for what has to stay hot.

## Scope
- In: `z80/banks/bank0.asm` holding `enemyrocket.asm` (the routine `main` calls: `enemyrocket_update_all`;
  the rest stay private to the bank); `main.asm` stops including the module and includes
  `platform/bank.asm` with a `BANK_ENTRY` stub, so callers keep a plain `call`; `z80/banks.asm` with the entry; the budget, replay and records tests keep working; figures and docs.
  **Names:** the stub and the routine in the bank share a name, so the build leaves out of `main-symbols.asm` every name that
  has a `NAME_AT` entry in `banks.asm` (the module's labels stay as they are, so the routine tests need no change).
- Out: moving anything else (the criteria below say what may go in a bank); any new feature.

## What goes in a bank, and what does not
A module may live in a bank if **all** of these hold (`bank-paging.md` has the reasons):
1. It runs at most once or twice an update, and its callers can check first, in bank 2, whether there is anything to do (so
   the stub is not paid when idle).
2. It never draws, and never reads or writes `0xC000` and above (screen B, the high block).
3. Everything it reads and writes is in bank 2: records, tables, the routines it calls (`collision_near`,
   `asteroid_damage`, `damage_harm`, `motion_move`, `pool_allocate` ...).
4. It has few entry points (each costs a 22-byte stub in bank 2).

So **stays in bank 2:** the pool (`enemy_rockets`, 32 bytes, read by the drawing), the drawing (`render_enemy_rocket`,
`draw_enemy_rockets`, with `enemy_dots` and `enemy_flash`), and the two-byte check in `game_play` and `draw_enemy_rockets` for
"none in flight". **Goes in the bank:** the aiming, steering, movement, hit tests, launch, update (`enemyrocket.asm`).
Nothing else qualifies yet (the player's rockets and asteroids run every update with many records and are hot).

## Expected figures (to be measured, then written into `docs/memory.md`)
- Bank 2 frees about **457 bytes** (the module) and spends **44** on two stubs: **net about 413, so about 620 free** (from 208).
- Time: **about 138 T-states more** each update that a rocket is in flight (never when none is: the check is in bank 2 and
  skips the call).
- Tape: bank 0 holds about 460 bytes (a block of its own with a header, a few seconds more on a real tape).
- It is the first use of a bank: expect surprises in the tape test and the harness (open questions below).

## How the tests see it
- **Routine tests** (`enemyrocket.fuse.js`, `render.fuse.js`): unchanged. They `INCLUDE` the module directly in bank 2, as
  every routine test does, so they keep proving the routines match JavaScript.
- **Whole-game tests** (`states`, `replay`, `budget`, `asteroid`, `ship`, `condition`): also include the module directly, so they
  keep working and keep comparing records with JavaScript. They do **not** see the stub, so `budget` would be about
  138 T-states a rocket update short. The banked build is seen by the tape test only, which is why that test grows here:
  **a game on the real tape, with enemy rockets placed by a patch, for some updates, compared with JavaScript** (the same
  records and the pool after N updates), and the stub's cost taken from `bank.fuse.js`. The budget scenarios record that cost
  in their notes, not in their timing.
- The mapping test of part 2 stays as the proof that bank 7 is back after every call.

## Acceptance criteria
- [x] The game plays as before: the full Fuse suite passes, and the Node tests.
- [x] `main.asm` does not include `enemyrocket.asm`; the tape has a block for bank 0 holding it; the build report shows it.
- [x] A game on the real tape with two enemy rockets placed by a patch, run for the length of their life, ends with the same
  rocket pool, ship and asteroid records as JavaScript.
- [x] After a banked update screen B and the high block are intact (the tape test reads a pattern from each) and the game's
  next update draws normally.
- [x] Bank 2 has at least 600 bytes free after this (`docs/memory.md`), or the report says exactly why not.
- [x] No banked routine draws or touches `0xC000` and above: a test assembles the bank with the addresses of the screen and
  high-block routines poisoned (an `.ERROR` if a bank source mentions `draw_`, `render_`, `screen_` or `HIGH_START`).

Ticked 2026-12-25 against the tests (509 Node and 237 Fuse, all passing). Bank 2 had 643 bytes free when this was built; later features have used most of it.

## Documentation
`docs/spectrum.md` ("Enemy homing rockets" moves its routines to the bank; a section "Banked code" with the contract and the
costs), `docs/memory.md` (the map and the figures), `intent/enemies/homing-rockets.md` (As built: moved), `intent/enemies/overview.md`,
`progress.md`, `CLAUDE.md` (the layout lists `z80/banks/` and `z80/banks.asm`).

## As built (2026-12-21)
- **One stub, not two:** only `enemyrocket_update_all` is called from bank 2. Nothing there calls `enemyrocket_launch`, and
  turrets will call it from inside the bank, so it has no entry. If turrets end up elsewhere it needs one (22 bytes).
- **Figures:** bank 2 14,896 to **14,461** (**643 free**, better than the 620 estimated); bank 0 holds **460 bytes**. The slow
  and high blocks are unchanged. The stub costs about 138 T-states in an update with a rocket in flight.
- **Names:** `z80/banks/bank0.asm` includes `game/enemyrocket.asm` unchanged; the build leaves every name with a `_AT` entry out
  of `main-symbols.asm`, so the bank defines `enemyrocket_update_all` itself.
- **The tape test** ("on the real tape, the rockets in bank 0 fly and hit as in JavaScript, and bank 7 is back") did not need a
  harness change: the patch sets a ship, two rockets, two asteroids and ore, calls the stub 40 times (it does not run the
  whole game), and shows the records as pixels in the format `readResults` reads, with a byte of screen B and of the high
  block. The patch is in the high block (the slow one has 228 bytes free). Pointing the stub at bank 4 makes it fail.
- **Not covered:** `game_play` calling the stub in a running game on the tape (no keys, and no turret to fire one). The
  whole-game tests cover `game_play` with the module in bank 2.
- **The no-drawing check** is in `tests/spectrum-build.test.js`: no file in a bank names `draw_`, `render_`, `screen_` or
  `HIGH_START`, or an address from `0xC000`.

## Open questions
- Should the whole-game budget include the real stub? Its cost is small and measured on its own, so not for now.
