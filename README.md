# Space Miner

A 2D vector-graphics game for the ZX Spectrum 128, prototyped in
JavaScript. See `CLAUDE.md` for the rules and `intent/` for the plan.

The prototype needs only Python 3 (to serve the page) and Node.js (to test).

## Run

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. If the page is black after an update, reload it without the
cache (Cmd+Shift+R). The game is many small modules, and a browser can keep an old copy of some of
them, so a page can look updated but play as before (the panel shows a new thing while the old
code runs). `python3 tools/serve.py` serves the same way but tells the browser to keep nothing; use
it while developing.

The title screen comes up first; Space opens the zone map, where W A S D choose and Space starts
the game. W thrusts, and A and D turn the ship. The title also offers PASSWORD, to go back to a saved point. P pauses, and full stop steps one update. O adds asteroids and T places a turret, for testing.
L switches on the targeting laser, and W A S D then move its mark. Space fires a rocket at it.
Broken asteroids drop ore: fly into it to pick it up. M returns to the mothership to deliver ore,
buy fuel and repair. After a return with ore, a screen counts it into credits: Space skips, and
Space again goes on. At the mothership, BUILD spends delivered ore on buildings, which make fuel
and repairs cheaper, and TRAVEL moves to another zone.

For testing, `http://localhost:8000/?cheat=1` starts each new game with every zone open, every ship
on sale, 999,999 credits and 9,999 of each ore in stock (the page says CHEAT). `?seed=1234` repeats
a game. Both can be used together: `?seed=1234&cheat=1`.

`sound-test.html` plays the emulated AY chip. X mutes. The title tune is `music/title.asm`: after
changing it, run `node tools/music.js`.

## Test

```sh
node --test              # JavaScript
npm run test:spectrum    # Z80, in Fuse: macOS, pasmo, Fuse and swiftc; about 5 minutes
```

## Spectrum

```sh
node tools/build-spectrum.js
```

This needs pasmo, and writes `build/space_miner.tap` with four blocks: what only runs with time to spare at `0x6000`
(`z80/memory.asm`), play's code at `0x8000`, the code that lives in bank 0, and data read rarely in bank 7 at `0xDB00`. Z80 tests run in Fuse with `npm run test:spectrum`. See
`docs/spectrum.md`.

## Layout

| Path | Contents |
|---|---|
| `js/main.js` | Entry point |
| `js/game/` | Portable logic: no DOM, no canvas |
| `js/platform/` | Browser-specific code |
| `tools/` | Development scripts, such as the table generator |
| `z80/` | The Spectrum game: `main.asm`, `game/`, `platform/` and `banks/`, built by `tools/build-spectrum.js` |
| `music/` | The title tune, as exported by the zx-editor Music Editor |
| `tests/` | Tests, named `*.test.js` |
| `docs/` | How each part works |
