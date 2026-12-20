// Victory (intent/progression/victory.md): the page after the notice of the last zone, once, with the sound and the totals.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import { Buildings } from '../js/game/buildings.js';
import { STATE_BUILD, STATE_MENU } from '../js/game/state.js';
import { Effects } from '../js/game/effects.js';
import { updateEvents } from '../js/game/events.js';
import { EFFECT_TABLE, VICTORY_PICTURE, ZONE_NEXT } from '../js/game/tables.js';
import {
  EFFECT_BUY, EFFECT_FANFARE, EFFECT_VICTORY, EFFECT_COUNT, PAGE_WIN, ZONES, BUILDINGS, SHIP_TYPES,
} from '../js/game/constants.js';
import * as keys from '../js/game/input.js';
import * as s from '../js/game/structs.js';
import { Screen } from '../js/platform/screen.js';
import {
  drawVictory, lastZone, shipsOwned, levelsReached, WIN_PICTURE_X, WIN_PICTURE_Y,
} from '../js/platform/victory.js';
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

const SPINE = [0, 1, 2, 5, 4, 3];
const LAST = 3; // DELTA

// A game on the building screen, in `zone`, with that zone's last building one level short.
function nearlyDone(zone) {
  const game = new Game(new Random());
  game.state.set8(s.STATE_CURRENT, STATE_BUILD);
  game.buildings.set8(s.BUILD_ZONE, zone);
  for (let b = 0; b < BUILDINGS; b++) game.buildings.set8(s.BUILD_LEVELS + zone * BUILDINGS + b, 3);
  game.buildings.set8(s.BUILD_LEVELS + zone * BUILDINGS + 2, 2);
  for (let type = 0; type < 4; type++) game.buildings.set16(s.BUILD_STOCK + type * 2, 0x9999);
  game.state.set8(s.STATE_CURSOR, 2);
  return game;
}

test('the last zone is the one with nothing to open, and the picture is a full line list', () => {
  assert.equal(lastZone(), LAST);
  assert.equal(ZONE_NEXT[LAST], 255);
  assert.equal(ZONES, 6);
  const lines = VICTORY_PICTURE[0];
  assert.ok(lines > 10 && lines <= 40);
  for (let i = 0; i < lines; i++) {
    const [x1, y1, x2, y2] = VICTORY_PICTURE.slice(1 + i * 4, 5 + i * 4);
    assert.ok(Math.max(x1, x2) < 192 && Math.max(y1, y2) < 80, `line ${i} is in the box`);
  }
  assert.equal(VICTORY_PICTURE.length, 161);
});

test('completing the last zone gives 3, after the notice the victory page, then Space goes back to the buildings', () => {
  const game = nearlyDone(LAST);
  game.update(SPACE);
  assert.equal(game.buildings.u8(s.BUILD_BUILT), 3);
  assert.equal(game.buildings.u8(s.BUILD_NOTICE), LAST + 1);
  assert.equal(game.buildings.u8(s.BUILD_PAGE), 0, 'the notice first');
  game.update(NOTHING);
  assert.equal(game.buildings.u8(s.BUILD_BUILT), 0);
  game.update(SPACE); // the notice goes
  assert.equal(game.buildings.u8(s.BUILD_NOTICE), 0);
  assert.equal(game.buildings.u8(s.BUILD_PAGE), PAGE_WIN);
  assert.equal(game.state.current, STATE_BUILD);
  game.update(press(keys.ACTION_DOWN));
  assert.equal(game.buildings.u8(s.BUILD_PAGE), PAGE_WIN, 'only Space leaves');
  game.update(SPACE);
  assert.equal(game.buildings.u8(s.BUILD_PAGE), 0, 'the table again');
  assert.equal(game.state.current, STATE_BUILD);
  game.update(press(keys.ACTION_DOWN));
  game.update(SPACE); // BACK is two lines down from the cursor at 2: cursor 3 is BACK
  assert.equal(game.state.current, STATE_MENU, 'and the game goes on as before');
});

test('no other zone shows it, and nothing completes the last zone twice', () => {
  for (const zone of SPINE.filter((z) => z !== LAST)) {
    const game = nearlyDone(zone);
    game.update(SPACE);
    assert.equal(game.buildings.u8(s.BUILD_BUILT), 2, `zone ${zone}`);
    game.update(SPACE);
    assert.equal(game.buildings.u8(s.BUILD_PAGE), 0, `zone ${zone} has no victory page`);
  }
  const game = nearlyDone(LAST);
  game.update(SPACE);
  game.update(SPACE);
  game.update(SPACE); // the win page, then the table
  game.update(SPACE); // a building on a complete zone: nothing to build, so no built value, no notice
  assert.equal(game.buildings.u8(s.BUILD_NOTICE), 0);
  assert.notEqual(game.buildings.u8(s.BUILD_PAGE), PAGE_WIN);
});

test('a game restored from a password does not show it', async () => {
  const { Password, encodePassword, decodePassword } = await import('../js/game/password.js');
  const game = new Game(new Random());
  for (let z = 0; z < ZONES; z++) for (let b = 0; b < BUILDINGS; b++) game.buildings.set8(s.BUILD_LEVELS + z * BUILDINGS + b, 3);
  game.buildings.set8(s.BUILD_OPEN, 0x3f);
  game.buildings.set8(s.BUILD_SALE, 0x0e);
  game.fleet.set8(s.FLEET_OWNED, 0x0f);
  const text = new Password();
  encodePassword(text, game.buildings, game.fleet, 0);
  const fresh = new Game(new Random());
  assert.ok(decodePassword(text, fresh.buildings, fresh.fleet, fresh.stats));
  assert.equal(fresh.buildings.u8(s.BUILD_NOTICE), 0);
  assert.equal(fresh.buildings.u8(s.BUILD_PAGE), 0);
});

test('the victory sound replaces the fanfare, with the buy sound, and is longer', () => {
  const heard = (built) => {
    const game = nearlyDone(LAST);
    const listen = new Effects();
    listen.reset();
    game.heard.set8(s.HEARD_STATE, STATE_BUILD);
    game.buildings.set8(s.BUILD_BUILT, built);
    const asked = [];
    const original = listen.request.bind(listen);
    listen.request = (table, id) => { asked.push(id); return original(table, id); };
    updateEvents(game.heard, listen, EFFECT_TABLE, game);
    return asked;
  };
  assert.deepEqual(heard(3).sort(), [EFFECT_BUY, EFFECT_VICTORY].sort());
  assert.deepEqual(heard(2).sort(), [EFFECT_BUY, EFFECT_FANFARE].sort());
  assert.equal(EFFECT_COUNT, 18);
  assert.ok(EFFECT_TABLE[EFFECT_VICTORY * 8 + 1] > EFFECT_TABLE[EFFECT_FANFARE * 8 + 1] * 1.5, 'longer than the fanfare');
});

test('the totals: ships owned, and the levels reached added up', () => {
  const game = new Game(new Random());
  assert.equal(shipsOwned(game.fleet), 1);
  game.fleet.set8(s.FLEET_OWNED, 0x0f);
  assert.equal(shipsOwned(game.fleet), SHIP_TYPES);
  [0x01, 0x12, 0x09, 0x99, 0x03, 0x20].forEach((level, i) => game.zone.set8(s.ZONE_LEVEL + i, level));
  assert.equal(levelsReached(game.zone), 0x0144); // 1 + 12 + 9 + 99 + 3 + 20 = 144, in decimal digits
});

test('the page shows YOU WIN, the totals, the words and the picture, over every other screen', () => {
  const game = new Game(new Random());
  game.fleet.set8(s.FLEET_OWNED, 0x0b); // three ships
  [0x01, 0x12, 0x09, 0x04, 0x03, 0x20].forEach((level, i) => game.zone.set8(s.ZONE_LEVEL + i, level));
  const screen = new Screen();
  drawVictory(screen, game.fleet, game.zone);
  const text = (row, column, string) => [...string].every((ch, i) => {
    for (let line = 0; line < 8; line++) {
      if (screen.drawing.bitmap[(row * 8 + line) * 32 + column + i] !== FONT[(ch.charCodeAt(0) - FONT_FIRST) * 8 + line]) return false;
    }
    return true;
  });
  assert.ok(text(1, 12, 'YOU WIN'));
  assert.ok(text(14, 9, 'SHIPS OWNED') && text(14, 21, '3'));
  assert.ok(text(15, 9, 'LEVELS REACHED') && text(15, 24, '049'));
  assert.ok(text(17, 6, 'THE ZONES STAY OPEN.'));
  assert.ok(text(22, 10, 'SPACE GO ON'));
  let ink = 0;
  for (let y = WIN_PICTURE_Y; y < WIN_PICTURE_Y + 80; y++) {
    for (let x = WIN_PICTURE_X; x < WIN_PICTURE_X + 192; x++) {
      if (screen.drawing.bitmap[(y << 5) | (x >> 3)] & (0x80 >> (x & 7))) ink++;
    }
  }
  assert.ok(ink > 150, `the picture has ${ink} pixels set`);
  const table = new Screen();
  const buildings = new Buildings();
  buildings.set8(s.BUILD_PAGE, PAGE_WIN);
  drawBuildScreen(table, buildings, game.password);
  drawBuildValues(table, buildings, 0, game.fleet, game.stats);
  assert.ok(table.drawing.bitmap.every((byte) => byte === 0), 'the building screen draws nothing of its own on this page');
});
