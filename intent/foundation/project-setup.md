# Project setup and testing

Status: done
Depends on: none
Estimated size: 150 lines

## Intent
A page that runs and a test command that passes, so later features only add to them.

## Scope
- In: `index.html`, `js/main.js`, the folder layout from `CLAUDE.md`, a minimal
  `package.json` (ES modules, no dependencies), `node --test`.
- Out: game logic, drawing, the `z80/` tree (starts with the Spectrum port).

## Target hardware
None. Browser and development tooling only.

## Acceptance criteria
- [x] The page loads from a local server with no console errors.
- [x] `node --test` runs and passes with nothing installed.

## Tests
One smoke test that imports a `game/` module outside the browser.

## Documentation
`README.md`: how to run and test.
