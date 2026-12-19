// A zone's screen: shown when a zone is picked on the map, with Space to go on (intent/zones/zone-screens.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import { Buildings } from '../js/game/buildings.js';
import { STATE_MAP, STATE_PLAYING, STATE_MENU } from '../js/game/state.js';
import * as keys from '../js/game/input.js';
import * as s from '../js/game/structs.js';
import { ZONES, PAGE_ZONE } from '../js/game/constants.js';
import { ZONE_PICTURES } from '../js/game/tables.js';
import { Screen } from '../js/platform/screen.js';
import {
  drawZoneScreen, NEW_HERE, OBJECTIVE, COMPLETE, TEXT_WIDTH, PICTURE_X, PICTURE_Y, PICTURE_BYTES,
} from '../js/platform/zonescreen.js';

const press = (action) => {
  const input = new keys.Input();
  input.set8(keys.INPUT_HELD, action);
  input.set8(keys.INPUT_PRESSED, action);
  return input;
};
const SPACE = press(keys.ACTION_FIRE);
const NONE = press(0);
const DOWN = press(keys.ACTION_DOWN);

test('Space on the map shows the zone\'s screen; only Space goes on, into the level', () => {
  const game = new Game(new Random());
  game.update(SPACE); // the title: the map
  game.update(SPACE); // ALPHA
  assert.equal(game.state.current, STATE_MAP);
  assert.equal(game.buildings.u8(s.BUILD_PAGE), PAGE_ZONE);
  game.update(DOWN);
  game.update(NONE);
  assert.equal(game.state.current, STATE_MAP, 'nothing else does anything');
  assert.equal(game.buildings.u8(s.BUILD_CURSOR), 0, 'and the map\'s cursor does not move');
  game.update(SPACE);
  assert.equal(game.state.current, STATE_PLAYING);
  assert.equal(game.buildings.u8(s.BUILD_PAGE), 0);
});

test('travelling to a zone shows its screen, then returns to the mothership', () => {
  const game = new Game(new Random());
  game.update(SPACE);
  game.update(SPACE);
  game.update(SPACE);
  game.buildings.set8(s.BUILD_OPEN, 3);
  game.state.set8(s.STATE_CURRENT, STATE_MENU);
  game.state.set8(s.STATE_CURSOR, 4); // TRAVEL
  game.update(SPACE);
  game.update(press(keys.ACTION_RIGHT));
  game.update(SPACE);
  assert.equal(game.state.current, STATE_MAP);
  assert.equal(game.buildings.zone, 1);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_MENU);
  assert.equal(game.buildings.u8(s.BUILD_PAGE), 0);
});

test('every zone has its picture, its words and a screen that fits', () => {
  const seen = new Set();
  for (let zone = 0; zone < ZONES; zone++) {
    const at = zone * PICTURE_BYTES;
    const count = ZONE_PICTURES[at];
    assert.ok(count >= 20 && count <= 40, `zone ${zone}: ${count} lines`);
    for (let line = 0; line < count; line++) {
      const [x0, y0, x1, y1] = ZONE_PICTURES.subarray(at + 1 + line * 4, at + 5 + line * 4);
      assert.ok(Math.max(x0, x1) < 192 && Math.max(y0, y1) < 80, `zone ${zone} line ${line} is in the box`);
      assert.ok(Math.abs(x1 - x0) <= 127 && Math.abs(y1 - y0) <= 127, 'a line the routine can draw');
    }
    assert.ok(PICTURE_X + 191 < 256 && PICTURE_Y + 79 < 160, 'the box is in the playfield');
    for (const text of [...NEW_HERE[zone], ...OBJECTIVE, ...COMPLETE]) assert.ok(text.length <= TEXT_WIDTH, text);
    const buildings = new Buildings();
    buildings.reset();
    buildings.set8(s.BUILD_ZONE, zone);
    const screen = new Screen();
    drawZoneScreen(screen, buildings);
    seen.add([...screen.drawing.bitmap].join());
  }
  assert.equal(seen.size, ZONES, 'no two zones look alike');
});

test('a complete zone says so', () => {
  const draw = (complete) => {
    const buildings = new Buildings();
    buildings.reset();
    if (complete) for (let b = 0; b < 3; b++) buildings.set8(s.BUILD_LEVELS + b, 3);
    const screen = new Screen();
    drawZoneScreen(screen, buildings);
    return [...screen.drawing.bitmap].join();
  };
  assert.notEqual(draw(true), draw(false));
});
