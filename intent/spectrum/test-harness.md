# Z80 test harness

Status: draft
Depends on: build
Estimated size: 300 lines

## Intent
`node --test` can run an assembled routine in Fuse and check what it did.

## Scope
- In: assembling with pasmo, running in Fuse from the command line, getting results back
  to compare with JavaScript.
- Out: checking sound or keyboard.

## Target hardware
Development only. pasmo and Fuse are the tools; no other dependencies.

## Acceptance criteria
- [ ] A test can run a routine and compare its output with JavaScript output.
- [ ] A routine that never returns fails the test.

## Tests
A trivial routine with a known result.

## Documentation
How to write a Z80 test, in `docs/spectrum.md`.

## Open questions
How to drive Fuse and read results back. Other repositories in the parent directory already
test with Fuse from the command line; look at them before designing this.
