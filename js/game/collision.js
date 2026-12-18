// What is touching what. Box checks and a table: no multiply or square root.
import { PLAYFIELD_HEIGHT, ANGLE_STEPS } from './constants.js';
import {
  HIT_TABLE, BLAST_RADII, BLAST_WIDTHS, BLAST_WIDTH_AT, QUARTER_CENTRE,
} from './tables.js';

const HALF_HEIGHT = PLAYFIELD_HEIGHT >> 1;
const HALF_TURN = ANGLE_STEPS >> 1;

// How far it is from one place to another, the shorter way round the playfield.
function across(from, to) {
  const d = (to - from) & 0xff; // as a signed byte
  return d > 127 ? d - 256 : d;
}

function down(from, to) {
  let d = to - from;
  if (d >= HALF_HEIGHT) d -= PLAYFIELD_HEIGHT;
  if (d < -HALF_HEIGHT) d += PLAYFIELD_HEIGHT;
  return d;
}

// The position (0-3) of the asteroid's quarter at the point x, y, or -1 if the point misses
// it or that quarter has gone.
export function quarterAt(asteroid, x, y) {
  const dx = across(asteroid.x, x);
  const dy = down(asteroid.y, y);
  const wide = dx < 0 ? -dx : dx;
  const high = dy < 0 ? -dy : dy;
  if (wide > 15 || high > 15) return -1;
  let heading = HIT_TABLE[(high << 4) | wide]; // clockwise from up, in the first quadrant
  if (heading < 0) return -1;
  if (dy > 0) heading = HALF_TURN - heading;
  if (dx < 0) heading = ANGLE_STEPS - heading;
  const position = ((heading - asteroid.angle) & (ANGLE_STEPS - 1)) >> 3;
  return asteroid.mask & (1 << position) ? position : -1;
}

// True if x2, y2 is within `radius` of x, y both across and down.
export function near(x, y, x2, y2, radius) {
  const dx = across(x, x2);
  const dy = down(y, y2);
  return (dx < 0 ? -dx : dx) <= radius && (dy < 0 ? -dy : dy) <= radius;
}

// True if the point x2, y2 is within a blast at x, y. `size` is the blast size, 0 to 3 (1 is the
// basic rocket's, radius 12).
export function inBlast(x, y, x2, y2, size = 1) {
  const dy = down(y, y2);
  const high = dy < 0 ? -dy : dy;
  if (high > BLAST_RADII[size]) return false;
  const dx = across(x, x2);
  return (dx < 0 ? -dx : dx) <= BLAST_WIDTHS[BLAST_WIDTH_AT[size] + high];
}

// A mask of the asteroid's quarters whose middle is within a blast at x, y.
export function quartersWithin(asteroid, x, y, size = 1) {
  let hit = 0;
  for (let position = 0; position < 4; position++) {
    if (!(asteroid.mask & (1 << position))) continue;
    const heading = (asteroid.angle + (position << 3) + 4) & (ANGLE_STEPS - 1);
    const centreX = asteroid.x + QUARTER_CENTRE[heading << 1];
    const centreY = asteroid.y + QUARTER_CENTRE[(heading << 1) + 1];
    if (inBlast(x, y, centreX, centreY, size)) hit |= 1 << position;
  }
  return hit;
}
