// A new group of asteroids comes in from the edges each time the screen is clear.
import { STATE_WAVE, AST_DX, AST_DY, STATS_TURRETS } from './structs.js';
import {
  SCREEN_WIDTH, PLAYFIELD_HEIGHT, WAVE_DELAY, WAVE_SAFE_DISTANCE, MAX_TURRETS, TURRET_WAVE_MOST,
} from './constants.js';
import { spawnAsteroid } from './asteroid.js';
import { near } from './collision.js';
import { waveSize, speedSteps } from './level.js';
import { shiftDown } from './motion.js';
import { TOUGH_ARMED } from './structs.js';
import { TOUGH_OFF, TOUGH_OUT } from './tough.js';

// Adds a quarter of the speed for each step.
function faster(speed, steps) {
  const quarter = shiftDown(speed, 2);
  let result = speed;
  for (let i = 0; i < steps; i++) result += quarter;
  return result;
}

// One asteroid centred on the left (also the right) or top (also the bottom) edge.
function enter(asteroids, random, ship, steps, hard) {
  const bits = random.next16();
  const side = (bits & 0x100) !== 0;
  let x = 0;
  let y = 0;
  if (side) {
    y = bits & 0xff;
    if (y >= PLAYFIELD_HEIGHT) y -= PLAYFIELD_HEIGHT;
  } else {
    x = bits & 0xff;
  }
  // Too near the ship: go half way round, along the same edge.
  if (near(ship.x, ship.y, x, y, WAVE_SAFE_DISTANCE)) {
    if (side) {
      y += PLAYFIELD_HEIGHT >> 1;
      if (y >= PLAYFIELD_HEIGHT) y -= PLAYFIELD_HEIGHT;
    } else {
      x = (x + (SCREEN_WIDTH >> 1)) & 0xff;
    }
  }
  const asteroid = spawnAsteroid(asteroids, random, x, y);
  if (asteroid === null) return;
  if (hard) asteroid.makeTough();
  asteroid.set16(AST_DX, faster(asteroid.s16(AST_DX), steps));
  asteroid.set16(AST_DY, faster(asteroid.s16(AST_DY), steps));
}

// A wave of the size and speed the level calls for. With `tough` armed or out, every asteroid
// of it is tough, and the tough wave is out.
// With a `zone` (a Zone), its wave size and speed.
export function spawnWave(asteroids, random, ship, stats, tough = null, zone = null) {
  let size = zone === null ? waveSize(stats) : waveSize(stats, zone.wave);
  // Two turrets and their rockets are enough to do with a smaller wave.
  if (zone !== null && zone.turrets === MAX_TURRETS && stats.u8(STATS_TURRETS) !== 0 && size > TURRET_WAVE_MOST) {
    size = TURRET_WAVE_MOST;
  }
  const steps = zone === null ? speedSteps(stats) : speedSteps(stats, zone.speed);
  const hard = tough !== null && tough.state !== TOUGH_OFF;
  for (let i = 0; i < size; i++) enter(asteroids, random, ship, steps, hard);
  if (hard) tough.set8(TOUGH_ARMED, TOUGH_OUT);
}

// Sends the next wave once there has been no asteroid for WAVE_DELAY updates.
// When the screen clears after a tough wave, the cycle ends: normal asteroids, and the time
// starts over.
export function updateWaves(state, asteroids, random, ship, stats, tough = null, zone = null) {
  if (asteroids.activeCount() !== 0) {
    state.set8(STATE_WAVE, 0);
    return;
  }
  const clear = state.u8(STATE_WAVE) + 1;
  if (clear < (zone === null ? WAVE_DELAY : zone.delay)) {
    state.set8(STATE_WAVE, clear);
    return;
  }
  state.set8(STATE_WAVE, 0);
  if (tough !== null && tough.state === TOUGH_OUT) tough.restart();
  spawnWave(asteroids, random, ship, stats, tough, zone);
}
