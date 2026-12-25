# Testing

Status: done (the rules and their check); the speed work is in `spectrum/test-speed.md`
Depends on: foundation/project-setup, spectrum/test-harness, spectrum/test-speed
Estimated size: 150 lines

## Intent
One set of rules for every test, so that the suite stays fast enough to run, and so that when it is slow we can see why.
Two kinds of test: Node tests, which are quick and run everywhere, and Fuse tests, which run Z80 in the emulator and take
most of the time (about 19 minutes for the whole suite, after the speed work in `spectrum/test-speed.md`; it was 36). The Fuse tests have to be timed and traceable.

## The two kinds
- **Node tests** (`tests/*.test.js`, `node --test`): JavaScript only. They finish in seconds. They need no timing log.
  Run them with `node --test --test-timeout=60000` so that a game stuck in a state fails instead of hanging (macOS has no `timeout`).
- **Fuse tests** (`tests/spectrum/*.fuse.js`, `npm run test:spectrum`): assemble with pasmo, run in Fuse, compare with
  JavaScript. Slow. Run them only when something on the Spectrum changed (`CLAUDE.md`), in the background, and without editing
  sources while they run.

## Rules for every new Fuse test
1. **Go through the harness.** Run Z80 only by `runZ80`, `runTape`, `compareRecords`, `compareScreens` or the helpers built on
   them (`tests/spectrum/screens.js`, `tools/fuse/records.js`). Those log each piece of work (`swiftc`, `pasmo`, each Fuse
   launch with its try and outcome) to `build/fuse-timing.jsonl`. A test that starts Fuse, `pasmo` or `screencapture` itself
   would be invisible in the log, so none may.
2. **Be skipped where Fuse is missing:** `const skip = fuseMissing;` and `{ skip }` on every `test(...)` that runs Fuse.
   Tests with no Fuse in them (checking an address file against the records, say) are plain Node tests in the same file.
3. **Give the test a name that says what it checks.** The report is by test name, so the name is the trace. A loop that makes
   many tests (as `budget.fuse.js` does) puts the scenario in each name.
4. **Batch.** Put many cases in one `runZ80` call (they share one assembly and one launch of Fuse; `batches` splits them when
   a program is full). One call per case costs a window-finder build and a launch each.
5. **Keep it small.** Few cases that cover the edges beat many that repeat. Say in the test's comment what a failure would
   mean. If a test needs a whole recorded game, say why a short one does not do.
6. **Check it can fail.** Break the routine on purpose once (a mutation) and see the test fail; say so in the feature's
   "As built" note, as the shop's picture test did.
6a. **Give each case its own labels.** Cases share a program, so every label a case defines is `LOCAL` (a case that defines `t_x` twice failed to assemble once cases were packed closer).
7. **Keep programs inside memory.** A test program is bank 2; where it does not fit, use `slowBlock`, `banks: true` (the game's bank 0) or the stand-ins
   (`tests/spectrum/password-stubs.asm`), never a bigger limit. The assembler refuses a slow block past `0x8000`.
8. **Read the report after a full run** (`npm run timing:spectrum`). A new test that is among the 15 slowest, or that was retried
   after a Fuse crash, needs a look before the feature is called done.

## How it is enforced
`tests/fuse-conformance.test.js` (a Node test, quick) checks, for every `tests/spectrum/*.fuse.js`: it reaches the harness
by its imports; it does not spawn Fuse, `screencapture` or `caffeinate`; every async `test(` in a file that runs Fuse has
`{ skip }`; and the harness still logs `pasmo`, `swiftc`, each Fuse launch, `runZ80` and `runTape`, and `package.json` still runs
the timing reporter. A new test that breaks a rule fails `node --test`, not just the slow run.

## Where the log goes
`build/fuse-timing.jsonl` (harness events, one JSON line each, with the test file) and `build/fuse-tests.jsonl` (each test's start,
end and result). Test files run 4 at a time (`spectrum/test-speed.md`), so a test must not share a file or a folder with
another. Both are emptied at the start of `npm run test:spectrum`. `npm run timing:spectrum` reports. See
`spectrum/test-speed.md` for what the report shows and the plan for making the run faster.

## Acceptance criteria
- [x] The rules above are in `CLAUDE.md` ("Testing and tables") so they are read before any feature.
- [x] A test file that does not use the harness, spawns Fuse itself, or lacks `{ skip }` fails `node --test`.
- [x] The harness logging cannot be removed without a failing test.
- [x] The first full run's report is recorded as the baseline (`spectrum/test-speed.md`).

## Tests
`tests/fuse-conformance.test.js` (4 tests) and `tests/fuse-timing.test.js` (3 tests).

## Documentation
`CLAUDE.md`, `docs/spectrum.md` ("Timing the Fuse tests"), `progress.md`.

## Open questions
- Should Node tests have a time limit too (the whole Node suite is a few seconds now, so not yet)?
