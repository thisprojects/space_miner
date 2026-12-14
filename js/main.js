// Entry point: sets up the screen and runs the 25 Hz loop.
import {
  SCREEN_WIDTH, SCREEN_HEIGHT, LINE_PIXEL_LIMIT,
} from './game/constants.js';
import { Random } from './game/random.js';
import { seedFromQuery } from './platform/seed.js';
import { Clock } from './platform/clock.js';
import { Screen, attribute, BLACK, RED, GREEN, CYAN, YELLOW } from './platform/screen.js';
import { toRGBA } from './platform/pixels.js';
import { Keyboard, KEY_ACTIONS } from './platform/input.js';
import { Input, ACTION_FIRE } from './game/input.js';
import { Ship } from './game/ship.js';
import {
  drawShip, drawAsteroid, drawTarget, drawRocket, drawExplosion, drawOre,
} from './platform/render.js';
import {
  createRockets, launchRocket, updateRockets, blastRockets,
} from './game/rocket.js';
import { drawText } from './platform/text.js';
import { createExplosions, updateExplosions, startExplosions } from './game/explosion.js';
import { Laser } from './game/laser.js';
import { createOre, updateOre, collectOre, Cargo } from './game/ore.js';
import { createAsteroids, spawnAsteroid, updateAsteroids } from './game/asteroid.js';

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

// Until the status panel is built: its four rows, to check the font by eye.
const SAMPLE = [
  'SPACE MINER',
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  '0123456789',
  '.,:!?-+=/%()<>',
];

// Temporary scenery: fixed stars, and four colours in the panel with a sample of the font.
const stars = Array.from({ length: 40 }, () => [random.next16() & 0xff, random.next16() & 0x7f]);
for (let buffer = 0; buffer < 2; buffer++) {
  [RED, GREEN, CYAN, YELLOW].forEach((colour, row) => {
    for (let column = 0; column < 32; column++) {
      screen.setPanelColour(column, row, attribute(BLACK, colour));
    }
    drawText(screen, 1, 20 + row, SAMPLE[row]);
  });
  screen.swap();
}

const ship = new Ship();
ship.reset();
const laser = new Laser();
const rockets = createRockets();
const explosions = createExplosions();
const ore = createOre();
const cargo = new Cargo();

// Temporary until waves are built: three asteroids (the largest wave) at the start, away from
// the ship. O adds five more, which goes over budget, and O again removes them.
const asteroids = createAsteroids();
const START_POSITIONS = [[40, 30], [216, 30], [40, 130]];
const EXTRA_POSITIONS = [[216, 130], [128, 20], [128, 140], [20, 80], [236, 80]];
const spawnAt = ([x, y]) => spawnAsteroid(asteroids, random, x, y);
START_POSITIONS.forEach(spawnAt);
let extras = [];

function toggleExtras() {
  if (extras.length) {
    extras.forEach((asteroid) => asteroids.free(asteroid));
    extras = [];
  } else {
    extras = EXTRA_POSITIONS.map(spawnAt).filter(Boolean); // the pool may fill
  }
}

// Erase everything before drawing anything, so overlapping objects stay whole.
function draw() {
  screen.erase();
  for (const [x, y] of stars) screen.plot(x, y); // redrawn, as erasing may clear them
  for (let i = 0; i < asteroids.count; i++) {
    if (asteroids.records[i].active) drawAsteroid(screen, asteroids.records[i]);
  }
  for (let i = 0; i < ore.count; i++) {
    if (ore.records[i].active) drawOre(screen, ore.records[i]);
  }
  drawShip(screen, ship);
  for (let i = 0; i < rockets.count; i++) {
    if (rockets.records[i].active) drawRocket(screen, rockets.records[i]);
  }
  drawTarget(screen, laser);
  for (let i = 0; i < explosions.count; i++) {
    if (explosions.records[i].active) drawExplosion(screen, explosions.records[i]);
  }
}

const keyboard = new Keyboard();
const input = new Input();
let updates = 0;

// One game update. Returns true if it went over budget.
function update() {
  updates++;
  keyboard.read(input);
  laser.update(input, ship);
  ship.update(input, laser.on);
  updateAsteroids(asteroids);
  if (input.wasPressed(ACTION_FIRE)) launchRocket(rockets, ship, laser);
  updateExplosions(explosions);
  updateOre(ore);
  collectOre(ore, ship, cargo);
  updateRockets(rockets, asteroids, ore);
  blastRockets(rockets, asteroids, ore, random);
  startExplosions(explosions, rockets);
  screen.resetCounts();
  draw();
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
  if (event.code === 'KeyO') toggleExtras();
});

addEventListener('keyup', (event) => keyboard.keyUp(event.code));
addEventListener('blur', () => keyboard.releaseAll());

// The keys behind the actions held in the last update, to show that input is arriving.
const heldKeys = () => Object.entries(KEY_ACTIONS)
  .filter(([, action]) => input.isHeld(action))
  .map(([code]) => code.replace('Key', ''))
  .join(' ');

// How many of each ore type are aboard, until the status panel can show them.
const carried = () => [0, 1, 2, 3].map((type) => cargo.digits(type).toString(16)).join(' ');

function frame(now) {
  clock.tick(now);
  const paused = clock.paused ? ' PAUSED' : '';
  const aiming = laser.on ? ' LASER' : '';
  const overrun = clock.overrun ? ' OVER BUDGET' : '';
  status.textContent = `update ${updates}, line pixels ${screen.linePixels}/${LINE_PIXEL_LIMIT}, `
    + `bytes cleared ${screen.bytesCleared}, objects ${asteroids.activeCount() + rockets.activeCount() + ore.activeCount() + 1}, ore ${carried()}, keys ${heldKeys() || '-'}${aiming}${paused}${overrun}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
