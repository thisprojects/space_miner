// Recorded games for the replay and budget tests: keys, and the scenario each starts from.
import { NAMES, recordsOf } from './game-records.js';
import { Game } from '../../js/game/game.js';
import { Random } from '../../js/game/random.js';
import {
  Input, INPUT_HELD, INPUT_PRESSED, ACTION_UP, ACTION_DOWN, ACTION_LEFT, ACTION_RIGHT, ACTION_FIRE,
  ACTION_LASER, ACTION_MOTHERSHIP,
} from '../../js/game/input.js';
import {
  STATE_TITLE, STATE_PLAYING, STATE_RETURNING, STATE_MENU, STATE_OVER, STATE_TALLY,
  STATE_BUILD, STATE_MAP,
} from '../../js/game/state.js';
import { spawnAsteroid } from '../../js/game/asteroid.js';
import { arriveTurrets } from '../../js/game/turret.js';
import { launchEnemyRocket } from '../../js/game/enemyrocket.js';
import * as s from '../../js/game/structs.js';

export const NEW_GAME_SEED = 0x1d5b; // what the title is given when Space starts a game
export const MOST = 1500; // updates in one run: 2 bytes each must fit one screen of results

// ---- The keys --------------------------------------------------------------------------

// A reproducible player: holds a direction for a while, turns the laser on to place a mark,
// moves it, turns it off, fires, and so on. Each entry is the keys held in one update.
export function player(seed, updates) {
  let state = seed;
  const roll = (n) => { state = (state * 1103515245 + 12345) & 0x7fffffff; return (state >> 8) % n; };
  const keys = [];
  const hold = (bits, length) => { for (let i = 0; i < length && keys.length < updates; i++) keys.push(bits); };
  while (keys.length < updates) {
    const what = roll(10);
    if (what < 4) {
      hold([ACTION_UP, ACTION_LEFT, ACTION_RIGHT, ACTION_UP | ACTION_LEFT, ACTION_UP | ACTION_RIGHT][roll(5)], 3 + roll(14));
    } else if (what < 7) {
      // Aim: laser on, move the mark, laser off, fire.
      hold(ACTION_LASER, 1);
      hold([ACTION_LEFT, ACTION_RIGHT, ACTION_UP, ACTION_DOWN, ACTION_LEFT | ACTION_UP][roll(5)], 2 + roll(12));
      hold(0, 1);
      hold(ACTION_LASER, 1);
      hold(0, 1);
      hold(ACTION_FIRE, 1);
      hold(0, 1 + roll(3));
      if (roll(2)) { hold(ACTION_FIRE, 1); hold(0, 2); }
    } else if (what < 9) {
      hold(0, 4 + roll(20));
    } else {
      hold(ACTION_FIRE, 1);
      hold(0, 1);
    }
  }
  return keys;
}

// The keys as the Z80 reads them, so that a long recording leaves room in the test program: pairs
// of a key and how many updates it is held (1-255), then `r_next` (A = the keys of the next
// update) and `r_rewind`. The labels are `KEY_LABELS`, for the case's LOCAL line.
export const KEY_LABELS = 'r_script, r_pos, r_run, r_key, r_next, r_held, r_rewind';
export function keyScript(keys) {
  const pairs = [];
  for (let i = 0; i < keys.length;) {
    let j = i;
    while (j < keys.length && keys[j] === keys[i] && j - i < 255) j++;
    pairs.push(keys[i], j - i);
    i = j;
  }
  return `
r_script: DEFB ${pairs.join(', ')}
r_pos:    DEFW 0
r_run:    DEFB 0
r_key:    DEFB 0
r_rewind:
        ld hl, r_script
        ld (r_pos), hl
        xor a
        ld (r_run), a
        ret
r_next:
        ld a, (r_run)
        or a
        jr nz, r_held
        ld hl, (r_pos)
        ld a, (hl)
        ld (r_key), a
        inc hl
        ld a, (hl)
        inc hl
        ld (r_pos), hl
r_held:
        dec a
        ld (r_run), a
        ld a, (r_key)
        ret`;
}

// ---- Both games ------------------------------------------------------------------------

export function checksum(records) {
  let first = 0;
  let second = 0;
  for (const name of NAMES) {
    for (const byte of records[name]) {
      first = (first + byte) & 0xffff;
      second = (second + first) & 0xffff;
    }
  }
  return second;
}

// A game as a scenario sets it up, and the generator it was given.
export function begin(setUp) {
  const generator = new Random();
  const game = new Game(generator);
  setUp?.(game, generator);
  return { game, generator, input: new Input() };
}

// Plays the keys through JavaScript. Returns the checksum after each update, the records at
// the end, and what happened on the way (to show that a scenario goes where it should).
export function playJs(scenario, keys) {
  const { game, generator, input } = begin(scenario.setUp);
  const start = recordsOf(game, generator, input);
  const sums = [];
  const context = []; // what was going on in each update, for saying why one was slow
  const seen = { ploughed: 0, toughUpdates: 0, plinks: 0, alerts: 0, states: new Set(), levels: new Set(), rockets: 0, rings: 0, ore: 0, crashes: 0, bought: 0, carried: 0, paid: 0, waves: 0, built: 0 };
  let asteroids = game.asteroids.activeCount();
  let previous = 0;
  let hull = game.ship.hull;
  let credits = game.stats.credits;
  for (const held of keys) {
    input.set8(INPUT_HELD, held);
    input.set8(INPUT_PRESSED, held & ~previous & 0xff);
    previous = held;
    if (game.state.current === STATE_TITLE && input.wasPressed(ACTION_FIRE)) generator.seed(NEW_GAME_SEED);
    if (game.state.current === STATE_OVER && game.held.u8(s.HELD_FLAG) && (input.wasPressed(ACTION_DOWN) ? 1 : input.wasPressed(ACTION_UP) ? 0 : game.state.u8(s.STATE_CURSOR)) === 0 && input.wasPressed(ACTION_FIRE)) generator.seed(NEW_GAME_SEED);
    game.update(input);
    sums.push(checksum(recordsOf(game, generator, input)));
    const now = game.asteroids.activeCount();
    if (asteroids === 0 && now > 0) seen.waves++; // a wave came in
    asteroids = now;
    context.push([now, game.rockets.activeCount(), game.explosions.activeCount(), game.ore.activeCount(),
      game.laser.on ? 1 : 0, game.ship.u8(s.SHIP_SAFE) > 0 ? 1 : 0, game.debris.active ? 1 : 0, game.state.current,
      game.buildings.total(0) + game.buildings.total(1) + game.buildings.total(2),
      game.state.current === STATE_MAP ? game.buildings.u8(s.BUILD_CURSOR) + (game.buildings.u8(s.BUILD_PAGE) << 4) : 0]); // the map's cursor, and its page: a zone's screen is drawn whole too
    seen.states.add(game.state.current);
    seen.built = Math.max(seen.built, game.buildings.total(0) + game.buildings.total(1));
    seen.levels.add(game.stats.u8(s.STATS_LEVEL));
    if (game.fleet.ploughed) seen.ploughed++;
    if (game.tough.state !== 0) seen.toughUpdates++;
    if (game.tough.u8(s.TOUGH_PLINK)) seen.plinks++;
    if (game.tough.u8(s.TOUGH_ALERT)) seen.alerts++;
    if (game.rockets.activeCount()) seen.rockets++;
    if (game.explosions.activeCount()) seen.rings++;
    if (game.ore.activeCount()) seen.ore++;
    if (game.ship.hull < hull) seen.crashes++;
    for (let t = 0; t < 4; t++) seen.carried = Math.max(seen.carried, game.cargo.digits(t));
    seen.paid = Math.max(seen.paid, game.paid);
    if (game.stats.credits < credits) seen.bought++;
    hull = game.ship.hull;
    credits = game.stats.credits;
  }
  return { start, sums, context, end: recordsOf(game, generator, input), seen };
}

// ---- Recorded games --------------------------------------------------------------------

const press = (bits) => [bits, 0]; // one update with the keys down, one with them up
const idle = (n) => Array(n).fill(0);
const SPACE = press(ACTION_FIRE);

// Past the ore countdown: one Space to finish it and one to leave. The flying before it has
// run on a little past docking, so it may be under way.
const PAST_TALLY = [...idle(20), ...press(ACTION_FIRE), ...idle(3), ...press(ACTION_FIRE), ...idle(2)];

// Menu keys at the mothership: the arrow starts on launch.
const MENU = [
  ...press(ACTION_UP), ...press(ACTION_FIRE), // repair
  ...press(ACTION_FIRE), // and again
  ...press(ACTION_UP), ...press(ACTION_FIRE), // fuel
  ...press(ACTION_DOWN), ...press(ACTION_DOWN), ...press(ACTION_FIRE), // launch
];

// From launch, down to BUILD: the shipyard, then the refinery, BACK; then TRAVEL to zone 5 and up
// to launch again, so that what follows buys there at the lower prices.
const BUILD = [
  ...press(ACTION_DOWN), ...press(ACTION_FIRE),
  ...press(ACTION_FIRE), ...press(ACTION_DOWN), ...press(ACTION_FIRE),
  ...press(ACTION_DOWN), ...press(ACTION_DOWN), ...press(ACTION_FIRE),
  ...press(ACTION_DOWN), ...press(ACTION_FIRE), // the map
  ...press(ACTION_RIGHT), ...press(ACTION_DOWN), ...press(ACTION_FIRE), ...press(ACTION_FIRE), // and the zone's screen
  ...press(ACTION_UP), ...press(ACTION_UP),
];

// 1. A whole game from the title: some flying and shooting, home with whatever was collected,
//    and on until the ship is wrecked, then the title and another game.
export const fresh = {
  name: 'a game from the title',
  states: [STATE_TITLE, STATE_PLAYING, STATE_RETURNING, STATE_MENU, STATE_MAP],
  paid: 0,
  keys: [
    ...idle(3), ...SPACE, ...SPACE, ...SPACE, ...player(1, 500), ...press(ACTION_MOTHERSHIP), ...player(2, 130),
    ...MENU, ...player(3, 300),
  ],
};

// Starts a game, as the title does, and returns the game in its first level.
function startGame(game, generator) {
  generator.seed(NEW_GAME_SEED);
  const input = new Input();
  input.set8(INPUT_PRESSED, ACTION_FIRE);
  game.update(input); // to the map
  game.update(input); // the first zone's screen
  game.update(input); // and into the zone
}

// 2. Ore all round the ship, so that it picks some up; home with it, paid for it, and the
//    credits spent in the menu.
export const picks = {
  name: 'ore picked up, delivered and spent',
  states: [STATE_PLAYING, STATE_RETURNING, STATE_MENU, STATE_TALLY],
  paid: 0x40,
  waves: 1,
  setUp(game, generator) {
    startGame(game, generator);
    for (let t = 0; t < 4; t++) {
      const piece = game.ore.records[t];
      piece.set8(s.ORE_FLAGS, 1);
      piece.set8(s.ORE_X + 1, game.ship.x + 2 + t);
      piece.set8(s.ORE_Y + 1, game.ship.y + 3 - t);
      piece.set8(s.ORE_TYPE, t);
      piece.set8(s.ORE_TIMER, 200);
    }
    game.asteroids.clear(); // an empty sky, so that the next wave comes in after its delay
    game.stats.credits = 0x000050;
    game.ship.set8(s.SHIP_HULL, 50);
    game.ship.set16(s.SHIP_FUEL, 400);
  },
  keys: [
    ...player(8, 30), ...press(ACTION_MOTHERSHIP), ...player(108, 130), ...PAST_TALLY, ...MENU, ...player(208, 600),
  ],
};

// 2b. The same game in the Hauler: its own turning, thrust, burn and ore reach, and its outline.
export const hauler = {
  ...picks,
  name: 'the same game in the Hauler',
  ore: 1, // its wide pickup takes the pieces as they come
  states: [STATE_TITLE, STATE_PLAYING, STATE_RETURNING, STATE_MENU, STATE_OVER, STATE_TALLY, STATE_MAP], // and it ends in a wreck
  setUp(game, generator) {
    picks.setUp(game, generator);
    game.fleet.own(1);
    game.fleet.fly(1);
  },
};

// 2c. The Tank among rocks, with no rocket fired (the Z80 has the Scout's rocket only): it ploughs
//     quarters for nothing, ore falls from every other one, and a hit from the side hurts it.
export const plough = {
  name: 'the Tank ploughs through asteroids',
  states: [STATE_PLAYING],
  paid: 0,
  rockets: 0,
  ore: 1,
  ploughs: 3,
  setUp(game, generator) {
    startGame(game, generator);
    game.fleet.own(2);
    game.fleet.fly(2);
    game.asteroids.clear();
    for (const [x, y] of [[128, 52], [100, 88], [160, 40]]) spawnAsteroid(game.asteroids, generator, x, y);
    game.ship.set16(s.SHIP_FUEL, 1200);
  },
  keys: [
    ...Array(60).fill(ACTION_UP), ...Array(8).fill(ACTION_UP | ACTION_LEFT), ...Array(80).fill(ACTION_UP),
    ...Array(12).fill(ACTION_UP | ACTION_RIGHT), ...Array(100).fill(ACTION_UP), ...Array(10).fill(ACTION_LEFT),
    ...Array(100).fill(ACTION_UP), ...Array(30).fill(0),
  ],
};

// 2d. GAMMA, a second from the time running out: the next wave is tough, and the Scout's rockets
//     cannot break it (they plink), while the sky stays full.
export const toughWave = {
  name: 'a tough wave that rockets cannot break',
  occasional: 6, // updates over the budget with the laser, 2 rockets, debris and a flashing ship: the remodelled ships' extra lines (5), and the enemy rockets' check, about 175 T-states an update, which tipped a sixth (of 600) over
  states: [STATE_PLAYING],
  paid: 0,
  tough: 1,
  plinks: 1,
  ore: 0, // nothing breaks, so nothing falls
  setUp(game, generator) {
    startGame(game, generator);
    game.buildings.set8(s.BUILD_ZONE, 2);
    game.tough.set8(s.TOUGH_SECONDS, 59);
    game.tough.set8(s.TOUGH_TICKS, 20);
    game.asteroids.clear();
    game.ship.set8(s.SHIP_HULL, 80);
  },
  keys: player(31, 600),
};

// 2e. The Tank among tough asteroids, which only its plough breaks; when they are all gone the
//     normal waves come back and the time starts over (the longer gap).
export const toughPlough = {
  name: 'the Tank ploughs tough asteroids',
  states: [STATE_PLAYING],
  paid: 0,
  rockets: 0,
  ore: 1,
  ploughs: 2,
  tough: 1,
  fits: false, // 3 whole tough asteroids and the ore they drop: as busy as the busiest sky (14 of 800 updates over)
  setUp(game, generator) {
    startGame(game, generator);
    game.buildings.set8(s.BUILD_ZONE, 2);
    game.fleet.own(2);
    game.fleet.fly(2);
    game.tough.set8(s.TOUGH_ARMED, 2); // the tough wave is out
    game.asteroids.clear();
    for (const [x, y] of [[128, 52], [100, 88], [160, 40]]) {
      spawnAsteroid(game.asteroids, generator, x, y).makeTough();
    }
    game.ship.set16(s.SHIP_FUEL, 1200);
  },
  keys: plough.keys.concat(plough.keys),
};

// 2f. Rockets of other ships and the munitions factory: the Fighter's, with every level built, flies
//     at the top speed and range and goes off in the biggest blast; the Scout's, with some levels,
//     is bigger and further than it was. Rockets in flight, rings and blasts are all compared.
const withFactory = (levels) => (game) => {
  for (let zone = 0; zone < 6; zone++) {
    game.buildings.set8(s.BUILD_LEVELS + zone * 3 + 2, Math.min(3, Math.max(0, levels - zone * 3)));
  }
  game.armRockets();
};
export const munitions = {
  name: 'the Fighter with every munitions level',
  states: [STATE_PLAYING],
  paid: 0,
  rockets: 12,
  setUp(game, generator) {
    startGame(game, generator);
    game.fleet.own(3);
    game.fleet.fly(3);
    withFactory(18)(game);
    game.ship.set16(s.SHIP_FUEL, 1200);
    game.ship.set8(s.SHIP_HULL, 80);
  },
  keys: player(41, 600),
};
export const munitionsScout = {
  name: 'the Scout with some munitions levels',
  states: [STATE_PLAYING],
  paid: 0,
  rockets: 12,
  setUp(game, generator) {
    startGame(game, generator);
    withFactory(7)(game);
    game.ship.set16(s.SHIP_FUEL, 1200);
    game.ship.set8(s.SHIP_HULL, 80);
  },
  keys: player(43, 600),
};

// 2g. The same game in another zone, entered at the start of the level (as the map does): its
//     asteroids' speed, wave size and wait (the sky is empty, so the next wave comes after the zone's
//     wait), how far its ore flings and how long it lasts, and what
//     the ore pays at delivery and in the countdown. BETA, GAMMA (twice the pay) and DELTA (three times).
const inZone = (zone, name) => ({
  ...picks,
  name,
  setUp(game, generator) {
    picks.setUp(game, generator);
    game.buildings.set8(s.BUILD_ZONE, zone);
    game.zone.enter(zone, game.stats);
    game.ship.set16(s.SHIP_FUEL, 400);
  },
});
export const beta = inZone(1, 'the same game in BETA');
export const gamma = { ...inZone(2, 'the same game in GAMMA, which pays double'), occasional: 2 }; // as toughWave
export const delta = inZone(3, 'the same game in DELTA, which pays triple'); // it was wrecked before the remodel; now it takes 2 hits and flies on

// 2h. The ships page: from the mothership, open it, buy the Hauler, fail to buy the Tank (too dear)
//     and the Fighter (not for sale yet), fly the Scout and the Hauler again, go back and launch in
//     the Hauler.
export const shopping = {
  name: 'buying and flying ships at the mothership',
  states: [STATE_PLAYING, STATE_MENU, STATE_BUILD],
  paid: 0,
  rockets: 0,
  ore: 0,
  setUp(game, generator) {
    startGame(game, generator);
    game.state.set8(s.STATE_CURRENT, STATE_MENU);
    game.state.set8(s.STATE_CURSOR, 2); // launch
    game.buildings.set8(s.BUILD_SALE, 0b0110); // the Hauler and the Tank
    game.stats.credits = 0x000700;
    game.ship.set16(s.SHIP_FUEL, 400);
  },
  keys: [
    ...press(ACTION_DOWN), ...press(ACTION_DOWN), ...press(ACTION_DOWN), ...press(ACTION_FIRE), // SHIPS
    ...press(ACTION_DOWN), ...press(ACTION_FIRE), // buy the Hauler
    ...press(ACTION_DOWN), ...press(ACTION_FIRE), // the Tank costs 1,200
    ...press(ACTION_DOWN), ...press(ACTION_FIRE), // the Fighter is not for sale
    ...press(ACTION_UP), ...press(ACTION_UP), ...press(ACTION_UP), ...press(ACTION_FIRE), // fly the Scout
    ...press(ACTION_DOWN), ...press(ACTION_FIRE), // and the Hauler
    ...press(ACTION_DOWN), ...press(ACTION_DOWN), ...press(ACTION_DOWN), ...press(ACTION_FIRE), // BACK
    ...press(ACTION_UP), ...press(ACTION_UP), ...press(ACTION_UP), ...press(ACTION_FIRE), // launch
    ...player(9, 200),
  ],
};

// 3. A rich start: ore enough to finish the level on the first trip home, a low tank and
//    hull, so that docking pays the bonus and the next level is harder, and the ship is wrecked.
export const rich = {
  name: 'a delivery that finishes the level, then a wreck',
  states: [STATE_TITLE, STATE_PLAYING, STATE_RETURNING, STATE_MENU, STATE_OVER, STATE_TALLY, STATE_BUILD,
    STATE_MAP],
  paid: 0x100,
  built: 2,
  setUp(game, generator) {
    startGame(game, generator);
    game.buildings.set8(s.BUILD_OPEN, 0x3f); // the keys travel to a zone that is open only later
    for (let t = 0; t < 4; t++) {
      game.stats.set16(s.STATS_REQUIRED + t * 2, 0x0002);
      game.cargo.set16(s.CARGO_COUNTS + t * 2, 0x0010 + t); // enough to build with
    }
    game.stats.credits = 0x000120;
    game.ship.set16(s.SHIP_FUEL, 100);
    game.ship.set8(s.SHIP_HULL, 30);
  },
  keys: [
    ...player(5, 60), ...press(ACTION_MOTHERSHIP), ...player(6, 130), ...PAST_TALLY, ...BUILD, ...MENU, ...player(4, 700), // a key seed that ends in a wreck, in the zone travelled to
    ...SPACE, ...idle(60), ...SPACE, ...idle(10), ...SPACE, ...idle(3), ...SPACE, ...idle(3), ...SPACE, ...player(8, 120), // the map, a zone, its screen, then a rocket
  ],
};

// 4. The busiest sky the rules allow: a whole wave of 3 asteroids, every piece of ore, rockets,
//    rings, the laser and a ship that gets hurt. For the timing test.
export const busiest = {
  name: 'the busiest sky',
  states: [STATE_PLAYING],
  paid: 0,
  fits: false,
  setUp(game, generator) {
    startGame(game, generator);
    game.asteroids.clear();
    for (const [x, y] of [[40, 30], [210, 40], [60, 130]]) spawnAsteroid(game.asteroids, generator, x, y);
    fillOre(game);
    game.ship.set8(s.SHIP_HULL, 80);
  },
  keys: player(21, 700),
};

// 4b. The same sky with the Fighter's rocket at the top speed (7, with every munitions level): a
//     rocket checks every pixel it moves, so this costs the most. Same keys as the Scout's sky.
export const busiestFast = {
  ...busiest,
  name: 'the busiest sky, with the Fighter at rocket speed 7',
  setUp(game, generator) {
    busiest.setUp(game, generator);
    game.fleet.own(3);
    game.fleet.fly(3);
    withFactory(18)(game);
  },
};

// 4c. The busiest sky of a late zone (intent/enemies/contested-zones.md): DELTA at level 5, with both of its armoured
//     turrets in place and two rockets of theirs in flight, the wave cut to 2 asteroids that the turrets allow, every
//     piece of ore, and the Fighter flying with the laser, rockets and rings. For the timing test.
export const busiestLate = {
  name: 'the busiest sky of a late zone, with two turrets and their rockets',
  states: [STATE_PLAYING],
  paid: 0,
  fits: false,
  setUp(game, generator) {
    startGame(game, generator);
    game.buildings.set8(s.BUILD_ZONE, 3);
    game.zone.enter(3, game.stats);
    game.stats.set8(s.STATS_LEVEL, 0x05);
    game.armTurrets(true);
    game.fleet.own(3);
    game.fleet.fly(3);
    game.armRockets();
    game.asteroids.clear();
    for (const [x, y] of [[40, 30], [210, 40]]) spawnAsteroid(game.asteroids, generator, x, y);
    game.turrets.clear();
    arriveTurrets(game.turrets, 3, game.stats.u8(s.STATS_TURRETS), game.zone, generator);
    game.stats.set8(s.STATS_TURRET_WAIT, 0);
    for (const turret of game.turrets.records.filter((one) => one.active)) {
      launchEnemyRocket(game.enemyRockets, turret.x, turret.y, game.ship);
    }
    fillOre(game);
    game.ship.set8(s.SHIP_HULL, 80);
  },
  keys: player(21, 270), // the ship is wrecked by the turrets' rockets a little after 280 updates
};

// 4d. The same late sky with 3 pieces of ore instead of 8, which is nearer to a busy moment of play.
export const busyLate = {
  ...busiestLate,
  name: 'a busy sky of a late zone: two turrets and their rockets, 3 pieces of ore',
  setUp(game, generator) {
    busiestLate.setUp(game, generator);
    game.ore.clear();
    fillOre(game, 3);
  },
};

// 5. Further than the rules allow, to see how far it is over: all 8 asteroid records in use, whole.
export const everyPool = {
  name: 'every asteroid record in use',
  states: [STATE_PLAYING],
  paid: 0,
  fits: false,
  setUp(game, generator) {
    startGame(game, generator);
    game.asteroids.clear();
    const places = [[40, 30], [210, 40], [60, 130], [200, 120], [128, 20], [20, 80], [236, 90], [150, 145]];
    for (const [x, y] of places) spawnAsteroid(game.asteroids, generator, x, y);
    fillOre(game);
    game.ship.set8(s.SHIP_HULL, 80);
  },
  keys: player(21, 700),
};

function fillOre(game, count = 8) {
  for (let i = 0; i < count; i++) {
    const piece = game.ore.records[i];
    piece.set8(s.ORE_FLAGS, 1);
    piece.set8(s.ORE_X + 1, 20 + i * 28);
    piece.set8(s.ORE_Y + 1, 25 + ((i * 37) % 110));
    piece.set8(s.ORE_TYPE, i & 3);
    piece.set8(s.ORE_TIMER, 250);
  }
}

export const scenarios = [fresh, picks, hauler, plough, toughWave, toughPlough, munitions, munitionsScout, beta, gamma, delta, shopping, rich];
