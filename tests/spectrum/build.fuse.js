// Runs in Fuse: npm run test:spectrum
//
// The buildings: building, the stock and the discounts against JavaScript, and the building,
// mothership and map screens against its pictures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fuseMissing, runZ80 } from '../../tools/fuse/harness.js';
import { compareRecords, recordCase } from '../../tools/fuse/records.js';
import { screenPosition } from '../../tools/fuse/dump.js';
import { recordsOf } from './game-records.js';
import { Game } from '../../js/game/game.js';
import { Random } from '../../js/game/random.js';
import { Buildings, updateBuild } from '../../js/game/buildings.js';
import { State, STATE_BUILD, STATE_MENU, STATE_MAP } from '../../js/game/state.js';
import { Cargo } from '../../js/game/ore.js';
import {
  Input, INPUT_PRESSED, ACTION_UP, ACTION_DOWN, ACTION_LEFT, ACTION_RIGHT, ACTION_FIRE,
} from '../../js/game/input.js';
import * as s from '../../js/game/structs.js';
import { ZONES, BUILDINGS } from '../../js/game/constants.js';
import { Screen } from '../../js/platform/screen.js';
import { drawBuildScreen, drawBuildValues } from '../../js/platform/build.js';
import { drawMothership } from '../../js/platform/render.js';
import { drawMap } from '../../js/platform/map.js';
import { updateMap } from '../../js/game/map.js';

const skip = fuseMissing;
const logic = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/input.asm',
  'game/buildings.asm',
];
const screens = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/input.asm', 'game/bcd.asm',
  'game/level.asm', 'game/random.asm', 'game/state.asm', 'platform/screen.asm', 'platform/line.asm',
  'platform/render.asm', 'platform/text.asm', 'platform/font.asm', 'platform/panel.asm',
  'platform/map.asm', 'platform/build.asm', 'game/buildings.asm',
  '../tests/spectrum/game-records.asm',
];

let seed = 8080;
const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };
const digits = (n) => Number.parseInt(String(n), 16); // 199 as 0x0199

// A record with random levels in every zone, and stock that is sometimes short and sometimes
// plentiful.
function built(zone = random(ZONES)) {
  const buildings = new Buildings();
  buildings.set8(s.BUILD_ZONE, zone);
  buildings.set8(s.BUILD_OPEN, random(64));
  buildings.set8(s.BUILD_SALE, random(16));
  for (let i = 0; i < ZONES * BUILDINGS; i++) buildings.set8(s.BUILD_LEVELS + i, random(4));
  for (let type = 0; type < 4; type++) {
    buildings.set16(s.BUILD_STOCK + type * 2, digits(random(3) ? random(30) : random(10000)));
  }
  return buildings;
}

function update(name, buildings, cursor, pressed) {
  const input = new Input();
  input.set8(INPUT_PRESSED, pressed);
  return {
    name,
    records: {
      state: Uint8Array.of(STATE_BUILD, 0, 0, 0, cursor), input: input.bytes,
      built: buildings.bytes, out: new Uint8Array(1),
    },
    code: (a) => `
        ld hl, ${a.state}
        ld de, ${a.input}
        ld iy, ${a.built}
        call buildings_update
        ld a, 0
        rla
        ld (${a.out}), a`,
    js: (r) => {
      r.out[0] = updateBuild(new Buildings(r.built, 0), new State(r.state, 0), new Input(r.input, 0))
        ? 1 : 0;
    },
  };
}

test('the building screen moves, builds only with enough ore, and goes back', { skip }, async () => {
  const cases = [];
  for (let cursor = 0; cursor <= BUILDINGS; cursor++) {
    for (const pressed of [0, ACTION_UP, ACTION_DOWN, ACTION_FIRE, ACTION_DOWN | ACTION_FIRE]) {
      cases.push(update(`cursor ${cursor}, keys ${pressed}`, built(), cursor, pressed));
    }
  }
  // Exactly the cost of a level, and one short in each type.
  for (let short = -1; short < 4; short++) {
    const buildings = new Buildings();
    [6, 2, 2, 2].forEach((n, type) => buildings.set16(s.BUILD_STOCK + type * 2, digits(n - (type === short ? 1 : 0))));
    cases.push(update(`short of type ${short}`, buildings, 0, ACTION_FIRE));
  }
  // Borrowing between decimal digits, and between bytes.
  for (const have of [100, 1000, 112, 20]) {
    const buildings = new Buildings();
    for (let type = 0; type < 4; type++) buildings.set16(s.BUILD_STOCK + type * 2, digits(have));
    cases.push(update(`from ${have}`, buildings, 1, ACTION_FIRE));
  }
  for (let c = 0; c < 20; c++) cases.push(update(`random ${c}`, built(), random(BUILDINGS), ACTION_FIRE));
  // The last building of each zone: it opens the next, puts a ship on sale and leaves a notice.
  for (let zone = 0; zone < ZONES; zone++) {
    const buildings = built(zone);
    for (let b = 0; b < BUILDINGS; b++) buildings.set8(s.BUILD_LEVELS + zone * BUILDINGS + b, 3);
    buildings.set8(s.BUILD_LEVELS + zone * BUILDINGS + 2, 2);
    for (let type = 0; type < 4; type++) buildings.set16(s.BUILD_STOCK + type * 2, digits(9999));
    cases.push(update(`completing zone ${zone}`, buildings, 2, ACTION_FIRE));
  }
  // While a notice shows only Space does anything.
  for (const pressed of [0, ACTION_DOWN, ACTION_FIRE, ACTION_FIRE | ACTION_UP]) {
    const buildings = built();
    buildings.set8(s.BUILD_NOTICE, 1 + random(6));
    cases.push(update(`a notice, keys ${pressed}`, buildings, random(BUILDINGS), pressed));
  }
  await compareRecords(cases, { includes: logic });
});

test('the map picks a zone only when it is open', { skip }, async () => {
  const cases = [];
  for (let c = 0; c < 40; c++) {
    const buildings = new Buildings();
    buildings.set8(s.BUILD_OPEN, random(64));
    buildings.set8(s.BUILD_CURSOR, random(ZONES));
    buildings.set8(s.BUILD_DELAY, random(3));
    const input = new Input();
    input.set8(INPUT_PRESSED, [ACTION_FIRE, ACTION_FIRE | ACTION_RIGHT, ACTION_FIRE | ACTION_DOWN, 0,
      ACTION_FIRE | ACTION_LEFT][random(5)]);
    cases.push({
      name: `map ${c}`,
      records: { input: input.bytes, built: buildings.bytes, out: new Uint8Array(1) },
      code: (a) => `
        ld de, ${a.input}
        ld iy, ${a.built}
        call map_update
        ld a, 0
        rla
        ld (${a.out}), a`,
      js: (r) => { r.out[0] = updateMap(new Buildings(r.built, 0), new Input(r.input, 0)) ? 1 : 0; },
    });
  }
  await compareRecords(cases, { includes: [...logic, 'game/map.asm'] });
});

test('delivered ore joins the stock, stopping at 9999', { skip }, async () => {
  const cases = [[0, 0], [5, 7], [99, 1], [999, 1], [9990, 9], [9990, 10], [9999, 9999], [1234, 8766]]
    .map(([stock, carried]) => {
      const buildings = new Buildings();
      const cargo = new Cargo();
      for (let type = 0; type < 4; type++) {
        buildings.set16(s.BUILD_STOCK + type * 2, digits(stock));
        cargo.set16(s.CARGO_COUNTS + type * 2, type === 2 ? 0 : digits(carried));
      }
      return {
        name: `${stock} and ${carried}`,
        records: { built: buildings.bytes, cargo: cargo.bytes },
        code: (a) => `
        ld iy, ${a.built}
        ld de, ${a.cargo}
        call buildings_add_stock`,
        js: (r) => new Buildings(r.built, 0).addStock(new Cargo(r.cargo, 0)),
      };
    });
  await compareRecords(cases, { includes: logic });
});

// A game on one of the two screens, its records where game-records.asm has them.
function onScreen(state, buildings, cursor) {
  const generator = new Random();
  const game = new Game(generator);
  game.buildings.bytes.set(buildings.bytes);
  game.state.set8(s.STATE_CURRENT, state);
  game.state.set8(s.STATE_CURSOR, cursor);
  game.paid = 0x001234;
  return { game, records: recordsOf(game, generator, new Input()) };
}

// Draws with `code` on the Spectrum and `draw` in JavaScript, and compares the playfields. A screen
// with `whole` set fills all 24 rows, panel included.
async function compareScreens(tries) {
  const cases = tries.flatMap(({ records, code, whole }) => {
    const base = recordCase({ records, code: () => `        call screen_init\n${code}` });
    return [{ ...base, result: [0xc000, whole ? 6140 : 5120] },
      { ...base, result: [0xd800, whole ? 768 : 640] }];
  });
  const results = await runZ80(cases, { includes: screens });
  tries.forEach(({ name, game, draw, whole, skipRows = [] }, i) => {
    const expected = new Screen();
    draw(expected, game);
    const [bitmap, colours] = [results[i * 2], results[i * 2 + 1]];
    const wrong = [];
    for (let offset = 0; offset < bitmap.length; offset++) {
      const { x, y } = screenPosition(offset);
      if (y >= 160 && !whole) continue;
      if (skipRows.includes(y >> 3)) continue;
      const want = expected.drawing.bitmap[(y << 5) | (x >> 3)];
      if (bitmap[offset] !== want) wrong.push({ x, y, got: bitmap[offset], want });
    }
    assert.deepEqual(wrong.slice(0, 8), [], `${name}: ${wrong.length} bytes differ`);
    assert.deepEqual([...colours], [...expected.drawing.attributes.slice(0, colours.length)],
      `${name}: colours`);
  });
}

test('the building screen looks as in JavaScript', { skip }, async () => {
  const complete = new Buildings();
  for (let i = 0; i < BUILDINGS; i++) complete.set8(s.BUILD_LEVELS + i, 3);
  const some = new Buildings();
  some.set8(s.BUILD_LEVELS + 1, 2);
  some.set16(s.BUILD_STOCK, 0x9999);
  some.set16(s.BUILD_STOCK + 6, 0x0105);
  await compareScreens([['nothing built', new Buildings(), 0], ['some built', some, 1],
    ['all built', complete, BUILDINGS]].map(([name, buildings, cursor]) => ({
    name,
    ...onScreen(STATE_BUILD, buildings, cursor),
    code: '        call build_enter\n        call build_values',
    whole: true, // it covers the status panel
    skipRows: [16], // the munitions factory's NEXT line: the browser's until `port/ship/shop.md`
    draw: (screen, game) => {
      screen.clearPanel();
      drawBuildScreen(screen, game.buildings);
      drawBuildValues(screen, game.buildings, cursor);
    },
  })));
});

test('the mothership screen shows the discounted prices', { skip }, async () => {
  const cheap = new Buildings();
  for (let i = 0; i < ZONES * BUILDINGS; i++) cheap.set8(s.BUILD_LEVELS + i, 3);
  const some = new Buildings();
  some.set8(s.BUILD_LEVELS, 3); // the shipyard only
  await compareScreens([['nothing built', new Buildings()], ['some built', some], ['all built', cheap]]
    .map(([name, buildings]) => ({
      name,
      ...onScreen(STATE_MENU, buildings, 2),
      code: '        call mothership_screen',
      draw: (screen, game) => (
        drawMothership(screen, game.stats, game.paid, game.bonusPaid, game.buildings)),
    })));
});

test('the map looks as in JavaScript, with what is built and where the player is', { skip }, async () => {
  const some = new Buildings();
  some.set8(s.BUILD_LEVELS, 2);
  some.set8(s.BUILD_LEVELS + 5 * BUILDINGS + 2, 1);
  for (let i = 0; i < BUILDINGS; i++) some.set8(s.BUILD_LEVELS + BUILDINGS + i, 3); // zone 2 is done
  const places = [['a new game', new Buildings(), 0, 0], ['travelling', some, 3, 1], ['the last zone', some, 5, 1]];
  await compareScreens(places.map(([name, buildings, zone, travel]) => {
    const at = new Buildings(Uint8Array.from(buildings.bytes));
    at.set8(s.BUILD_OPEN, 0x3f); // closed zones are drawn dim in JavaScript only so far
    at.set8(s.BUILD_ZONE, travel ? 2 : 0);
    at.set8(s.BUILD_CURSOR, zone);
    at.set8(s.BUILD_TRAVEL, travel);
    return {
      name,
      ...onScreen(STATE_MAP, at, 0),
      code: '        call map_enter',
      whole: true, // it covers the status panel
      draw: (screen, game) => { screen.clearPanel(); drawMap(screen, game.buildings); },
    };
  }));
});
