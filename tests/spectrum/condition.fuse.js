// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { compareRecords } from '../../tools/fuse/records.js';
import { Ship } from '../../js/game/ship.js';
import { Stats } from '../../js/game/stats.js';
import { Game } from '../../js/game/game.js';
import * as s from '../../js/game/structs.js';
import { FUEL_MAX, HULL_MAX } from '../../js/game/constants.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/input.asm', 'game/tables.asm',
  'game/motion.asm', 'game/ship.asm', 'game/shiptype.asm', 'game/zone.asm', 'game/stats.asm',
  // game.asm, with everything it calls and the records it names
  'game/pool.asm', 'game/bcd.asm', 'game/random.asm', 'game/collision.asm', 'game/asteroid.asm', 'game/ore.asm', 'game/laser.asm', 'game/rocket.asm', 'game/explosion.asm', 'game/debris.asm', 'game/damage.asm', 'game/enemyrocket.asm', 'game/turret.asm', 'game/turret-tables.asm', 'game/level.asm', 'game/tough.asm', 'game/waves.asm', 'game/state.asm', 'game/mothership.asm', 'game/menu.asm', 'game/buildings.asm', 'game/shop.asm', 'game/tally.asm',
  'game/map.asm', 'game/game.asm', 'game/password.asm', '../tests/spectrum/game-records.asm', '../tests/spectrum/scout-tables.asm',
];

// A ship that has flown somewhere and used some of its tank and hull.
function ship(fuel, hull) {
  const record = new Ship();
  record.reset();
  record.set16(s.SHIP_X, 0x1234);
  record.set16(s.SHIP_DY, -300);
  record.set8(s.SHIP_ANGLE, 9);
  record.set16(s.SHIP_FUEL, fuel);
  record.set8(s.SHIP_HULL, hull);
  return record.bytes;
}

const onShip = (name, bytes, asm, js) => ({
  name,
  records: { ship: bytes },
  code: (at) => `
        ld ix, ${at.ship}
${asm}`,
  js: (records) => js(new Ship(records.ship, 0)),
});

test('damage wears the hull down and destroys the ship, as in JavaScript', { skip }, async () => {
  const hits = [[HULL_MAX, 20], [HULL_MAX, 27], [21, 20], [20, 20], [19, 20], [1, 1], [0, 27],
    [80, 0], [80, 255]];
  await compareRecords(hits.map(([hull, amount]) => onShip(
    `${amount} from ${hull}`, ship(500, hull),
    `        ld a, ${amount}\n        call ship_damage`, (one) => one.damage(amount),
  )), { includes });
});

test('relaunching keeps the fuel and hull, as in JavaScript', { skip }, async () => {
  const destroyed = ship(0, 0);
  destroyed[s.SHIP_FLAGS] = 0;
  await compareRecords([ship(777, 33), ship(FUEL_MAX, HULL_MAX), destroyed].map(
    (bytes, i) => onShip(`ship ${i}`, bytes, '        call ship_relaunch', (one) => one.relaunch()),
  ), { includes });
});

test('the panel bars follow the fuel and hull', { skip }, async () => {
  const levels = [[0, 0], [1, 1], [15, 2], [16, 79], [17, 80], [639, 40], [1264, 5],
    [1265, 6], [FUEL_MAX, HULL_MAX]];
  await compareRecords(levels.map(([fuel, hull]) => ({
    name: `fuel ${fuel}, hull ${hull}`,
    records: { ship: ship(fuel, hull), stats: new Uint8Array(s.STATS_SIZE).fill(7) },
    code: (at) => `
        ld ix, ${at.ship}
        ld hl, ${at.stats}
        call game_show_ship`,
    js: (records) => Game.prototype.showShip.call({
      ship: new Ship(records.ship, 0), stats: new Stats(records.stats, 0),
    }),
  })), { includes });
});

test('a new game has the same stats as in JavaScript', { skip }, async () => {
  await compareRecords([{
    records: { stats: new Uint8Array(s.STATS_SIZE).fill(0xaa) },
    code: (at) => `
        ld hl, ${at.stats}
        call stats_reset`,
    js: (records) => new Stats(records.stats, 0).reset(),
  }], { includes });
});
