// Passwords: the format, every state round trip, every one-letter change refused, and the title and code page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, TITLE_NEW, TITLE_PASSWORD, TITLE_ENTRY } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import { Buildings } from '../js/game/buildings.js';
import { Fleet } from '../js/game/shiptype.js';
import { Stats } from '../js/game/stats.js';
import {
  Password, encodePassword, decodePassword, creditHundreds, PASS_LETTERS, CREDITS_MOST,
} from '../js/game/password.js';
import { STATE_TITLE, STATE_MAP, STATE_MENU, STATE_BUILD } from '../js/game/state.js';
import { PAGE_CODE, BUILDINGS, ZONES } from '../js/game/constants.js';
import { ZONE_NEXT, ZONE_SHIP, PASSWORD_LETTERS } from '../js/game/tables.js';
import * as keys from '../js/game/input.js';
import * as s from '../js/game/structs.js';
import { Screen } from '../js/platform/screen.js';
import { drawCodePage } from '../js/platform/password.js';
import { FONT, FONT_FIRST } from '../js/platform/font.js';

const press = (action) => {
  const input = new keys.Input();
  input.set8(keys.INPUT_HELD, action);
  input.set8(keys.INPUT_PRESSED, action);
  return input;
};
const NOTHING = press(0);
const SPACE = press(keys.ACTION_FIRE);
const UP = press(keys.ACTION_UP);
const DOWN = press(keys.ACTION_DOWN);
const RIGHT = press(keys.ACTION_RIGHT);
const LEFT = press(keys.ACTION_LEFT);
const MOTHERSHIP = press(keys.ACTION_MOTHERSHIP);

const SPINE = [0, 1, 2, 5, 4, 3];

// A reachable state from a seed: some zones of the spine complete, levels in the open zone, ships owned of
// those on sale, a zone that is open, and credits.
function somewhere(seed) {
  const random = new Random();
  random.seed(seed + 1);
  const next = () => random.next16();
  const buildings = new Buildings();
  buildings.reset();
  const fleet = new Fleet();
  fleet.reset();
  const stats = new Stats();
  stats.reset();
  const done = next() % (ZONES + 1);
  let open = 1;
  let sale = 0;
  for (let i = 0; i < done; i++) {
    const zone = SPINE[i];
    for (let b = 0; b < BUILDINGS; b++) buildings.set8(s.BUILD_LEVELS + zone * 3 + b, 3);
    if (ZONE_NEXT[zone] !== 255) open |= 1 << ZONE_NEXT[zone];
    sale |= ZONE_SHIP[zone];
  }
  for (let zone = 0; zone < ZONES; zone++) { // the zones open and not complete are part built
    if (!((open >> zone) & 1) || SPINE.indexOf(zone) < done) continue;
    for (let b = 0; b < BUILDINGS; b++) buildings.set8(s.BUILD_LEVELS + zone * 3 + b, next() % 3);
  }
  const openZones = [0, 1, 2, 3, 4, 5].filter((zone) => (open >> zone) & 1);
  buildings.set8(s.BUILD_ZONE, openZones[next() % openZones.length]);
  buildings.set8(s.BUILD_OPEN, open);
  buildings.set8(s.BUILD_SALE, sale);
  fleet.set8(s.FLEET_OWNED, 1 | (sale & next() & 0x0e));
  const credits = ((next() % 100) << 12) | ((next() % 10) << 8) | (next() % 100);
  stats.credits = credits & 0xfff0ff ? credits : 0;
  return { buildings, fleet, stats };
}

function snapshot({ buildings, fleet, stats }) {
  return [...buildings.bytes.slice(0, s.BUILD_STOCK), fleet.u8(s.FLEET_OWNED), creditHundreds(stats.credits)].join();
}

function blank() {
  const buildings = new Buildings();
  buildings.reset();
  const fleet = new Fleet();
  fleet.reset();
  const stats = new Stats();
  stats.reset();
  return { buildings, fleet, stats };
}

test('every reachable state comes back as itself', () => {
  for (let seed = 0; seed < 300; seed++) {
    const was = somewhere(seed);
    const text = new Password();
    encodePassword(text, was.buildings, was.fleet, was.stats.credits);
    const now = blank();
    assert.ok(decodePassword(text, now.buildings, now.fleet, now.stats), `state ${seed}`);
    assert.equal(snapshot(now), snapshot(was), `state ${seed}`);
    assert.equal(now.buildings.u8(s.BUILD_SALE), was.buildings.u8(s.BUILD_SALE));
  }
});

test('the letters are 16 of the 32, and different states give different codes', () => {
  const seen = new Set();
  for (let seed = 0; seed < 300; seed++) {
    const was = somewhere(seed);
    const text = new Password();
    encodePassword(text, was.buildings, was.fleet, was.stats.credits);
    for (let i = 0; i < PASS_LETTERS; i++) assert.ok(text.u8(i) < 32);
    seen.add(snapshot(was) + '|' + [...text.bytes.slice(0, 16)].join());
  }
  assert.equal(new Set([...seen].map((each) => each.split('|')[1])).size, new Set([...seen].map((each) => each.split('|')[0])).size);
});

test('any single changed letter is refused', () => {
  for (let seed = 0; seed < 40; seed++) {
    const was = somewhere(seed * 7);
    const text = new Password();
    encodePassword(text, was.buildings, was.fleet, was.stats.credits);
    for (let position = 0; position < PASS_LETTERS; position++) {
      const letter = text.u8(position);
      for (let other = 0; other < 32; other++) {
        if (other === letter) continue;
        text.set8(position, other);
        const now = blank();
        assert.equal(decodePassword(text, now.buildings, now.fleet, now.stats), false, `${seed} ${position} ${other}`);
        assert.equal(snapshot(now), snapshot(blank()), 'a refused code changes nothing');
      }
      text.set8(position, letter);
    }
  }
});

test('a code for a zone that is not open, or a ship that is not on sale, is refused', () => {
  const { buildings, fleet, stats } = blank();
  buildings.set8(s.BUILD_ZONE, 3); // DELTA, closed
  const text = new Password();
  encodePassword(text, buildings, fleet, stats.credits);
  assert.equal(decodePassword(text, blank().buildings, blank().fleet, blank().stats), false);
  const second = blank();
  second.fleet.set8(s.FLEET_OWNED, 3); // the Hauler, with nothing built
  encodePassword(text, second.buildings, second.fleet, 0);
  assert.equal(decodePassword(text, blank().buildings, blank().fleet, blank().stats), false);
});

test('credits are kept in hundreds, rounded down, to 6,300', () => {
  assert.equal(creditHundreds(0x000099), 0);
  assert.equal(creditHundreds(0x000100), 1);
  assert.equal(creditHundreds(0x001299), 12);
  assert.equal(creditHundreds(0x006300), CREDITS_MOST);
  assert.equal(creditHundreds(0x006400), CREDITS_MOST);
  assert.equal(creditHundreds(0x999999), CREDITS_MOST);
  const was = blank();
  was.stats.credits = 0x004750;
  const text = new Password();
  encodePassword(text, was.buildings, was.fleet, was.stats.credits);
  const now = blank();
  decodePassword(text, now.buildings, now.fleet, now.stats);
  assert.equal(now.stats.credits, 0x004700);
});

function atTitle() {
  const game = new Game(new Random());
  assert.equal(game.state.current, STATE_TITLE);
  return game;
}

function type(game, letters) { // through the entry's keys, from the first position
  for (let i = 0; i < letters.length; i++) {
    const want = PASSWORD_LETTERS.indexOf(letters.charCodeAt(i));
    let have = game.password.u8(s.PASS_TEXT + i);
    while (have !== want) {
      const up = ((want - have) & 31) <= 16;
      game.update(up ? UP : DOWN);
      game.update(NOTHING);
      have = game.password.u8(s.PASS_TEXT + i);
    }
    if (i < letters.length - 1) game.update(RIGHT);
  }
}

test('the title offers NEW GAME and PASSWORD, and NEW GAME still starts the game', () => {
  const game = atTitle();
  assert.equal(game.state.u8(s.STATE_CURSOR), TITLE_NEW);
  game.update(DOWN);
  assert.equal(game.state.u8(s.STATE_CURSOR), TITLE_PASSWORD);
  game.update(UP);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_MAP);
});

test('a password typed on the title starts the game where it was', () => {
  const was = somewhere(11);
  was.buildings.set8(s.BUILD_ZONE, 0);
  const text = new Password();
  encodePassword(text, was.buildings, was.fleet, was.stats.credits);
  const letters = [...Array(PASS_LETTERS).keys()].map((i) => String.fromCharCode(PASSWORD_LETTERS[text.u8(i)])).join('');
  const game = atTitle();
  game.update(DOWN);
  game.update(SPACE);
  assert.equal(game.state.u8(s.STATE_CURSOR), TITLE_ENTRY);
  type(game, letters);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_MAP);
  assert.equal(snapshot(game), snapshot(was));
  assert.equal(game.password.u8(s.PASS_BAD), 0);
});

test('a wrong code says so, starts nothing, and A, D and M move around', () => {
  const game = atTitle();
  game.update(DOWN);
  game.update(SPACE);
  game.update(RIGHT);
  game.update(RIGHT);
  game.update(LEFT);
  assert.equal(game.password.u8(s.PASS_POS), 1);
  game.update(UP);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_TITLE);
  assert.equal(game.password.u8(s.PASS_BAD), 1);
  game.update(MOTHERSHIP);
  assert.equal(game.state.u8(s.STATE_CURSOR), TITLE_PASSWORD);
  game.update(SPACE); // a new try starts clear
  assert.equal(game.password.u8(s.PASS_BAD), 0);
  assert.equal(game.password.u8(s.PASS_POS), 0);
});

test('CODE on the mothership menu shows the code, and Space goes back to the line', () => {
  const game = new Game(new Random());
  game.state.set8(s.STATE_CURRENT, STATE_MENU);
  game.state.set8(s.STATE_CURSOR, 6);
  game.update(SPACE);
  assert.equal(game.state.current, STATE_BUILD);
  assert.equal(game.buildings.u8(s.BUILD_PAGE), PAGE_CODE);
  const now = blank();
  assert.ok(decodePassword(game.password, now.buildings, now.fleet, now.stats), 'the code is a good one');
  game.update(DOWN);
  assert.equal(game.state.current, STATE_BUILD, 'only Space leaves');
  game.update(SPACE);
  assert.equal(game.state.current, STATE_MENU);
  assert.equal(game.state.u8(s.STATE_CURSOR), 6);
});

test('the code page shows the letters in groups of four', () => {
  const text = new Password();
  for (let i = 0; i < PASS_LETTERS; i++) text.set8(i, i);
  const screen = new Screen();
  drawCodePage(screen, text);
  const lit = (column, row, char) => {
    for (let line = 0; line < 8; line++) {
      const want = FONT[(char.charCodeAt(0) - FONT_FIRST) * 8 + line];
      if (screen.drawing.bitmap[(row * 8 + line) * 32 + column] !== want) return false;
    }
    return true;
  };
  for (let position = 0; position < PASS_LETTERS; position++) {
    assert.ok(lit(7 + position + (position >> 2), 8, String.fromCharCode(PASSWORD_LETTERS[position])), `letter ${position}`);
  }
  assert.ok(lit(11, 8, ' ') && lit(16, 8, ' '), 'the gaps between groups are empty');
});
