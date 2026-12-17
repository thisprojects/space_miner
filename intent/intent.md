# Space Miner: root intent

## What we are building

A 2D top-down vector-graphics game for 8-bit computers. The player flies a ship around a
single wrapping screen, shoots asteroids and collects the ore they release.

The lead target is the ZX Spectrum 128, followed by the Commodore 64. We design the game
first as a JavaScript prototype that respects the limits of the target hardware.

`CLAUDE.md` holds the settled decisions, hard rules, performance budget and architecture.
Intent files do not repeat them. If an intent conflicts with `CLAUDE.md`, raise it before
building.

## Goals

- A prototype that is fun to play and could run on a Spectrum 128.
- Game logic that translates routine for routine into Z80.
- The same seed and inputs give the same game on every platform.
- Every change is small enough for a person to review properly.

## Sections

Each section has its own folder under `intent/`. The order below is the suggested build
order.

| Folder | Covers |
|---|---|
| `foundation/` | 25 Hz loop, constants, structs, pools, lookup tables, random numbers, test setup |
| `display/` | Framebuffer, line and point drawing, text, erasing, pixel and object counts |
| `ship/` | Input, rotation, thrust, movement, wrapping, fuel, hull damage, ship types |
| `asteroids/` | Spawning, movement, shapes, splitting |
| `weapons/` | Targeting laser, ship rockets, rockets and blasts |
| `ore/` | Ore release, drift and collection |
| `game-flow/` | Game states, levels, waves, mothership, credits, game over |
| `sound/` | Effects, within the AY budget |
| `zones/` | Six zones, buildings built with ore for discounts and unlocks, zone title screens, passwords |
| `progression/` | The order of play: zones that open in turn, each ship's job, farming, checkpoints |
| `enemies/` | Turrets and heat-seeking rockets in contested zones |
| `spectrum/` | Z80 port and timing measurements |
| `c64/` | 6502 port, after the Spectrum version |

The limit of 500 line pixels per update comes from timing the Z80 routines
(`docs/spectrum.md`).

## Build order to first playable

The folder order above is by topic. Features are built in this order:

1. All of `foundation/`.
2. `display/`: framebuffer, lines, erasing, budget counts.
3. `spectrum/` stage 1, to measure the real budget.
4. `ship/`: input, movement.
5. `asteroids/`: shapes, movement, drawing.
6. `weapons/`: targeting, rockets. Then `asteroids/damage`, `weapons/blast` and
   `weapons/explosions`.
7. `ore/`: pieces, collection.
8. `display/`: text, status panel. `ship/`: fuel, damage.
9. `game-flow/`: states, level requirements, waves, mothership return, game over.

At step 9 the game is playable. Then come ship types, the mothership menu's
shop, ship rockets, sound (in `sound/` order), the rest of the Spectrum port and the C64.

## Feature intents

One file per feature, at `intent/<section>/<feature>.md`. Each feature:

- does one thing that can be reviewed and tested on its own;
- includes its tests and documentation in the same change;
- changes a few hundred lines, and never more than 1,000, counting added and removed lines
  across code, tests and documentation. Generated table files do not count.

If a feature looks likely to exceed the limit, split it into more intents before starting.

### Template

```markdown
# <Feature name>

Status: draft | ready | in progress | done
Depends on: <other intents, or none>
Estimated size: <lines changed>

## Intent
What the player or developer gets, and why.

## Scope
- In:
- Out:

## Target hardware
Cost per update, memory use, and how it maps to Z80.

## Acceptance criteria
- [ ] Observable results

## Tests
What is tested and how.

## Documentation
What is written or updated.
```

## Open questions

The game design questions are listed in `CLAUDE.md`. An intent that depends on one of them
stays in `draft` until it is answered.
