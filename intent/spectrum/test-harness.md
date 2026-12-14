# Z80 test harness

Status: done
Depends on: build
Estimated size: 300 lines

## Intent
`npm run test:spectrum` can run assembled routines in Fuse and check what they did.

## Scope
- In: assembling with pasmo, running in Fuse from the command line, getting results back
  to compare with JavaScript.
- Out: checking sound or keyboard.

## Target hardware
Development only. pasmo and Fuse are the tools; no other dependencies.

## Acceptance criteria
- [x] A test can run a routine and compare its output with JavaScript output.
- [x] A routine that never returns fails the test.

## Tests
A trivial routine with a known result.

## Documentation
How to write a Z80 test, in `docs/spectrum.md`.

## Method
Follows the Fuse checks in `Z80_Assembly_Beginners_Guide/tests/fuse/` and
`assembly_trainers/z80_trainer/tools/fuse/`, in the parent directory.

1. Build a tape in which a small loader sets up the inputs and calls the routine.
2. The loader copies the result bytes to the screen as pixels, after a marker.
3. Run Fuse with `--machine 128 --no-sound --tape`, raising `--speed`.
4. Find the Fuse window, capture it with `screencapture`, and decode the pixels.
5. Stop that Fuse process only. Retry up to 4 times, as Fuse 1.5.6 sometimes crashes when
   opening its window.

This is macOS only. Capturing needs `swiftc` to build a small window finder.

## Decisions
Each launch takes several seconds and opens a window, so many cases go on one tape and
these tests have their own command. `node --test` stays fast and needs nothing installed.
