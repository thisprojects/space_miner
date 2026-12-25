// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fuseMissing, runZ80 } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { screenPosition } from '../../tools/fuse/dump.js';
import {
  updateMenu, MENU_FUEL, MENU_REPAIR, MENU_LAUNCH, MENU_BUILD,
} from '../../js/game/menu.js';
import { Buildings } from '../../js/game/buildings.js';
import { State } from '../../js/game/state.js';
import { Stats } from '../../js/game/stats.js';
import { Ship } from '../../js/game/ship.js';
import {
  Input, ACTION_UP, ACTION_DOWN, ACTION_FIRE, INPUT_PRESSED,
} from '../../js/game/input.js';
import { Screen } from '../../js/platform/screen.js';
import { drawMothership, drawMenuCursor } from '../../js/platform/render.js';
import * as s from '../../js/game/structs.js';
import { FUEL_MAX, HULL_MAX, FREE_FUEL } from '../../js/game/constants.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/input.asm', 'game/bcd.asm',
  'game/motion.asm', 'game/ship.asm', 'game/random.asm', 'game/level.asm', 'game/ore.asm', '../tests/spectrum/scout.asm',
  'game/pool.asm', 'game/collision.asm', 'game/asteroid.asm', 'game/mothership.asm', 'game/menu.asm', 'game/buildings.asm',
];

let seed = 5150;
const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };

function craft(fuel, hull) {
  const ship = new Ship(new Uint8Array(s.SHIP_SIZE), 0);
  ship.reset();
  ship.set16(s.SHIP_FUEL, fuel);
  ship.set8(s.SHIP_HULL, hull);
  return ship.bytes;
}

function purse(credits) {
  const stats = new Stats(new Uint8Array(s.STATS_SIZE), 0);
  stats.reset();
  stats.credits = credits;
  return stats.bytes;
}

// Buildings with this many levels of the shipyard and of the refinery, over the zones.
function built(levels) {
  const buildings = new Buildings();
  for (let i = 0; i < levels; i++) {
    const zone = Math.floor(i / 3);
    buildings.set8(s.BUILD_LEVELS + zone * 3, i % 3 + 1);
    buildings.set8(s.BUILD_LEVELS + zone * 3 + 1, i % 3 + 1);
  }
  return buildings.bytes;
}

function menuCase(name, cursor, pressed, credits, fuel, hull, levels = 0) {
  const input = new Input();
  input.set8(INPUT_PRESSED, pressed);
  return {
    name,
    records: {
      state: Uint8Array.of(3, 0, 0, 0, cursor),
      input: input.bytes,
      stats: purse(credits),
      craft: craft(fuel, hull),
      built: built(levels),
      out: new Uint8Array(1),
    },
    code: (a) => `
        ld hl, ${a.state}
        ld de, ${a.input}
        ld bc, ${a.stats}
        ld ix, ${a.craft}
        ld iy, ${a.built}
        call menu_update
        ld a, 0
        rla
        ld (${a.out}), a`,
    js: (r) => {
      r.out[0] = updateMenu(new State(r.state, 0), new Input(r.input, 0), new Stats(r.stats, 0),
        new Ship(r.craft, 0), new Buildings(r.built, 0)) ? 1 : 0;
    },
  };
}

test('the arrow moves with W and S and stops at the ends; Space buys or launches', { skip }, async () => {
  const cases = [];
  const keys = [0, ACTION_UP, ACTION_DOWN, ACTION_FIRE, ACTION_UP | ACTION_FIRE, ACTION_DOWN | ACTION_FIRE,
    ACTION_UP | ACTION_DOWN];
  for (const cursor of [MENU_FUEL, MENU_REPAIR, MENU_LAUNCH, MENU_BUILD]) {
    for (const pressed of keys) {
      cases.push(menuCase(`cursor ${cursor}, keys ${pressed}`, cursor, pressed, 0x000100, 320, 40));
    }
  }
  await compareRecords(cases, { includes });
});

test('buying: exact, short and surplus credits, and nothing charged beyond full', { skip }, async () => {
  const cases = [];
  const purses = [0, 1, 3, 8, 9, 0x10, 0x100, 0x1000, 0x999999];
  for (const cursor of [MENU_FUEL, MENU_REPAIR]) {
    for (const credits of purses) {
      cases.push(menuCase(`cursor ${cursor}, credits ${credits.toString(16)}`, cursor, ACTION_FIRE, credits, 100, 40));
    }
    for (const [fuel, hull] of [[0, 0], [FUEL_MAX - 20, HULL_MAX - 2], [FUEL_MAX - 16, HULL_MAX - 1], [FUEL_MAX, HULL_MAX],
      [FUEL_MAX - 1, HULL_MAX], [FREE_FUEL, 79], [1265, 73], [1264, 72]]) {
      cases.push(menuCase(`cursor ${cursor}, fuel ${fuel}, hull ${hull}`, cursor, ACTION_FIRE, 0x000500, fuel, hull));
    }
  }
  // Borrowing between decimal digits.
  cases.push(menuCase('borrow', MENU_FUEL, ACTION_FIRE, 0x001000, 0, 80));
  cases.push(menuCase('borrow across', MENU_REPAIR, ACTION_FIRE, 0x100000, 0, 10));
  for (let c = 0; c < 12; c++) {
    cases.push(menuCase(`random ${c}`, random(2), ACTION_FIRE, Number.parseInt(String(random(1000)), 16), random(FUEL_MAX + 1), random(HULL_MAX + 1)));
  }
  // Each step of the discount, with money enough and short.
  for (const cursor of [MENU_FUEL, MENU_REPAIR]) {
    for (const levels of [1, 3, 6, 11, 16, 18]) {
      for (const credits of [0, 2, 5, 0x20]) {
        cases.push(menuCase(`cursor ${cursor}, ${levels} levels, ${credits} credits`, cursor, ACTION_FIRE,
          credits, 100, 40, levels));
      }
    }
  }
  await compareRecords(cases, { includes });
});

// The mothership screen against drawMothership and drawMenuCursor.
const screenIncludes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'platform/screen.asm',
  'platform/line.asm', 'platform/render.asm', 'platform/text.asm', 'platform/font.asm', '../tests/spectrum/held.asm',
];

function expectedScreen(paid, bonus, complete, cursor) {
  const screen = new Screen();
  const stats = new Stats(new Uint8Array(s.STATS_SIZE), 0);
  stats.reset();
  for (let t = 0; t < 4; t++) {
    stats.set16(s.STATS_REQUIRED + t * 2, 3);
    stats.set16(s.STATS_DELIVERED + t * 2, complete ? 3 : 1);
  }
  drawMothership(screen, stats, paid, bonus, new Buildings());
  drawMenuCursor(screen, cursor);
  return screen;
}

test('the mothership screen and its arrow look as in JavaScript', { skip }, async () => {
  const tries = [
    [0x20, false, true, 2], [0x123456, true, true, 0], [0, false, false, 1], [0x999999, true, false, 2],
  ];
  const results = await runZ80(tries.map(([paid, bonus, complete, cursor]) => ({
    code: `        LOCAL over, visit
        jp over
visit:  DEFB ${bonus ? 1 : 0}, ${paid & 255}, ${(paid >> 8) & 255}, ${paid >> 16}
over:
        call screen_init
        ld hl, visit
        ld a, ${complete ? 1 : 0}
        ld de, 0x0808                   ; full price for both
        call render_mothership
        ld a, ${cursor}
        call render_menu_cursor`,
    result: [0xc000, 6140],
  })), { includes: screenIncludes });
  results.forEach((bytes, i) => {
    const expected = expectedScreen(...tries[i]);
    const wrong = [];
    for (let offset = 0; offset < bytes.length; offset++) {
      const { x, y } = screenPosition(offset);
      const want = expected.drawing.bitmap[(y << 5) | (x >> 3)];
      if (bytes[offset] !== want) wrong.push({ x, y, got: bytes[offset], want });
    }
    assert.deepEqual(wrong.slice(0, 8), [], `screen ${i}: ${wrong.length} bytes differ`);
  });
});
