// Entry point: sets up the screen and runs the 25 Hz loop.
import {
  SCREEN_WIDTH, SCREEN_HEIGHT, PLAYFIELD_HEIGHT, LINE_PIXEL_LIMIT,
} from './game/constants.js';
import { Random } from './game/random.js';
import { seedFromQuery } from './platform/seed.js';
import { Clock } from './platform/clock.js';
import { Screen, attribute, BLACK, RED, GREEN, CYAN, YELLOW } from './platform/screen.js';
import { toRGBA } from './platform/pixels.js';
import { drawShape } from './platform/line.js';
import { Keyboard, KEY_ACTIONS } from './platform/input.js';
import { Input } from './game/input.js';
import { Ship } from './game/ship.js';
import { drawShip } from './platform/render.js';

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

// Temporary scenery until there are more game objects: fixed stars, four colours in the
// panel, and drifting hexagons that O adds to go over budget.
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
const hexagons = [
  [0, 60, 2, 1], [160, 156, -1, -2], [40, 20, 1, 2], [90, 100, -2, 1],
  [200, 40, 1, -1], [130, 70, -1, 1], [230, 130, 2, -1],
];
let shownHexagons = 0;
const ship = new Ship();
ship.reset();

function drawTestPattern() {
  screen.erase();
  for (const [x, y] of stars) screen.plot(x, y); // redrawn, as erasing may clear them
  for (const h of hexagons.slice(0, shownHexagons)) {
    h[0] = (h[0] + h[2]) & 0xff;
    h[1] += h[3];
    if (h[1] < 0) h[1] += PLAYFIELD_HEIGHT;
    if (h[1] >= PLAYFIELD_HEIGHT) h[1] -= PLAYFIELD_HEIGHT;
    drawShape(screen, h[0], h[1], hexagon, 0, 7);
    screen.addBox(h[0], h[1], 16);
  }
  drawShip(screen, ship);
}

const keyboard = new Keyboard();
const input = new Input();
let updates = 0;

// One game update. Returns true if it went over budget.
function update() {
  updates++;
  keyboard.read(input);
  ship.update(input);
  screen.resetCounts();
  drawTestPattern();
  screen.swap();
  show();
  return screen.overBudget();
}

const clock = new Clock(update);
const status = document.getElementById('status');

// Game keys go to the keyboard. P, full stop and O are development keys.
addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return; // leave browser shortcuts alone
  if (keyboard.keyDown(event.code)) {
    event.preventDefault(); // Space would scroll the page
    return;
  }
  if (event.repeat) return;
  if (event.code === 'KeyP') clock.togglePause();
  if (event.code === 'Period') clock.step();
  if (event.code === 'KeyO') shownHexagons = shownHexagons === 0 ? hexagons.length : 0;
});

addEventListener('keyup', (event) => keyboard.keyUp(event.code));
addEventListener('blur', () => keyboard.releaseAll());

// The keys behind the actions held in the last update, to show that input is arriving.
const heldKeys = () => Object.entries(KEY_ACTIONS)
  .filter(([, action]) => input.isHeld(action))
  .map(([code]) => code.replace('Key', ''))
  .join(' ');

function frame(now) {
  clock.tick(now);
  const paused = clock.paused ? ' PAUSED' : '';
  const overrun = clock.overrun ? ' OVER BUDGET' : '';
  status.textContent = `update ${updates}, line pixels ${screen.linePixels}/${LINE_PIXEL_LIMIT}, `
    + `bytes cleared ${screen.bytesCleared}, objects ${shownHexagons + 1}, keys ${heldKeys() || '-'}${paused}${overrun}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
