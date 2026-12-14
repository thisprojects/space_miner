// Entry point. The 25 Hz loop is added by intent/foundation/game-loop.md.
import { SCREEN_WIDTH, SCREEN_HEIGHT } from './game/constants.js';
import { Random } from './game/random.js';
import { seedFromQuery } from './platform/seed.js';

const canvas = document.getElementById('screen');
canvas.width = SCREEN_WIDTH;
canvas.height = SCREEN_HEIGHT;

// Without ?seed= each load is different. The seed is shown so a game can be repeated.
const seed = seedFromQuery(location.search, Date.now() & 0xffff);
const random = new Random();
random.seed(seed);
document.getElementById('seed').textContent = `seed ${seed}`;
