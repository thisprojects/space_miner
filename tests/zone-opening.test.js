// Zones that open in turn: the spine, the notice, closed zones on the map, the fanfare.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import { Buildings, updateBuild, NO_ZONE } from '../js/game/buildings.js';
import { updateMap } from '../js/game/map.js';
import { State, STATE_BUILD, STATE_MAP } from '../js/game/state.js';
import { Effects } from '../js/game/effects.js';
import { updateEvents } from '../js/game/events.js';
import { ZONE_NEXT, ZONE_SHIP, EFFECT_TABLE } from '../js/game/tables.js';
import { EFFECT_BUY, EFFECT_FANFARE, ZONES, BUILDINGS } from '../js/game/constants.js';
import * as keys from '../js/game/input.js';
import * as s from '../js/game/structs.js';
import {
  Screen, WHITE, attribute,
} from '../js/platform/screen.js';
import { drawMap, CLOSED_INK, ZONE_INKS } from '../js/platform/map.js';
import { drawBuildScreen, drawBuildValues } from '../js/platform/build.js';
import { FONT, FONT_FIRST } from '../js/platform/font.js';

const press = (action) => {
  const input = new keys.Input();
  input.set8(keys.INPUT_HELD, action);
  input.set8(keys.INPUT_PRESSED, action);
  return input;
};
const NOTHING = press(0);
const SPACE = press(keys.ACTION_FIRE);
const DOWN = press(keys.ACTION_DOWN);

const SPINE = [0, 1, 2, 5, 4, 3]; // ALPHA BETA GAMMA ZETA EPSILON DELTA

// A game on the building screen, in `zone`, with that zone's last building one level short.
function nearlyDone(zone) {
  const buildings = new Buildings();
  buildings.reset();
  buildings.set8(s.BUILD_ZONE, zone);
  for (let b = 0; b < BUILDINGS; b++) buildings.set8(s.BUILD_LEVELS + zone * BUILDINGS + b, 3);
  buildings.set8(s.BUILD_LEVELS + zone * BUILDINGS + 2, 2);
  for (let type = 0; type < 4; type++) buildings.set16(s.BUILD_STOCK + type * 2, 0x9999);
  const state = new State();
  state.set8(s.STATE_CURSOR, 2);
  return { buildings, state };
}

test('a new game has only ALPHA open, and no ship on sale', () => {
  const buildings = new Buildings();
  buildings.reset();
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((z) => buildings.isOpen(z)),
    [true, false, false, false, false, false]);
  assert.equal(buildings.u8(s.BUILD_SALE), 0);
  assert.equal(buildings.u8(s.BUILD_NOTICE), 0);
});

test('the tables follow the spine', () => {
  SPINE.forEach((zone, i) => {
    assert.equal(ZONE_NEXT[zone], i + 1 < SPINE.length ? SPINE[i + 1] : NO_ZONE);
  });
  assert.deepEqual([...ZONE_SHIP], [2, 4, 8, 0, 0, 0]); // Hauler, Tank, Fighter
});

test('completing a zone opens the next on the spine and puts its ship on sale', () => {
  let sale = 0;
  SPINE.forEach((zone, i) => {
    const { buildings, state } = nearlyDone(zone);
    updateBuild(buildings, state, SPACE);
    assert.equal(buildings.u8(s.BUILD_BUILT), i === SPINE.length - 1 ? 3 : 2, 'built, and completed the zone (3 for the last)');
    assert.equal(buildings.u8(s.BUILD_NOTICE), zone + 1);
    sale |= ZONE_SHIP[zone];
    assert.equal(buildings.u8(s.BUILD_SALE), ZONE_SHIP[zone]);
    for (let z = 0; z < ZONES; z++) {
      const opened = z === 0 || z === (SPINE[i + 1] ?? -1);
      assert.equal(buildings.isOpen(z), opened, `zone ${z} after completing ${zone}`);
    }
  });
  assert.equal(sale, 14);
});

test('a building that does not complete the zone leaves no notice', () => {
  const { buildings, state } = nearlyDone(0);
  buildings.set8(s.BUILD_LEVELS + 2, 1); // two levels short
  updateBuild(buildings, state, SPACE);
  assert.equal(buildings.u8(s.BUILD_BUILT), 1);
  assert.equal(buildings.u8(s.BUILD_NOTICE), 0);
  assert.equal(buildings.isOpen(1), false);
});

test('while the notice shows only Space does anything, and it clears the notice', () => {
  const { buildings, state } = nearlyDone(0);
  updateBuild(buildings, state, SPACE);
  const stock = buildings.stock(0);
  assert.equal(updateBuild(buildings, state, DOWN), false);
  assert.equal(state.u8(s.STATE_CURSOR), 2, 'the cursor stays');
  assert.equal(updateBuild(buildings, state, NOTHING), false);
  assert.equal(buildings.u8(s.BUILD_NOTICE), 1);
  updateBuild(buildings, state, SPACE);
  assert.equal(buildings.u8(s.BUILD_NOTICE), 0);
  assert.equal(buildings.stock(0), stock, 'Space cleared it without building');
  assert.equal(buildings.u8(s.BUILD_BUILT), 0);
});

test('Space on a closed zone does nothing; on an open one it picks', () => {
  const buildings = new Buildings();
  buildings.reset();
  buildings.set8(s.BUILD_CURSOR, 1);
  assert.equal(updateMap(buildings, SPACE), false);
  buildings.set8(s.BUILD_OPEN, 3);
  assert.equal(updateMap(buildings, SPACE), true);
});

test('from the title only ALPHA can be played, until BETA opens', () => {
  const game = new Game(new Random());
  game.update(SPACE);
  assert.equal(game.state.current, STATE_MAP);
  game.buildings.set8(s.BUILD_CURSOR, 4);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_MAP, 'EPSILON is closed');
  game.buildings.set8(s.BUILD_CURSOR, 0);
  game.update(SPACE);
  assert.equal(game.buildings.u8(s.BUILD_PAGE), 2, 'its screen shows');
  game.update(SPACE);
  assert.notEqual(game.state.current, STATE_MAP);
});

test('a game over and a new game close the zones again', () => {
  const game = new Game(new Random());
  game.update(SPACE);
  game.buildings.set8(s.BUILD_OPEN, 0x3f);
  game.start();
  assert.equal(game.buildings.u8(s.BUILD_OPEN), 1);
});

test('the fanfare sounds for a completed zone, with the buy sound, and not otherwise', () => {
  const run = (built) => {
    const game = new Game(new Random());
    game.state.set8(s.STATE_CURRENT, STATE_BUILD);
    const effects = new Effects();
    effects.reset();
    const listen = () => updateEvents(game.heard, effects, EFFECT_TABLE, game);
    listen();
    effects.reset();
    game.buildings.set8(s.BUILD_BUILT, built);
    listen();
    return [0, 1, 2].map((c) => effects.u8(s.SND_CHANNELS + c * s.CHAN_SIZE + s.CHAN_EFFECT) - 1)
      .filter((id) => id >= 0).sort((a, b) => a - b);
  };
  assert.deepEqual(run(1), [EFFECT_BUY]);
  assert.deepEqual(run(2), [EFFECT_BUY, EFFECT_FANFARE]);
  assert.ok(EFFECT_TABLE[EFFECT_FANFARE * 8] > EFFECT_TABLE[EFFECT_BUY * 8], 'it is not dropped');
});

// The cell's colour on the drawing buffer.
const inkAt = (screen, column, row) => screen.drawing.attributes[row * 32 + column];

test('closed zones are dark blue, name and icons, and open ones keep their colours', () => {
  const buildings = new Buildings();
  buildings.reset();
  const screen = new Screen();
  drawMap(screen, buildings);
  assert.equal(inkAt(screen, 1, 3), ZONE_INKS[0], 'ALPHA is open');
  assert.equal(inkAt(screen, 12, 3), attribute(CLOSED_INK), 'BETA is not');
  for (const column of [12, 13, 15, 16, 18, 19]) {
    for (const row of [5, 6]) assert.equal(inkAt(screen, column, row), attribute(CLOSED_INK));
  }
  assert.equal(inkAt(screen, 1, 5), attribute(WHITE), 'an open zone, nothing built: white outline');
  buildings.set8(s.BUILD_OPEN, 3);
  const again = new Screen();
  drawMap(again, buildings);
  assert.equal(inkAt(again, 12, 3), ZONE_INKS[1]);
});

const lit = (screen, column, row) => screen.drawing.bitmap
  .subarray(row * 8 * 32, (row + 1) * 8 * 32).some((byte, i) => (i & 31) === column && byte !== 0);

test('the notice replaces the building table, and names the zone that opens', () => {
  const { buildings } = nearlyDone(1);
  buildings.set8(s.BUILD_NOTICE, 2); // BETA completed: GAMMA opens
  const screen = new Screen();
  drawBuildScreen(screen, buildings);
  drawBuildValues(screen, buildings, 0);
  const text = (row, column, string) => [...string].every((ch, i) => {
    for (let line = 0; line < 8; line++) {
      const want = FONT[(ch.charCodeAt(0) - FONT_FIRST) * 8 + line];
      if (screen.drawing.bitmap[(row * 8 + line) * 32 + column + i] !== want) return false;
    }
    return true;
  });
  assert.ok(text(7, 9, 'ZONE COMPLETE'));
  assert.ok(text(10, 14, 'BETA'));
  assert.ok(text(13, 7, 'GAMMA IS NOW OPEN'));
  assert.ok(text(22, 10, 'SPACE GO ON'));
  assert.equal(lit(screen, 2, 7), false, 'no table, no arrow');
  assert.equal(lit(screen, 4, 19), false, 'no BACK line');
});

test('completing the last zone says so, and opens nothing', () => {
  const { buildings } = nearlyDone(3);
  buildings.set8(s.BUILD_NOTICE, 4); // DELTA
  const screen = new Screen();
  drawBuildScreen(screen, buildings);
  const row = (r) => screen.drawing.bitmap.subarray(r * 8 * 32, (r + 1) * 8 * 32).some((b) => b !== 0);
  assert.ok(row(7) && row(10) && row(13));
});
