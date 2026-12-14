# Space Miner

A 2D vector-graphics game for the ZX Spectrum 128 and Commodore 64, prototyped in
JavaScript. See `CLAUDE.md` for the rules and `intent/` for the plan.

The prototype needs only Python 3 (to serve the page) and Node.js (to test).

## Run

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. For now the page shows a test pattern (a ship, asteroids, stars and a coloured panel) and an update
counter. P pauses, and full stop
steps one update. W thrusts, and A and D turn the ship.
Space starts the game. M returns to the mothership to deliver ore, buy fuel and repair.
L switches on the targeting laser, and W A S D then move its mark. Space fires a rocket at it.
Broken asteroids drop ore: fly into it to pick it up.

## Test

```sh
node --test
```

## Spectrum

```sh
node tools/build-spectrum.js
```

This needs pasmo. Z80 tests run in Fuse with `npm run test:spectrum`. See
`docs/spectrum.md`.

## Layout

| Path | Contents |
|---|---|
| `js/main.js` | Entry point |
| `js/game/` | Portable logic: no DOM, no canvas |
| `js/platform/` | Browser-specific code |
| `tools/` | Development scripts, such as the table generator |
| `z80/` | Spectrum code (constants, tables and a start-up program so far) |
| `tests/` | Tests, named `*.test.js` |
| `docs/` | How each part works |
