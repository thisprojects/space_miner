# Space Miner

A 2D vector-graphics game for the ZX Spectrum 128 and Commodore 64, prototyped in
JavaScript. See `CLAUDE.md` for the rules and `intent/` for the plan.

The prototype needs only Python 3 (to serve the page) and Node.js (to test).

## Run

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. If the page is black after an update, reload it without the
cache (Cmd+Shift+R).

The title screen comes up first; Space opens the zone map, where W A S D choose and Space starts
the game. W thrusts, and A and D turn the ship. P pauses, and full stop steps one update.
L switches on the targeting laser, and W A S D then move its mark. Space fires a rocket at it.
Broken asteroids drop ore: fly into it to pick it up. M returns to the mothership to deliver ore,
buy fuel and repair. After a return with ore, a screen counts it into credits: Space skips, and
Space again goes on. At the mothership, BUILD spends delivered ore on buildings, which make fuel
and repairs cheaper, and TRAVEL moves to another zone. The map and building are in the browser
only, so far.

`sound-test.html` plays the emulated AY chip. X mutes. The title tune is `music/title.asm`: after
changing it, run `node tools/music.js`.

## Test

```sh
node --test
```

## Spectrum

```sh
node tools/build-spectrum.js
```

This needs pasmo, and writes a tape with two blocks: play's code at `0x8000`, and what only runs
with time to spare at `0x6000` (`z80/memory.asm`). Z80 tests run in Fuse with `npm run test:spectrum`. See
`docs/spectrum.md`.

## Layout

| Path | Contents |
|---|---|
| `js/main.js` | Entry point |
| `js/game/` | Portable logic: no DOM, no canvas |
| `js/platform/` | Browser-specific code |
| `tools/` | Development scripts, such as the table generator |
| `z80/` | The Spectrum game: `main.asm`, `game/` and `platform/`, built by `tools/build-spectrum.js` |
| `music/` | The title tune, as exported by the zx-editor Music Editor |
| `tests/` | Tests, named `*.test.js` |
| `docs/` | How each part works |
