// Browser only: turns a screen buffer into the RGBA bytes the canvas needs.
import { SCREEN_WIDTH, SCREEN_HEIGHT } from '../game/constants.js';
import { BRIGHT } from './screen.js';

// Writes into `rgba` (256 x 192 x 4 bytes), which the caller allocates once.
export function toRGBA(buffer, rgba) {
  let out = 0;
  for (let y = 0; y < SCREEN_HEIGHT; y++) {
    for (let x = 0; x < SCREEN_WIDTH; x++) {
      const set = buffer.bitmap[(y << 5) | (x >> 3)] & (0x80 >> (x & 7));
      const attr = buffer.attributes[((y >> 3) << 5) | (x >> 3)];
      const colour = set ? attr & 7 : (attr >> 3) & 7;
      const level = attr & BRIGHT ? 255 : 215;
      rgba[out++] = colour & 2 ? level : 0; // red
      rgba[out++] = colour & 4 ? level : 0; // green
      rgba[out++] = colour & 1 ? level : 0; // blue
      rgba[out++] = 255;
    }
  }
}
