// What is touching what. Box checks and a table: no multiply or square root.
import { PLAYFIELD_HEIGHT, ANGLE_STEPS } from './constants.js';
import { HIT_TABLE } from './tables.js';

const HALF_HEIGHT = PLAYFIELD_HEIGHT >> 1;
const HALF_TURN = ANGLE_STEPS >> 1;

// The position (0-3) of the asteroid's quarter at the point x, y, or -1 if the point misses
// it or that quarter has gone.
export function quarterAt(asteroid, x, y) {
  let dx = (x - asteroid.x) & 0xff; // the shorter way, as a signed byte
  if (dx > 127) dx -= 256;
  let dy = y - asteroid.y;
  if (dy >= HALF_HEIGHT) dy -= PLAYFIELD_HEIGHT;
  if (dy < -HALF_HEIGHT) dy += PLAYFIELD_HEIGHT;
  const across = dx < 0 ? -dx : dx;
  const down = dy < 0 ? -dy : dy;
  if (across > 15 || down > 15) return -1;
  let heading = HIT_TABLE[(down << 4) | across]; // clockwise from up, in the first quadrant
  if (heading < 0) return -1;
  if (dy > 0) heading = HALF_TURN - heading;
  if (dx < 0) heading = ANGLE_STEPS - heading;
  const position = ((heading - asteroid.angle) & (ANGLE_STEPS - 1)) >> 3;
  return asteroid.mask & (1 << position) ? position : -1;
}
