// Draws game objects. Game code holds the state; only this side knows about the screen.
import {
  SHIP_RADIUS, ASTEROID_RADIUS, ANGLE_STEPS, ORE_RADIUS, PLAYFIELD_HEIGHT,
} from '../game/constants.js';
import {
  SHIP_SHAPE, SHIP_SHAPE_VERTICES, ASTEROID_SHAPE, ASTEROID_VERTICES,
  BLAST_RING, BLAST_RING_DOTS, EXPLOSION_RINGS, ORE_SHAPE, ORE_DOTS,
} from '../game/tables.js';
import { drawLine, drawShape } from './line.js';
import { drawText } from './text.js';
import { levelComplete } from '../game/level.js';

export function drawShip(screen, ship) {
  const angle = ship.angle;
  const first = (angle << 2) + angle; // angle * SHIP_SHAPE_VERTICES, which is 5
  drawShape(screen, ship.x, ship.y, SHIP_SHAPE, first, SHIP_SHAPE_VERTICES);
  screen.addBox(ship.x, ship.y, SHIP_RADIUS);
}

// The jagged edge of each quarter present, and a straight cut edge from the centre wherever
// the neighbouring quarter is missing. Joined quarters show no line between them.
export function drawAsteroid(screen, asteroid) {
  const { x, y, mask } = asteroid;
  let angle = asteroid.angle;
  for (let position = 0; position < 4; position++) {
    if (mask & (1 << position)) {
      // (outline * 32 + angle) * 3, as shifts and adds
      const outline = asteroid.outline(position);
      const entry = (outline << 5) + angle;
      const first = (entry << 1) + entry;
      drawShape(screen, x, y, ASTEROID_SHAPE, first, ASTEROID_VERTICES);
      if (!(mask & (1 << ((position + 3) & 3)))) drawCut(screen, x, y, first);
      if (!(mask & (1 << ((position + 1) & 3)))) {
        drawCut(screen, x, y, first + ASTEROID_VERTICES - 1);
      }
    }
    angle = (angle + (ANGLE_STEPS >> 2)) & (ANGLE_STEPS - 1);
  }
  screen.addBox(x, y, ASTEROID_RADIUS);
}

// From the centre to one vertex of the asteroid table.
function drawCut(screen, x, y, vertex) {
  drawLine(screen, x, y, x + ASTEROID_SHAPE[vertex << 1], y + ASTEROID_SHAPE[(vertex << 1) + 1]);
}

// The mark as a cross, longer while the laser is on, with the blast radius dotted around it.
export function drawTarget(screen, laser) {
  if (!laser.marked) return;
  const { x, y } = laser;
  const arm = laser.on ? 3 : 2;
  for (let step = 1; step <= arm; step++) {
    screen.plotDot(x - step, y);
    screen.plotDot(x + step, y);
    screen.plotDot(x, y - step);
    screen.plotDot(x, y + step);
  }
  drawRing(screen, x, y, BLAST_RING, 0);
}

// One ring of dots from a table, starting at `first`.
function drawRing(screen, x, y, table, first) {
  for (let i = first; i < first + (BLAST_RING_DOTS << 1); i += 2) {
    screen.plotDot(x + table[i], y + table[i + 1]);
  }
}

export function drawExplosion(screen, explosion) {
  // age * BLAST_RING_DOTS * 2, which is 32
  drawRing(screen, explosion.x, explosion.y, EXPLOSION_RINGS, explosion.age << 5);
}

// A 2x2 block of dots.
export function drawRocket(screen, rocket) {
  const { x, y } = rocket;
  screen.plotDot(x, y);
  screen.plotDot(x + 1, y);
  screen.plotDot(x, y + 1);
  screen.plotDot(x + 1, y + 1);
}

// The dots of the piece's type, erased with one small box.
export function drawOre(screen, ore) {
  const { x, y } = ore;
  const first = ore.type << 4; // type * ORE_DOTS * 2, which is 16
  for (let i = first; i < first + (ORE_DOTS << 1); i += 2) {
    let row = y + ORE_SHAPE[i + 1];
    if (row < 0) row += PLAYFIELD_HEIGHT;
    if (row >= PLAYFIELD_HEIGHT) row -= PLAYFIELD_HEIGHT;
    screen.plot(x + ORE_SHAPE[i], row);
  }
  screen.addBox(x, y, ORE_RADIUS);
}

// The screens that are only words. They do not move, so each buffer needs drawing once.
export function drawTitle(screen) {
  drawText(screen, 10, 6, 'SPACE MINER');
  drawText(screen, 10, 12, 'PRESS SPACE');
}

export function drawGameOver(screen) {
  drawText(screen, 11, 8, 'GAME OVER');
  drawText(screen, 10, 12, 'PRESS SPACE');
}

export function drawMothership(screen, stats, bonusPaid) {
  drawText(screen, 11, 5, 'MOTHERSHIP');
  const complete = levelComplete(stats);
  drawText(screen, 9, 9, complete ? 'LEVEL COMPLETE' : 'MORE ORE NEEDED');
  if (bonusPaid) drawText(screen, 10, 11, 'BONUS PAID');
  drawText(screen, 10, 15, 'PRESS SPACE');
}
