// Entry point: sets up the screen and runs the 25 Hz loop.
import { SCREEN_WIDTH, SCREEN_HEIGHT } from './game/constants.js';
import { Random } from './game/random.js';
import { seedFromQuery } from './platform/seed.js';
import { Clock } from './platform/clock.js';
import { Screen, attribute, BLACK, RED, GREEN, CYAN, YELLOW } from './platform/screen.js';
import { toRGBA } from './platform/pixels.js';
import { drawShape } from './platform/line.js';

const canvas = document.getElementById('screen');
canvas.width = SCREEN_WIDTH;
canvas.height = SCREEN_HEIGHT;

// Without ?seed= each load is different. The seed is shown so a game can be repeated.
const seed = seedFromQuery(location.search, Date.now() & 0xffff);
const random = new Random();
random.seed(seed);
document.getElementById('seed').textContent = `seed ${seed}`;

const screen = new Screen();
const context = canvas.getContext('2d');
const image = context.createImageData(SCREEN_WIDTH, SCREEN_HEIGHT);

function show() {
  toRGBA(screen.shown, image.data);
  context.putImageData(image, 0, 0);
}

// Temporary test pattern until there are game objects: random stars, two hexagons that
// cross the screen edges, and four colours in the panel. It is drawn into both buffers.
const hexagon = new Int8Array([16, 0, 8, 14, -8, 14, -16, 0, -8, -14, 8, -14, 16, 0]);
const stars = Array.from({ length: 40 }, () => [random.next16() & 0xff, random.next16() & 0x7f]);
for (let buffer = 0; buffer < 2; buffer++) {
  for (const [x, y] of stars) screen.plot(x, y);
  drawShape(screen, 0, 60, hexagon, 0, 7);
  drawShape(screen, 160, 156, hexagon, 0, 7);
  [RED, GREEN, CYAN, YELLOW].forEach((colour, row) => {
    for (let column = 0; column < 32; column++) {
      screen.setPanelColour(column, row, attribute(BLACK, colour));
    }
  });
  screen.swap();
}

let updates = 0;

// One game update. Returns true if it went over budget; nothing is counted yet.
function update() {
  updates++;
  screen.swap();
  show();
  return false;
}

const clock = new Clock(update);
const status = document.getElementById('status');

// Development keys, kept clear of the game's W A S D, Space, L, R and M.
addEventListener('keydown', (event) => {
  if (event.repeat) return;
  if (event.code === 'KeyP') clock.togglePause();
  if (event.code === 'Period') clock.step();
});

function frame(now) {
  clock.tick(now);
  const paused = clock.paused ? ' PAUSED' : '';
  const overrun = clock.overrun ? ' OVER BUDGET' : '';
  status.textContent = `update ${updates}${paused}${overrun}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
