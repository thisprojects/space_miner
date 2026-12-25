// Runs in Fuse: npm run test:spectrum
//
// Passwords: the codec and the entry against JavaScript, and the title, the entry and the code page as pictures.
import { test } from 'node:test';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { recordsOf } from './game-records.js';
import { onScreen, compareScreens } from './screens.js';
import { Game, TITLE_ENTRY, TITLE_PASSWORD } from '../../js/game/game.js';
import { Random } from '../../js/game/random.js';
import { Buildings } from '../../js/game/buildings.js';
import { Fleet } from '../../js/game/shiptype.js';
import { Stats } from '../../js/game/stats.js';
import { Password, encodePassword, decodePassword, updateEntry } from '../../js/game/password.js';
import {
  Input, INPUT_PRESSED, ACTION_UP, ACTION_DOWN, ACTION_LEFT, ACTION_RIGHT, ACTION_FIRE, ACTION_MOTHERSHIP,
} from '../../js/game/input.js';
import { STATE_TITLE, STATE_BUILD, STATE_OVER } from '../../js/game/state.js';
import { PAGE_CODE } from '../../js/game/constants.js';
import * as s from '../../js/game/structs.js';
import { drawTitle, drawGameOver, drawGameOverCursor } from '../../js/platform/render.js';
import { drawCodePage, drawTitleWords, drawTitleChoices, drawEntryWords, drawEntryValues } from '../../js/platform/password.js';

const skip = fuseMissing;
const modules = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/input.asm', 'game/bcd.asm',
  'game/buildings.asm', 'game/password.asm', '../tests/spectrum/game-records.asm',
];

let seed = 4321;
const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };

// A game with anything in the places a password reads: encoding does not care if it could happen.
function anyGame() {
  const game = new Game(new Random());
  for (let i = 0; i < 18; i++) game.buildings.set8(s.BUILD_LEVELS + i, random(4));
  game.buildings.set8(s.BUILD_ZONE, random(6));
  game.fleet.set8(s.FLEET_OWNED, 1 | (random(8) << 1));
  const digits = () => (random(10) << 4) | random(10);
  game.stats.credits = random(3) === 0 ? 0x999999 : (digits() << 16) | (digits() << 8) | digits();
  return game;
}

const withOut = (records) => ({ ...records, out: new Uint8Array(1) });

test('encoding a game gives the letters JavaScript gives', { skip }, async () => {
  const cases = [];
  for (let i = 0; i < 40; i++) {
    const generator = new Random();
    const game = anyGame();
    cases.push({
      name: `game ${i}`,
      records: recordsOf(game, generator, new Input()),
      code: () => '        call password_encode',
      js: (r) => {
        encodePassword(new Password(r.password, 0), new Buildings(r.buildings, 0), new Fleet(r.fleet, 0),
          new Stats(r.stats, 0).credits);
      },
    });
  }
  await compareRecords(cases, { includes: modules });
});

test('decoding is as JavaScript: good codes, changed letters and rubbish', { skip }, async () => {
  const cases = [];
  const decodeCase = (name, text) => {
    const game = new Game(new Random());
    game.buildings.set8(s.BUILD_OPEN, 1);
    game.password.bytes.set(text);
    return {
      name,
      records: withOut(recordsOf(game, new Random(), new Input())),
      code: (a) => `
        call password_decode
        ld a, 0
        rla
        ld (${a.out}), a`,
      js: (r) => {
        r.out[0] = decodePassword(new Password(r.password, 0), new Buildings(r.buildings, 0), new Fleet(r.fleet, 0),
          new Stats(r.stats, 0)) ? 1 : 0;
      },
    };
  };
  for (let i = 0; i < 30; i++) {
    const game = anyGame();
    // a state that decodes: whole zones built in the order they open, in the zone that is open
    const text = new Password();
    for (let b = 0; b < 18; b++) game.buildings.set8(s.BUILD_LEVELS + b, b < 3 * (i % 4) ? 3 : random(4) % 3);
    game.buildings.set8(s.BUILD_ZONE, i % 4 ? 0 : 0);
    game.fleet.set8(s.FLEET_OWNED, 1);
    encodePassword(text, game.buildings, game.fleet, game.stats.credits);
    cases.push(decodeCase(`good ${i}`, text.bytes));
    const changed = Uint8Array.from(text.bytes);
    changed[random(16)] ^= 1 << random(5);
    cases.push(decodeCase(`one letter changed ${i}`, changed));
    cases.push(decodeCase(`rubbish ${i}`, Uint8Array.from({ length: 16 }, () => random(32))));
  }
  await compareRecords(cases, { includes: modules });
});

test('the entry changes letters and moves, as JavaScript', { skip }, async () => {
  const cases = [];
  const moves = [0, ACTION_UP, ACTION_DOWN, ACTION_LEFT, ACTION_RIGHT, ACTION_FIRE, ACTION_MOTHERSHIP,
    ACTION_UP | ACTION_DOWN, ACTION_LEFT | ACTION_RIGHT, ACTION_UP | ACTION_RIGHT];
  for (const position of [0, 1, 7, 15]) {
    for (const letter of [0, 5, 31]) {
      for (const pressed of moves) {
        const game = new Game(new Random());
        game.password.set8(s.PASS_POS, position);
        game.password.set8(s.PASS_TEXT + position, letter);
        const input = new Input();
        input.set8(INPUT_PRESSED, pressed);
        cases.push({
          name: `at ${position}, ${letter}, ${pressed}`,
          records: withOut(recordsOf(game, new Random(), input)),
          code: (a) => `
        call password_entry
        ld (${a.out}), a`,
          js: (r) => { r.out[0] = updateEntry(new Password(r.password, 0), new Input(r.input, 0)); },
        });
      }
    }
  }
  await compareRecords(cases, { includes: modules });
});

function titleScreen(name, cursor, change) {
  return {
    name,
    ...onScreen(STATE_TITLE, new Buildings(), cursor, change),
    code: `        call ${cursor === TITLE_ENTRY ? 'password_entry_words' : 'render_title'}
        call password_title_values`,
    whole: false,
    draw: (screen, game) => {
      if (cursor === TITLE_ENTRY) drawEntryWords(screen);
      else { drawTitle(screen); drawTitleWords(screen); }
      if (cursor === TITLE_ENTRY) drawEntryValues(screen, game.password);
      else drawTitleChoices(screen, cursor);
    },
  };
}

test('the title, the entry and the code page look as in JavaScript', { skip }, async () => {
  const tries = [titleScreen('new game', 0), titleScreen('password', TITLE_PASSWORD)];
  tries.push(titleScreen('typing', TITLE_ENTRY, (game) => {
    for (let i = 0; i < 16; i++) game.password.set8(s.PASS_TEXT + i, (i * 7) & 31);
    game.password.set8(s.PASS_POS, 5);
  }));
  tries.push(titleScreen('typing, refused', TITLE_ENTRY, (game) => {
    game.password.set8(s.PASS_POS, 14);
    game.password.set8(s.PASS_BAD, 1);
  }));
  const code = (name, change) => {
    const buildings = new Buildings();
    buildings.set8(s.BUILD_PAGE, PAGE_CODE);
    return {
      name,
      ...onScreen(STATE_BUILD, buildings, 0, change),
      code: '        call build_enter',
      whole: true,
      draw: (screen, game) => { screen.clearPanel(); drawCodePage(screen, game.password); },
    };
  };
  tries.push(code('the code page', (game) => {
    for (let i = 0; i < 16; i++) game.password.set8(s.PASS_TEXT + i, (i * 5 + 3) & 31);
  }));
  await compareScreens(tries);
});

test('the game over screen looks as in JavaScript, with a password held or not', { skip }, async () => {
  const over = (name, held, cursor) => ({
    name,
    ...onScreen(STATE_OVER, new Buildings(), cursor, (game) => { if (held) game.held.set8(s.HELD_FLAG, 1); }),
    code: '        ld a, (held + HELD_FLAG)\n        call render_game_over\n        call render_over_cursor',
    whole: false,
    draw: (screen) => { drawGameOver(screen, held); if (held) drawGameOverCursor(screen, cursor); },
  });
  await compareScreens([over('over, nothing held', false, 0), over('over, CONTINUE', true, 0), over('over, TITLE', true, 1)]);
});
