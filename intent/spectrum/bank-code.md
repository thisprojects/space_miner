# Banked code, part 3: the enemy rockets move into bank 0

Status: draft (part 3 of 3; new 2026-12-20). Not built.
Depends on: spectrum/bank-loader (part 1), spectrum/bank-paging (part 2), enemies/homing-rockets (done)
Estimated size: 250 lines
Next: `enemies/turrets.md`, whose Spectrum part is written straight into the bank

## Intent
Prove the banks on real game code, and win back the bank 2 the enemy rockets took. `z80/game/enemyrocket.asm` (457 bytes;
`homing-rockets.md`) moves into bank 0 and its callers reach it through `BANK_ENTRY` stubs. Nothing in the game changes: the same
records after every update, the same times to within the stub's cost (about 138 T-states). Then the turret, its aiming and its firing are
written in the bank from the start, and bank 2 keeps its 208 bytes plus what this frees for what has to stay hot.

## Scope
- In: `z80/banks/bank0.asm` holding `enemyrocket.asm` (the routines `main` calls: `enemyrocket_update_all`,
  `enemyrocket_launch`; its helpers stay private to the bank); `main.asm` stops including the module and includes
  `platform/bank.asm` with a `BANK_ENTRY` stub for each of the two, so callers keep a plain `call`; `z80/banks.asm` with the two entries; the budget, replay and records tests keep working; figures and docs.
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
- [ ] The game plays as before: the full Fuse suite passes, and the Node tests.
- [ ] `main.asm` does not include `enemyrocket.asm`; the tape has a block for bank 0 holding it; the build report shows it.
- [ ] A game on the real tape with two enemy rockets placed by a patch, run for the length of their life, ends with the same
  rocket pool, ship and asteroid records as JavaScript.
- [ ] After a banked update screen B and the high block are intact (the tape test reads a pattern from each) and the game's
  next update draws normally.
- [ ] Bank 2 has at least 600 bytes free after this (`docs/memory.md`), or the report says exactly why not.
- [ ] No banked routine draws or touches `0xC000` and above: a test assembles the bank with the addresses of the screen and
  high-block routines poisoned (an `.ERROR` if a bank source mentions `draw_`, `render_`, `screen_` or `HIGH_START`).

## Documentation
`docs/spectrum.md` ("Enemy homing rockets" moves its routines to the bank; a section "Banked code" with the contract and the
costs), `docs/memory.md` (the map and the figures), `intent/enemies/homing-rockets.md` (As built: moved), `intent/enemies/overview.md`,
`progress.md`, `CLAUDE.md` (the layout lists `z80/banks/` and `z80/banks.asm`).

## Open questions
- **Answered by part 1:** `runTape` reads only the screen, and a patch runs once after start-up. It cannot run N updates and read
  records, so this part first needs a small harness step: a patch that runs the updates itself (`game_update` in a loop, as the
  replay does) and then shows a checksum of the records as pixels, which the test reads and compares with JavaScript's.
- Where a banked routine is entered from a block other than bank 2 (a test with `slowBlock`): allowed, but the stub and
  `screen_port` are in bank 2.
- The whole-game budget: should it grow a mode that includes the real stub (a stub bank with the same entry table), so the
  timing is of the real call and not the sum of two measurements? Only if the sum proves too uncertain.
- **Does the turret's own state want a bank?** Its record (16 bytes) and the pool stay in bank 2 like every pool; only logic goes
  in the bank. Decided here so `turrets.md` does not reopen it.
