# Spectrum port: overview

Stage 2 of `intent/spectrum/`: the whole game on the Spectrum 128, behaving as the JavaScript
does.

## Rules for every port
- Module and routine names match the JavaScript.
- The same inputs and seed give the same record bytes. Where a Z80 routine needs a different
  method, the result must still match.
- Each routine's test runs it in Fuse against the JavaScript.
- A logic routine that is called often has its T-states measured and recorded.
- Play's code and records stay in bank 2 (`0x8000-0xBAFF`, 15,104 bytes; `docs/memory.md` has how much is used); what
  runs only with time to spare is in the slow block (`spectrum/slow-ram.md`). If play's
  code will not fit, stop and plan the use of other banks before going on. (Done since: bank 0 holds the enemy rockets and
  turrets, `spectrum/bank-code.md`.)
- Sizes count added and removed lines of code, tests and documentation. A port that will
  pass about 400 is split first.

## Build order

25 features, about 6,550 lines.

| Order | Section | Features | Lines |
|---|---|---|---|
| 1 | `foundation/` | 3 | 800 |
| 2 | `display/` | 4 | 1,150 |
| 3 | `ship/` | 4 | 1,000 |
| 4 | `asteroids/` | 3 | 750 |
| 5 | `weapons/` | 3 | 750 |
| 6 | `ore/` | 2 | 450 |
| 7 | `game-flow/` | 4 | 1,200 |
| 8 | `proof/` | 2 | 450 |

`ship/movement` is the first build to try by hand. From then on each feature is wired into
the main loop as it lands, so the Spectrum game grows like the browser one did. Sections are
built in the order above, except `ship/harm`, which follows `ore/collection`.

## Timing
`asteroids/collision` and `weapons/rockets` are the first real measure of game logic. If
they cost much more than hoped, review the budget there, not at the end.

Rockets cost more than hoped: four in flight took 15,000 to 18,000 T-states even after
listing only what is near (94,000 before). With the laser on and three whole asteroids, two
rockets fit in an update and four did not, so the pool is now 2 rockets (decided). Revisit
at `proof/budget` if the target ring gets cheaper.

## Not included
Sound (`intent/sound/`), ship rockets and the shop. None of them exists in
JavaScript yet.
