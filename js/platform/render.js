// Draws game objects. Game code holds the state; only this side knows about the screen.
import {
  SHIP_RADIUS, ASTEROID_RADIUS, SAFE_UPDATES, ANGLE_STEPS, ORE_RADIUS, PLAYFIELD_HEIGHT,
  BUILD_REFINERY, BUILD_SHIPYARD, TURRET_RADIUS,
} from '../game/constants.js';
import {
  SHIP_SHAPE, SHIP_SHAPE_VERTICES, ASTEROID_SHAPE, ASTEROID_VERTICES,
  TARGET_RING_DOTS, BLAST_RING_DOTS, BLAST_RINGS, ORE_SHAPE, ORE_DOTS,
  DEBRIS, DEBRIS_DOTS, TURRET_SHAPE, TURRET_ARMOUR_SHAPE, TURRET_VERTICES, TURRET_BARREL_AT,
} from '../game/tables.js';
import { drawLine, drawShape } from './line.js';
import { drawText, drawNumber } from './text.js';
import { RED, YELLOW, BLUE, BRIGHT } from './screen.js';
import {
  STATS_GOAL, STATS_TURRETS, SHIP_SAFE, ENEMY_ROCKET_DX, ENEMY_ROCKET_DY } from '../game/structs.js';
import { levelComplete } from '../game/level.js';

export function drawShip(screen, ship) {
  const angle = ship.angle;
  const first = (angle << 3) + angle; // angle * SHIP_SHAPE_VERTICES, which is 9
  drawShape(screen, ship.x, ship.y, SHIP_SHAPE, first, SHIP_SHAPE_VERTICES);
  screen.addBox(ship.x, ship.y, SHIP_RADIUS);
  // After a collision the ship flashes red, 4 updates on and 4 off, until it can be hit again.
  const safe = ship.u8(SHIP_SAFE);
  if (safe !== 0 && ((SAFE_UPDATES - safe) & FLASH_BIT) === 0) tintShip(screen, ship.x, ship.y);
}

const FLASH_BIT = 4;
const FLASH_REACH = 10; // the ship's outline is never further than this from its centre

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
  if (asteroid.tough) tintAsteroid(screen, x, y);
}

// A tough asteroid's lines are bright blue: every colour cell its outline may be in.
function tintAsteroid(screen, x, y) {
  for (let top = (y - ASTEROID_RADIUS) & ~7; top <= y + ASTEROID_RADIUS; top += 8) {
    for (let left = (x - ASTEROID_RADIUS) & ~7; left <= x + ASTEROID_RADIUS; left += 8) {
      screen.tintCell(left, top, BLUE | BRIGHT);
    }
  }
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
export function drawTarget(screen, laser, ring = true, size = 1) {
  if (!laser.on) return;
  const { x, y } = laser;
  if (ring) {
    // Every second dot of the ring the blast of this size ends in (3 pixels wider for each ring,
    // so the ring of size k is the one numbered k + 2).
    const first = (size + 2) << 5; // ring * BLAST_RING_DOTS * 2
    for (let i = 0; i < TARGET_RING_DOTS; i++) {
      const at = first + (i << 2);
      screen.plotDot(x + BLAST_RINGS[at], y + BLAST_RINGS[at + 1]);
      screen.tintCell(x + BLAST_RINGS[at], y + BLAST_RINGS[at + 1], YELLOW);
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
  drawRing(screen, explosion.x, explosion.y, BLAST_RINGS, explosion.age << 5);
}

// A 2x2 block of dots.
export function drawRocket(screen, rocket) {
  const { x, y } = rocket;
  screen.plotDot(x, y);
  screen.plotDot(x + 1, y);
  screen.plotDot(x, y + 1);
  screen.plotDot(x + 1, y + 1);
}

// An enemy rocket: two dots, the head and one a step behind (the high byte of its velocity), in
// red. When it has just gone off, a small plus.
export function drawEnemyRocket(screen, rocket) {
  const { x, y } = rocket;
  if (rocket.exploded) {
    screen.plotDot(x, y);
    screen.plotDot(x - 1, y);
    screen.plotDot(x + 1, y);
    screen.plotDot(x, y - 1);
    screen.plotDot(x, y + 1);
  } else {
    screen.plotDot(x, y);
    screen.plotDot(x - rocket.s8(ENEMY_ROCKET_DX + 1), y - rocket.s8(ENEMY_ROCKET_DY + 1));
  }
  screen.tintCell(x, y, RED);
}

// A turret's base, a diamond, and one dot for the barrel in the ship's quarter of the circle, all in red.
export function drawTurret(screen, turret) {
  const { x, y } = turret;
  drawShape(screen, x, y, TURRET_SHAPE, 0, TURRET_VERTICES);
  if (turret.armoured) drawShape(screen, x, y, TURRET_ARMOUR_SHAPE, 0, TURRET_VERTICES);
  if (turret.armoured) drawShape(screen, x, y, TURRET_ARMOUR_SHAPE, 0, TURRET_VERTICES);
  screen.addBox(x, y, TURRET_RADIUS);
  const at = turret.barrel << 1;
  screen.plotDot(x + TURRET_BARREL_AT[at], y + TURRET_BARREL_AT[at + 1]);
  for (let dy = -TURRET_RADIUS; dy <= TURRET_RADIUS; dy += TURRET_RADIUS) {
    for (let dx = -TURRET_RADIUS; dx <= TURRET_RADIUS; dx += TURRET_RADIUS) screen.tintCell(x + dx, y + dy, RED);
  }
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

const MENU_ROWS = [6, 8, 10, 12, 14, 16, 18]; // fuel, repair, launch, build, travel, ships, code

// The screens that are only words. They do not move, so each buffer needs drawing once.
export function drawTitle(screen) {
  drawText(screen, 10, 6, 'SPACE MINER');
}

// With a password held (`held`), two choices; without, the one line.
export function drawGameOver(screen, held = false) {
  drawText(screen, 11, 8, 'GAME OVER');
  if (!held) {
    drawText(screen, 10, 12, 'PRESS SPACE');
    return;
  }
  drawText(screen, 10, 12, 'CONTINUE');
  drawText(screen, 10, 14, 'TITLE');
}

// The arrow on the game over screen's two choices, drawn every update.
export function drawGameOverCursor(screen, cursor) {
  drawText(screen, 8, 12, cursor === 0 ? '>' : ' ');
  drawText(screen, 8, 14, cursor === 1 ? '>' : ' ');
}

// The words that stay put. The arrow is drawn by drawMenuCursor.
export function drawMothership(screen, stats, paid, bonusPaid, buildings) {
  drawText(screen, 11, 1, 'MOTHERSHIP');
  drawText(screen, 10, 3, 'PAID');
  drawNumber(screen, 15, 3, paid, 6);
  const complete = levelComplete(stats);
  if (!complete && stats.u8(STATS_GOAL) !== 0 && stats.u8(STATS_TURRETS) !== 0) {
    drawText(screen, 9, 4, 'TURRETS LEFT');
    drawNumber(screen, 22, 4, stats.u8(STATS_TURRETS), 1);
  } else {
    drawText(screen, 9, 4, complete ? 'LEVEL COMPLETE' : 'MORE ORE NEEDED');
  }
  if (bonusPaid) drawText(screen, 11, 5, 'BONUS PAID');
  drawText(screen, 10, MENU_ROWS[0], 'BUY FUEL');
  drawText(screen, 10, MENU_ROWS[1], 'REPAIR HULL');
  drawText(screen, 10, MENU_ROWS[2], 'LAUNCH');
  drawText(screen, 10, MENU_ROWS[3], 'BUILD');
  if (buildings.locked()) {
    drawText(screen, 17, MENU_ROWS[3], 'LOCKED');
    drawText(screen, 10, MENU_ROWS[3] + 1, 'WIN A TURRET LEVEL');
  }
  drawText(screen, 10, MENU_ROWS[4], 'TRAVEL');
  drawText(screen, 10, MENU_ROWS[5], 'SHIPS');
  drawText(screen, 10, MENU_ROWS[6], 'CODE');
  drawPrice(screen, MENU_ROWS[0], buildings.paidPoints(BUILD_REFINERY));
  drawPrice(screen, MENU_ROWS[1], buildings.paidPoints(BUILD_SHIPYARD));
  drawText(screen, 4, 19, 'W S CHOOSE  SPACE SELECT');
}

// The credits one press costs, after its line.
function drawPrice(screen, row, credits) {
  drawNumber(screen, 23, row, credits, 1);
  drawText(screen, 24, row, 'CR');
}

export function drawMenuCursor(screen, cursor) {
  for (let line = 0; line < MENU_ROWS.length; line++) {
    drawText(screen, 8, MENU_ROWS[line], line === cursor ? '>' : ' ');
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
