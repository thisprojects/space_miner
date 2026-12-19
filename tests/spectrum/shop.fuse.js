// Runs in Fuse: npm run test:spectrum
//
// The ships page: buying, flying and the prices against JavaScript, the page as a picture, the rocket
// readout of every ship at every munitions level, and the factory's NEXT line.
import { test } from 'node:test';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { recordsOf } from './game-records.js';
import { onScreen, compareScreens } from './screens.js';
import { Game } from '../../js/game/game.js';
import { Random } from '../../js/game/random.js';
import { Buildings } from '../../js/game/buildings.js';
import { Fleet } from '../../js/game/shiptype.js';
import { Stats } from '../../js/game/stats.js';
import { State, STATE_BUILD } from '../../js/game/state.js';
import {
  Input, INPUT_PRESSED, ACTION_UP, ACTION_DOWN, ACTION_FIRE,
} from '../../js/game/input.js';
import { updateShop, shipPrice } from '../../js/game/shop.js';
import * as s from '../../js/game/structs.js';
import { ZONES, BUILDINGS, SHIP_TYPES, BUILD_SHIPYARD, BUILD_FACTORY } from '../../js/game/constants.js';
import { drawBuildScreen, drawBuildValues } from '../../js/platform/build.js';

const skip = fuseMissing;
const modules = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/input.asm', 'game/bcd.asm',
  'game/buildings.asm', 'game/shop.asm', 'game/shiptype.asm', 'game/ship-tables.asm',
  '../tests/spectrum/game-records.asm',
];

let seed = 6161;
const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };

// `levels` of a building built in all zones together, filled from the first zone on.
function build(game, building, levels) {
  for (let zone = 0; zone < ZONES; zone++) {
    game.buildings.set8(s.BUILD_LEVELS + zone * BUILDINGS + building, Math.min(3, Math.max(0, levels - zone * 3)));
  }
}

// The ships page in a game: the ships on sale and owned, the one flown, the credits and the shipyard.
function shopGame({ cursor, sale, owned = [], flying = 0, credits = 0, shipyard = 0, factory = 0 }) {
  const generator = new Random();
  const game = new Game(generator);
  game.state.set8(s.STATE_CURRENT, STATE_BUILD);
  game.state.set8(s.STATE_CURSOR, cursor);
  game.buildings.set8(s.BUILD_PAGE, 1);
  game.buildings.set8(s.BUILD_SALE, sale);
  build(game, BUILD_SHIPYARD, shipyard);
  build(game, BUILD_FACTORY, factory);
  game.fleet.reset();
  for (const ship of owned) game.fleet.own(ship);
  game.fleet.fly(flying);
  game.stats.credits = credits;
  return { game, generator };
}

function update(name, options, pressed) {
  const { game, generator } = shopGame(options);
  const input = new Input();
  input.set8(INPUT_PRESSED, pressed);
  return {
    name,
    records: { ...recordsOf(game, generator, input), out: new Uint8Array(1) },
    code: (a) => `
        ld hl, ${a.state}
        ld de, ${a.input}
        ld iy, ${a.buildings}
        call shop_update
        ld a, 0
        rla
        ld (${a.out}), a`,
    js: (r) => {
      r.out[0] = updateShop(new Buildings(r.buildings, 0), new State(r.state, 0), new Input(r.input, 0),
        new Stats(r.stats, 0), new Fleet(r.fleet, 0)) ? 1 : 0;
    },
  };
}

test('the ships page moves, buys, flies and goes back as in JavaScript', { skip }, async () => {
  const cases = [];
  const keys = [0, ACTION_UP, ACTION_DOWN, ACTION_FIRE, ACTION_UP | ACTION_FIRE, ACTION_DOWN | ACTION_FIRE];
  const situations = [
    ['exactly the Hauler\'s price', { sale: 0b1110, credits: 0x500 }],
    ['a credit short', { sale: 0b1110, credits: 0x499 }],
    ['a Tank owned, the Fighter on sale', { sale: 0b1000, owned: [2], flying: 2, credits: 0x99999 }],
    ['nothing on sale', { sale: 0, credits: 0x99999 }],
    ['the cheapest shipyard', { sale: 0b1110, credits: 0x350, shipyard: 18 }],
    ['a ship owned, another flown', { sale: 0b1110, owned: [1, 3], flying: 3, credits: 0x100 }],
  ];
  for (const [name, options] of situations) {
    for (let cursor = 0; cursor <= SHIP_TYPES; cursor++) {
      for (const pressed of keys) cases.push(update(`${name}, line ${cursor}, keys ${pressed}`, { ...options, cursor }, pressed));
    }
  }
  for (let c = 0; c < 40; c++) {
    cases.push(update(`random ${c}`, {
      cursor: random(SHIP_TYPES + 1), sale: random(16) & 0b1110, owned: [1, 2, 3].filter(() => random(2)),
      flying: 0, credits: random(0x2000) | (random(2) ? 0x1000 : 0), shipyard: random(19),
    }, ACTION_FIRE));
  }
  await compareRecords(cases, { includes: modules });
});

test('every ship\'s price at every level of the shipyard', { skip }, async () => {
  const cases = [];
  for (let levels = 0; levels <= 18; levels++) {
    for (let ship = 1; ship < SHIP_TYPES; ship++) {
      const { game, generator } = shopGame({ cursor: 0, sale: 0b1110, shipyard: levels });
      cases.push({
        name: `ship ${ship}, ${levels} levels`,
        records: { ...recordsOf(game, generator, new Input()), out: new Uint8Array(3) },
        code: (a) => `
        ld iy, ${a.buildings}
        ld a, ${ship}
        call shop_price
        ld de, ${a.out}
        ldi
        ldi
        ldi`,
        js: (r) => {
          const price = shipPrice(new Buildings(r.buildings, 0), ship);
          r.out.set([price & 255, (price >> 8) & 255, price >> 16]);
        },
      });
    }
  }
  await compareRecords(cases, { includes: modules });
});

const ships = (name, options) => ({
  name,
  ...onScreen(STATE_BUILD, new Buildings(), options.cursor, (game) => {
    const made = shopGame(options).game;
    game.buildings.bytes.set(made.buildings.bytes);
    game.fleet.bytes.set(made.fleet.bytes);
    game.stats.bytes.set(made.stats.bytes);
  }),
  code: '        call build_enter\n        call build_values',
  whole: true, // it covers the status panel
  draw: (screen, game) => {
    screen.clearPanel();
    drawBuildScreen(screen, game.buildings);
    drawBuildValues(screen, game.buildings, options.cursor, game.fleet, game.stats);
  },
});

test('the ships page looks as in JavaScript', { skip }, async () => {
  await compareScreens([
    ships('a new game', { cursor: 0, sale: 0b0010, credits: 0x612 }),
    ships('the Tank flown, the others for sale or owned', { cursor: 2, sale: 0b1010, owned: [1, 2], flying: 2, credits: 0x123456 }),
    ships('on BACK, with some munitions built', { cursor: 4, sale: 0b1110, owned: [3], flying: 3, credits: 0x99, factory: 7, shipyard: 9 }),
    ships('on a ship that is not for sale yet', { cursor: 3, sale: 0b0110, credits: 0x2500 }),
  ]);
});

// The eight character rows of the third of the screen that holds rows 16 and 17: the NEXT line and
// the readout.
const THIRD = 2;

test('the rocket readout of every ship at every munitions level', { skip }, async () => {
  const tries = [];
  for (let ship = 0; ship < SHIP_TYPES; ship++) {
    for (let levels = 0; levels <= 18; levels++) {
      tries.push({
        ...ships(`ship ${ship}, ${levels} levels`, { cursor: ship, sale: 0b1110, owned: [ship], flying: ship, factory: levels }),
        whole: true,
        third: THIRD,
      });
    }
  }
  await compareScreens(tries);
});

test('the munitions factory\'s NEXT line at every level', { skip }, async () => {
  const tries = [];
  for (let levels = 0; levels <= 18; levels++) {
    const zone = Math.min(ZONES - 1, Math.floor(levels / 3));
    const built = new Buildings();
    for (let z = 0; z < ZONES; z++) {
      built.set8(s.BUILD_LEVELS + z * BUILDINGS + BUILD_FACTORY, Math.min(3, Math.max(0, levels - z * 3)));
    }
    built.set8(s.BUILD_ZONE, zone);
    tries.push({
      name: `${levels} levels`,
      ...onScreen(STATE_BUILD, built, BUILD_FACTORY),
      code: '        call build_enter\n        call build_values',
      whole: true,
      third: THIRD,
      draw: (screen, game) => {
        screen.clearPanel();
        drawBuildScreen(screen, game.buildings);
        drawBuildValues(screen, game.buildings, BUILD_FACTORY);
      },
    });
  }
  await compareScreens(tries);
});
