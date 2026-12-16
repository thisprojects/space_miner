// Draws game objects. Game code holds the state; only this side knows about the screen.
import {
  SHIP_RADIUS, ASTEROID_RADIUS, SAFE_UPDATES, ANGLE_STEPS, ORE_RADIUS, PLAYFIELD_HEIGHT,
  BUILD_REFINERY, BUILD_SHIPYARD,
} from '../game/constants.js';
import {
  SHIP_SHAPE, SHIP_SHAPE_VERTICES, ASTEROID_SHAPE, ASTEROID_VERTICES,
  TARGET_RING, TARGET_RING_DOTS, BLAST_RING_DOTS, EXPLOSION_RINGS, ORE_SHAPE, ORE_DOTS,
  DEBRIS, DEBRIS_DOTS,
} from '../game/tables.js';
import { drawLine, drawShape } from './line.js';
import { drawText, drawNumber } from './text.js';
import { RED, YELLOW } from './screen.js';
import { SHIP_SAFE } from '../game/structs.js';
import { levelComplete } from '../game/level.js';

export function drawShip(screen, ship) {
  const angle = ship.angle;
  const first = (angle << 2) + angle; // angle * SHIP_SHAPE_VERTICES, which is 5
  drawShape(screen, ship.x, ship.y, SHIP_SHAPE, first, SHIP_SHAPE_VERTICES);
  screen.addBox(ship.x, ship.y, SHIP_RADIUS);
  // After a collision the ship flashes red, 4 updates on and 4 off, until it can be hit again.
  const safe = ship.u8(SHIP_SAFE);
  if (safe !== 0 && ((SAFE_UPDATES - safe) & FLASH_BIT) === 0) tintShip(screen, ship.x, ship.y);
}

const FLASH_BIT = 4;
const FLASH_REACH = 9; // the ship's outline is never further than this from its centre

// Every colour cell the ship may be in, red.
function tintShip(screen, x, y) {
  for (let top = (y - FLASH_REACH) & ~7; top <= y + FLASH_REACH; top += 8) {
    for (let left = (x - FLASH_REACH) & ~7; left <= x + FLASH_REACH; left += 8) {
      screen.tintCell(left, top, RED);
    }
  }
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

const TARGET_ARM = 3; // pixels of each arm of the cross

// While the laser is on: the mark as a red cross, with the blast radius dotted around it in
// yellow. With it off nothing shows, though the mark is kept and can still be fired at. The
// ring is left out (`ring` false) while an explosion ring is showing, which takes its place
// and saves the drawing time.
export function drawTarget(screen, laser, ring = true) {
  if (!laser.on) return;
  const { x, y } = laser;
  if (ring) {
    for (let i = 0; i < TARGET_RING_DOTS << 1; i += 2) {
      screen.plotDot(x + TARGET_RING[i], y + TARGET_RING[i + 1]);
      screen.tintCell(x + TARGET_RING[i], y + TARGET_RING[i + 1], YELLOW);
    }
  }
  // The cross last, so that a cell shared with the ring is red.
  for (let step = 1; step <= TARGET_ARM; step++) {
    screen.plotDot(x - step, y);
    screen.plotDot(x + step, y);
    screen.plotDot(x, y - step);
    screen.plotDot(x, y + step);
  }
  // The ends of the arms are in every cell the cross touches.
  screen.tintCell(x - TARGET_ARM, y, RED);
  screen.tintCell(x + TARGET_ARM, y, RED);
  screen.tintCell(x, y - TARGET_ARM, RED);
  screen.tintCell(x, y + TARGET_ARM, RED);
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

const MENU_ROWS = [10, 12, 14]; // fuel, repair, launch
const ZONE_MENU_ROWS = [9, 11, 13, 15, 17]; // with build and travel, everything sits higher

// The screens that are only words. They do not move, so each buffer needs drawing once.
export function drawTitle(screen) {
  drawText(screen, 10, 6, 'SPACE MINER');
  drawText(screen, 10, 12, 'PRESS SPACE');
}

export function drawGameOver(screen) {
  drawText(screen, 11, 8, 'GAME OVER');
  drawText(screen, 10, 12, 'PRESS SPACE');
}

// The words that stay put. The arrow is drawn by drawMenuCursor.
// `buildings` is given once they can be built: it adds the BUILD and TRAVEL lines and the prices.
export function drawMothership(screen, stats, paid, bonusPaid, buildings = null) {
  const rows = buildings ? ZONE_MENU_ROWS : MENU_ROWS;
  const up = buildings ? 1 : 0;
  drawText(screen, 11, 2 - up, 'MOTHERSHIP');
  drawText(screen, 10, 4 - up, 'PAID');
  drawNumber(screen, 15, 4 - up, paid, 6);
  const complete = levelComplete(stats);
  drawText(screen, 9, 6 - up, complete ? 'LEVEL COMPLETE' : 'MORE ORE NEEDED');
  if (bonusPaid) drawText(screen, 11, 8 - up, 'BONUS PAID');
  drawText(screen, 10, rows[0], 'BUY FUEL');
  drawText(screen, 10, rows[1], 'REPAIR HULL');
  drawText(screen, 10, rows[2], 'LAUNCH');
  if (buildings) {
    drawText(screen, 10, rows[3], 'BUILD');
    drawText(screen, 10, rows[4], 'TRAVEL');
    drawPrice(screen, rows[0], buildings.paidPoints(BUILD_REFINERY));
    drawPrice(screen, rows[1], buildings.paidPoints(BUILD_SHIPYARD));
  }
  drawText(screen, 4, buildings ? 19 : 17, 'W S CHOOSE  SPACE SELECT');
}

// The credits one press costs, after its line.
function drawPrice(screen, row, credits) {
  drawNumber(screen, 23, row, credits, 1);
  drawText(screen, 24, row, 'CR');
}

export function drawMenuCursor(screen, cursor, zones = false) {
  const rows = zones ? ZONE_MENU_ROWS : MENU_ROWS;
  for (let line = 0; line < rows.length; line++) {
    drawText(screen, 8, rows[line], line === cursor ? '>' : ' ');
  }
}

// Each piece as a short streak: where it is now and where it was.
export function drawDebris(screen, debris) {
  if (!debris.active) return;
  const { x, y, age } = debris;
  for (let frame = age > 0 ? age - 1 : age; frame <= age; frame++) {
    const first = frame << 4; // frame * DEBRIS_DOTS * 2
    for (let i = first; i < first + (DEBRIS_DOTS << 1); i += 2) {
      screen.plotDot(x + DEBRIS[i], y + DEBRIS[i + 1]);
    }
  }
}
