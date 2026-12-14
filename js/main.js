// Entry point: sets up the screen and runs the 25 Hz loop.
import { SCREEN_WIDTH, SCREEN_HEIGHT, PLAYFIELD_HEIGHT } from './game/constants.js';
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

// Temporary test pattern until there are game objects: fixed stars, two drifting hexagons
// and four colours in the panel.
const hexagon = new Int8Array([16, 0, 8, 14, -8, 14, -16, 0, -8, -14, 8, -14, 16, 0]);
const stars = Array.from({ length: 40 }, () => [random.next16() & 0xff, random.next16() & 0x7f]);
for (let buffer = 0; buffer < 2; buffer++) {
  [RED, GREEN, CYAN, YELLOW].forEach((colour, row) => {
    for (let column = 0; column < 32; column++) {
      screen.setPanelColour(column, row, attribute(BLACK, colour));
    }
  });
  screen.swap();
}

// x, y and the x, y speeds of each hexagon.
const hexagons = [[0, 60, 2, 1], [160, 156, -1, -2]];

function drawTestPattern() {
  screen.erase();
  for (const [x, y] of stars) screen.plot(x, y); // redrawn, as erasing may clear them
  for (const h of hexagons) {
    h[0] = (h[0] + h[2]) & 0xff;
    h[1] += h[3];
    if (h[1] < 0) h[1] += PLAYFIELD_HEIGHT;
    if (h[1] >= PLAYFIELD_HEIGHT) h[1] -= PLAYFIELD_HEIGHT;
    drawShape(screen, h[0], h[1], hexagon, 0, 7);
    screen.addBox(h[0], h[1], 16);
  }
}

let updates = 0;

// One game update. Returns true if it went over budget; nothing is counted yet.
function update() {
  updates++;
  drawTestPattern();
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
