// Entry point: sets up the screen and runs the 25 Hz loop.
import { SCREEN_WIDTH, SCREEN_HEIGHT } from './game/constants.js';
import { Random } from './game/random.js';
import { seedFromQuery } from './platform/seed.js';
import { Clock } from './platform/clock.js';

const canvas = document.getElementById('screen');
canvas.width = SCREEN_WIDTH;
canvas.height = SCREEN_HEIGHT;

// Without ?seed= each load is different. The seed is shown so a game can be repeated.
const seed = seedFromQuery(location.search, Date.now() & 0xffff);
const random = new Random();
random.seed(seed);
document.getElementById('seed').textContent = `seed ${seed}`;

let updates = 0;

// One game update. Returns true if it went over budget; nothing is counted yet.
function update() {
  updates++;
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
