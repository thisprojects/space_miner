# Faster Fuse tests

Status: parts 1 (the timing log) and 2 (36 minutes down to 5 and a half) done; part 3 (out of memory) found, not built
Depends on: spectrum/test-harness
Estimated size: part 1 about 200 lines; part 2 about 250

## Intent
`npm run test:spectrum` takes about 25 minutes. We cannot choose what to speed up until we know where the time goes, so
the first step is a timing log; the second step is to cut the biggest costs it shows.

## Part 1: the timing log (done)
- `tools/fuse/timing.js` logs harness events to `build/fuse-timing.jsonl`: building the window finder (`swiftc`), assembling
  (`pasmo`), each launch of Fuse (with its try number and outcome: results, `crashed`, or a timeout), and each `runZ80` or
  `runTape` call (cases, batches). Each event carries the test file, because a test file is its own process.
- `tools/fuse/timing-reporter.js` is a `node:test` reporter that writes every test's start, end, result and name to
  `build/fuse-tests.jsonl`. `npm run test:spectrum` uses it beside the normal spec output, and empties both logs first.
- `npm run timing:spectrum` (`tools/fuse-timing.js`) joins them and prints: the totals by phase, the 15 slowest tests, the tests
  where Fuse had to be launched again (a crash on opening its window), the time by file, and any test name that ran twice.
- `FUSE_TIMING=0` turns the log off; `FUSE_TIMING_LOG` moves it.
- First reading, on two small files (6 tests, 21 s): **`swiftc` was 36% of the time** (the window finder is rebuilt for every
  `runZ80` call, 0.6 to 1.9 s each), Fuse was 75% of the rest, and **6 of 15 Fuse launches were retries** after Fuse crashed
  opening its window, each costing the whole launch again.

## Baseline: the first full run (202 tests, all passing)
**2,140 s (36 minutes) in the tests.** By phase: Fuse 1,839 s (86%), `swiftc` 280 s (13%), `pasmo` 72 s (3%).
**1,383 Fuse launches for 202 tests; 363 of them (26%) were retries** after Fuse crashed opening its window, so about a quarter of
the Fuse time is repeated launches. By file: `collision` 362 s, `budget` 219 s, `shop` 215 s, `harm` 164 s, `asteroid` 111 s,
`dots` 101 s, `password` 98 s, `states` 85 s: eight files are 60% of the run. The slowest single tests:
`collision: the quarters within a blast ...` 273 s (190 launches for 128 cases, 62 of them retries), `harm: the Tank's plough ...`
134 s (83 launches for 480 cases), `shop: the ships page moves ...` 85 s (76 launches), `shop: the rocket readout ...` 66 s,
`asteroid: breaking and splitting ...` 61 s (20 retries).
**The cost is the number of launches, not the number of cases.** A launch takes about 1 to 3 s, and a test of 100 cases uses
dozens of them because `batches` closes a program when its results (or the data its cases carry) fill the program's room. So the
first things to look at are why those tests need so many programs, and the crash on opening.

## Result so far (second full run, 202 of 202 passing)
**1,156 s (19 minutes), from 2,140 s: 46% less.** Fuse 1,096 s, `pasmo` 58 s, window finder 0.3 s. Launches 1,074, from 1,383; retries
262, from 363. What was done:
- **Long runs of zeros are filled by the program, not carried in it** (`tools/fuse/records.js`, `segments`). A case's records were
  mostly an all-zero output area (the collision tests carried 1,089 bytes each), so only 2 cases fitted a program. `collision.fuse.js`
  fell from 362 s to 132 s. Cases now share programs, so a case's labels must be `LOCAL`: `collision.fuse.js` had to be fixed.
- **Batching counts a case's instructions** (`codeBytes` in `tools/fuse/dump.js`), because with less data the programs filled with
  code (`effects.fuse.js` no longer fitted bank 2).
- **The window finder is built once** for each version of its source, kept in the temporary folder: 280 s to 0.3 s.
- **A Fuse crash is noticed within 100 ms**, not at the next 500 ms look. The crash itself is about 25% of launches whatever the gap
  between them (tried 0 and 1.5 s), so it is cheap now and not worth chasing further.
- **The report leaves sleep out.** A Mac that sleeps mid-run (the first re-run showed 6.8 hours) added about 1,000 s to a dozen tests;
  `asleep` events are logged and taken off.
Still the biggest: `budget` 157 s (whole games, timed twice), `collision` 132 s (128 cases of a 41 by 41 grid, 5 to a screen: the
results are the limit), `shop` 108 s, `harm` 77 s (76 launches for 480 cases), `asteroid` 75 s, `dots` 72 s.
Next candidates: results returned in less than the whole record (a case's result is the size of all its records, so a big output area
limits a screen to about 5 cases); fewer or smaller grids in `collision`; and the whole-game files (idea 6).

## Result: test files side by side (2026-12-25)
**5 min 23 s of waiting, from 19 minutes**, for 237 tests, all passing (two full runs, on an 8-core Mac with 8 GB).
`npm run test:spectrum` runs 4 test files at once (`--test-concurrency=4`; it was 1). This is safe because each harness call
works in its own temporary folder and captures the window of the Fuse it started. A wrong routine still fails: a changed
comparison in `collision.asm` failed 3 tests.
- The tests' own times now add up to about 20 minutes, more than the wait: compare the report's "from the first test's start
  to the last one's end".
- Node holds back the results of files run side by side, to print them in order, so the harness notes when each test ends
  (a `ran` event) and the report uses that.
- The Fuse windows need the screen awake and unlocked, as before.
- On a machine short of memory (part 3) four at once will run out sooner: `--test-concurrency=1` is the fallback.

## Part 2: ideas, in the order the baseline suggests
(The ideas below were written before the numbers; the order of the list is now by saving: 2 and 3 first, then 1.)

## The ideas
1. **Build the window finder once.** Compile `winid.swift` into a cache (`build/winid`, rebuilt only when the source changes),
   not in a new temporary folder for every call. Expected: a third of the small tests' time, and a few minutes of the whole run.
2. **Fewer Fuse launches.** Each call to `runZ80` starts Fuse afresh; a file that makes many calls could gather their cases into
   fewer programs (`batches` already does this within a call, so it is a matter of the tests asking in larger groups), or the
   results could be read for several programs without closing the window.
3. **Cheaper crashes.** If the crash on opening is the machine's (Fuse 1.5.6), a failed launch could be noticed sooner than the
   500 ms look interval, and the capture work (`screencapture` and `sips` per look) trimmed.
4. **Skip what has not changed.** A test's result depends only on the files it assembles and the JavaScript it compares with. A
   cache keyed by a hash of those, kept in `build/`, would let a run skip tests whose inputs are the same as the last passing
   run. Needs care: a wrong skip hides a failure, so it would be opt-in (`FUSE_CACHE=1`) and the full run stays the check
   before a commit.
5. **Run the slow files first and in the background by default**, only for the person waiting (the work stays the same).
6. **Shorter whole-game tests.** The budget and replay files play whole games twice (once to time, once without drawing); the
   recordings could be shortened where a scenario's point is made earlier.

## Acceptance criteria (part 1)
- [x] One run of `npm run test:spectrum` writes both logs, and `npm run timing:spectrum` reads them.
- [x] The report names the slowest tests, the retried launches and the time spent in each phase.
- [x] A log that cannot be written does not fail a test.
- [x] A first full run, saved as the baseline below, to choose the order of part 2.

## Acceptance criteria (part 2)
- [x] The full run is under 15 minutes, with no test dropped or weakened.
- [x] A test still fails if its routine is wrong: check by a mutation in a routine (as for the shop's picture test).

## Tests
`tests/fuse-timing.test.js` (Node, no Fuse; the rules every Fuse test follows are in `foundation/testing.md`): the report on a made-up log (join by file and time, retries counted, the slowest
first).

## Documentation
`docs/spectrum.md` ("Timing the Fuse tests": the commands and how to read the report), `progress.md`.

## Part 3: running out of memory (found 2026-12-20, not built)
A full run on an 8 GB Mac with about 5.4 GB wired and 765 MB of swap in use ran out of processes about 12 minutes in:
`spawnSync pasmo EAGAIN`, then 117 tests failed within milliseconds, and even the shell could not start (`ENOMEM`). None of it was the
code. No Fuse or `pasmo` process was left behind afterwards, so it was memory pressure, not leaks.
- Before each launch of `pasmo` or Fuse, the harness checks free memory and process slots (`vm_stat`, a cheap read, or catching
  `EAGAIN`/`ENOMEM`). If low, it waits and tries again for a while; if it stays low it stops the whole run with one message
  ("the machine is out of memory: quit other apps or restart") instead of failing every later test.
- `spawnSync` errors `EAGAIN` and `ENOMEM` are reported as the machine's, not as a failing test, and the test is not counted failed.
- Acceptance: a run that hits the limit stops with that message; a run on a healthy machine is unchanged.
- Advice until then: restart and quit other apps (Spotify was the largest) before a full run.

## Open questions
- Is the opening crash worth chasing (a newer Fuse, a different window flag)? It is 26% of the launches in the baseline, so probably yes.
- How much of the run is `budget.fuse.js` and `replay.fuse.js`? The first full run will say.
