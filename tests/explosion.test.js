import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExplosions, updateExplosions, startExplosions } from '../js/game/explosion.js';
import { createRockets, updateRockets } from '../js/game/rocket.js';
import { createOre } from '../js/game/ore.js';
import { createAsteroids } from '../js/game/asteroid.js';
import { BLAST_RADIUS, EXPLOSION_UPDATES } from '../js/game/constants.js';
import { EXPLOSION_RINGS } from '../js/game/tables.js';
import { Screen, MAX_DOTS } from '../js/platform/screen.js';
import { drawExplosion } from '../js/platform/render.js';

// An explosion at x, y, started the way the game does it.
function explode(x, y, explosions = createExplosions()) {
  const rockets = createRockets();
  rockets.allocate().aim(x, y, x, y);
  updateRockets(rockets, createAsteroids(), createOre());
  startExplosions(explosions, rockets);
  return explosions;
}

const lit = (screen) => {
  const points = [];
  screen.drawing.bitmap.forEach((value, offset) => {
    for (let bit = 0; bit < 8; bit++) {
      if (value & (0x80 >> bit)) points.push([(offset % 32) * 8 + bit, offset >> 5]);
    }
  });
  return points;
};

test('the ring grows each update to the blast radius, then goes', () => {
  assert.equal(EXPLOSION_RINGS.length, EXPLOSION_UPDATES * 32);
  const explosions = explode(100, 80);
  let previous = 0;
  for (let age = 0; age < EXPLOSION_UPDATES; age++) {
    const screen = new Screen();
    drawExplosion(screen, explosions.records[0]);
    const distances = lit(screen).map(([x, y]) => Math.hypot(x - 100, y - 80));
    const radius = Math.max(...distances);
    assert.ok(radius > previous && Math.min(...distances) > radius - 1.5, `age ${age}`);
    previous = radius;
    updateExplosions(explosions);
  }
  assert.ok(Math.abs(previous - BLAST_RADIUS) < 1);
  assert.equal(explosions.activeCount(), 0);
});

test('it wraps at the edges, stays out of the panel and is erased from both buffers', () => {
  for (const [x, y] of [[0, 0], [255, 159], [128, 155], [3, 4]]) {
    const explosions = explode(x, y);
    const screen = new Screen();
    for (let update = 0; update < EXPLOSION_UPDATES + 2; update++) {
      screen.erase();
      if (explosions.records[0].active) {
        drawExplosion(screen, explosions.records[0]);
        assert.ok(lit(screen).every(([, row]) => row < 160));
      }
      updateExplosions(explosions);
      screen.swap();
    }
    assert.deepEqual([lit(screen), (screen.swap(), lit(screen))], [[], []], `${x},${y}`);
  }
});

test('one ring for each rocket, and no more than the pool holds', () => {
  const explosions = createExplosions();
  for (let i = 0; i < 6; i++) explode(10 * i, 10, explosions);
  assert.equal(explosions.activeCount(), 4);
  assert.equal(explosions.records[0].x, 0);
});

test('the most dots there can be at once fit', () => {
  const laserAndTarget = 12 + 16;
  const rockets = 4 * 4;
  const rings = 4 * 16;
  assert.ok(laserAndTarget + rockets + rings <= MAX_DOTS);
});
