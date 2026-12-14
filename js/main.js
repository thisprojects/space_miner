// Entry point. The 25 Hz loop is added by intent/foundation/game-loop.md.
import { SCREEN_WIDTH, SCREEN_HEIGHT } from './game/constants.js';

const canvas = document.getElementById('screen');
canvas.width = SCREEN_WIDTH;
canvas.height = SCREEN_HEIGHT;
