// Entry point: sets up the screen and runs the 25 Hz loop.
import {
  SCREEN_WIDTH, SCREEN_HEIGHT, LINE_PIXEL_LIMIT, PAGE_ZONE, PAGE_WIN, TURRET_ARMOURED_ZONE,
} from './game/constants.js';
import { Random } from './game/random.js';
import { seedFromQuery } from './platform/seed.js';
import { cheatFromQuery, applyCheat } from './platform/cheat.js';
import { Clock } from './platform/clock.js';
import { Screen } from './platform/screen.js';
import { toRGBA } from './platform/pixels.js';
import { Keyboard, KEY_ACTIONS } from './platform/input.js';
import { Input } from './game/input.js';
import { Game, TITLE_ENTRY } from './game/game.js';
import {
  STATE_TITLE, STATE_PLAYING, STATE_RETURNING, STATE_MENU, STATE_OVER, STATE_TALLY, STATE_BUILD, STATE_MAP,
} from './game/state.js';
import { spawnAsteroid } from './game/asteroid.js';
import { placeTurret } from './game/turret.js';
import {
  STATE_CURSOR, HEARD_FLASH, HELD_FLAG, BUILD_CURSOR, BUILD_NOTICE, BUILD_PAGE, TURRET_FLAGS, TURRET_ARMOURED,
} from './game/structs.js';
import {
  drawShip, drawAsteroid, drawTarget, drawRocket, drawEnemyRocket, drawTurret, drawExplosion, drawOre, drawTitle,
  drawGameOver, drawGameOverCursor, drawMothership,
  drawMenuCursor, drawDebris,
} from './platform/render.js';
import { Panel } from './platform/panel.js';
import { drawTallyScreen, drawTallyNumbers } from './platform/tally.js';
import { drawBuildScreen, drawBuildValues } from './platform/build.js';
import { drawMap } from './platform/map.js';
import { drawZoneScreen } from './platform/zonescreen.js';
import { drawVictory } from './platform/victory.js';
import {
  drawTitleWords, drawTitleChoices, drawEntryWords, drawEntryValues,
} from './platform/password.js';
import { Sound } from './platform/sound.js';
import { EFFECT_TABLE } from './game/tables.js';
import { updateEvents } from './game/events.js';
import { TITLE_TUNE } from './game/tune.js';

const canvas = document.getElementById('screen');
canvas.width = SCREEN_WIDTH;
canvas.height = SCREEN_HEIGHT;

// Without ?seed= each load is different. The seed is shown so a game can be repeated.
const seed = seedFromQuery(location.search, Date.now() & 0xffff);
const random = new Random();
random.seed(seed);
const cheat = cheatFromQuery(location.search);
document.getElementById('seed').textContent = `seed ${seed}${cheat ? ' CHEAT' : ''}`;

const screen = new Screen();
const context = canvas.getContext('2d');
const image = context.createImageData(SCREEN_WIDTH, SCREEN_HEIGHT);

function show() {
  toRGBA(screen.shown, image.data);
  context.putImageData(image, 0, 0);
}

// Temporary scenery: fixed stars.
const stars = Array.from({ length: 40 }, () => [random.next16() & 0xff, random.next16() & 0x7f]);

const panel = new Panel();
panel.reset(screen);
const game = new Game(random);

// Temporary: O adds five more asteroids, which goes over budget, and O again removes them.
const EXTRA_POSITIONS = [[216, 130], [128, 20], [128, 140], [20, 80], [236, 80]];
let extras = [];

function toggleExtras() {
  if (game.state.current !== STATE_PLAYING) return;
  if (extras.length) {
    extras.forEach((asteroid) => game.asteroids.free(asteroid));
    extras = [];
  } else {
    extras = EXTRA_POSITIONS.map(([x, y]) => spawnAsteroid(game.asteroids, random, x, y))
      .filter(Boolean); // the pool may fill
  }
}

// Temporary, until zones place them: T puts a turret in the next of two places, up to the two.
const TURRET_PLACES = [[38, 32], [214, 128]];
let turretPlace = 0;

function addTurret() {
  if (game.state.current !== STATE_PLAYING) return;
  const [x, y] = TURRET_PLACES[turretPlace];
  const turret = placeTurret(game.turrets, x, y);
  if (!turret) return;
  turretPlace ^= 1;
  // Armoured in the zones whose own turrets are.
  if (game.buildings.zone >= TURRET_ARMOURED_ZONE) turret.set8(TURRET_FLAGS, turret.u8(TURRET_FLAGS) | TURRET_ARMOURED);
}

// The state each buffer last drew, so that a new screen starts from a clear playfield.
const drawnState = [-1, -1];
const drawnDetail = [-1, -1]; // what else each buffer last drew: see screenDetail

// What makes a screen need drawing whole again while it stays open: the map's frame moving, or
// a building going up, which changes its graphic.
function screenDetail(state) {
  const { buildings } = game;
  if (state === STATE_MAP) return buildings.u8(BUILD_CURSOR) + (buildings.u8(BUILD_PAGE) << 4); // the zone's screen too
  if (state === STATE_TITLE) return game.state.u8(STATE_CURSOR) === TITLE_ENTRY ? 1 : 0;
  if (state !== STATE_BUILD) return 0;
  const { zone } = buildings;
  // The notice replaces the table, so it counts too (the levels add up to 9 at most).
  return buildings.level(zone, 0) + buildings.level(zone, 1) + buildings.level(zone, 2)
    + (buildings.u8(BUILD_NOTICE) << 4) + (buildings.u8(BUILD_PAGE) << 8);
}

// The countdown, the building screen and the map fill all 24 rows, so the status panel is hidden.
const coversPanel = (state) => state === STATE_TALLY || state === STATE_BUILD || state === STATE_MAP;

function drawStars() {
  for (const [x, y] of stars) screen.plot(x, y);
}

// Erase everything before drawing anything, so overlapping objects stay whole.
function drawPlay() {
  const {
    ship, laser, asteroids, rockets, explosions, ore, debris,
  } = game;
  screen.erase();
  drawStars(); // redrawn, as erasing may clear them
  for (let i = 0; i < game.turrets.count; i++) {
    if (game.turrets.records[i].active) drawTurret(screen, game.turrets.records[i]);
  }
  for (let i = 0; i < asteroids.count; i++) {
    if (asteroids.records[i].active) drawAsteroid(screen, asteroids.records[i]);
  }
  for (let i = 0; i < ore.count; i++) {
    if (ore.records[i].active) drawOre(screen, ore.records[i]);
  }
  if (ship.active) drawShip(screen, ship);
  drawDebris(screen, debris);
  for (let i = 0; i < rockets.count; i++) {
    if (rockets.records[i].active) drawRocket(screen, rockets.records[i]);
  }
  for (let i = 0; i < game.enemyRockets.count; i++) {
    if (game.enemyRockets.records[i].active) drawEnemyRocket(screen, game.enemyRockets.records[i]);
  }
  if (ship.active) drawTarget(screen, laser, explosions.activeCount() === 0, game.fleet.blastSize);
  for (let i = 0; i < explosions.count; i++) {
    if (explosions.records[i].active) drawExplosion(screen, explosions.records[i]);
  }
}

function draw() {
  const state = game.state.current;
  const was = drawnState[screen.drawing.index];
  const detail = screenDetail(state);
  const changed = was !== state || drawnDetail[screen.drawing.index] !== detail;
  drawnState[screen.drawing.index] = state;
  drawnDetail[screen.drawing.index] = detail;
  if (changed) {
    screen.clearPlayfield();
    extras = []; // a new game reuses their records
    if (coversPanel(was)) {
      screen.clearPanel();
      panel.frame(screen);
    }
    if (coversPanel(state)) screen.clearPanel();
    if (state === STATE_TALLY) {
      drawTallyScreen(screen);
    } else if (state !== STATE_BUILD && state !== STATE_MAP) { // stars would be read as dots
      drawStars();
    }
    if (state === STATE_TITLE) {
      if (game.state.u8(STATE_CURSOR) === TITLE_ENTRY) {
        drawEntryWords(screen);
      } else {
        drawTitle(screen);
        drawTitleWords(screen);
      }
    }
    if (state === STATE_MENU) {
      drawMothership(screen, game.stats, game.paid, game.bonusPaid, game.buildings);
    }
    if (state === STATE_BUILD) {
      drawBuildScreen(screen, game.buildings, game.password);
      if (game.buildings.u8(BUILD_PAGE) === PAGE_WIN) drawVictory(screen, game.fleet, game.zone);
    }
    if (state === STATE_MAP) {
      screen.clearPanel(); // the zone's screen and the map write different words in it
      if (game.buildings.u8(BUILD_PAGE) === PAGE_ZONE) drawZoneScreen(screen, game.buildings);
      else drawMap(screen, game.buildings);
    }
    if (state === STATE_OVER) drawGameOver(screen, game.held.u8(HELD_FLAG) !== 0);
  }
  if (state === STATE_PLAYING || state === STATE_RETURNING) drawPlay();
  if (state === STATE_TITLE) {
    if (game.state.u8(STATE_CURSOR) === TITLE_ENTRY) drawEntryValues(screen, game.password);
    else drawTitleChoices(screen, game.state.u8(STATE_CURSOR));
  }
  if (state === STATE_MENU) drawMenuCursor(screen, game.state.u8(STATE_CURSOR));
  if (state === STATE_OVER && game.held.u8(HELD_FLAG) !== 0) drawGameOverCursor(screen, game.state.u8(STATE_CURSOR));
  if (state === STATE_BUILD) drawBuildValues(screen, game.buildings, game.state.u8(STATE_CURSOR), game.fleet, game.stats);
  if (state === STATE_TALLY) drawTallyNumbers(screen, game.tally);
  else if (state !== STATE_BUILD && state !== STATE_MAP) panel.update(screen, game.stats, game.cargo, game.heard.u8(HEARD_FLASH), game.tough.state !== 0);
}

const keyboard = new Keyboard();
const input = new Input();
let updates = 0;

const FRAME_MS = 20; // a PAL frame

function musicFrame() {
  if (game.state.current !== STATE_TITLE) return; // the game has started since
  game.music.tick(TITLE_TUNE);
  sound.sendRegisters(game.music.regs);
}

// One game update. Returns true if it went over budget.
function update() {
  updates++;
  keyboard.read(input);
  const onTitle = game.state.current === STATE_TITLE;
  game.update(input);
  if (cheat && onTitle && game.state.current !== STATE_TITLE) applyCheat(game); // a new game
  updateEvents(game.heard, game.effects, EFFECT_TABLE, game);
  game.effects.update(EFFECT_TABLE);
  if (game.state.current === STATE_TITLE) {
    musicFrame(); // the tune runs at 50 Hz: two frames to an update
    setTimeout(musicFrame, FRAME_MS);
  } else {
    game.music.stop();
    sound.sendRegisters(game.effects.regs);
  }
  screen.resetCounts();
  draw();
  screen.swap();
  show();
  return screen.overBudget();
}

const clock = new Clock(update);
const sound = new Sound(); // nothing plays yet: effects and music come later
const status = document.getElementById('status');

// Game keys go to the keyboard. P, full stop, O and T are development keys.
addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return; // leave browser shortcuts alone
  sound.resume(); // browsers start audio only after a key press
  if (keyboard.keyDown(event.code)) {
    event.preventDefault(); // Space would scroll the page
    return;
  }
  if (event.repeat) return;
  if (event.code === 'KeyP') clock.togglePause();
  if (event.code === 'Period') clock.step();
  if (event.code === 'KeyO') toggleExtras();
  if (event.code === 'KeyT') addTurret();
  if (event.code === 'KeyX') sound.toggleMute();
});

addEventListener('keyup', (event) => keyboard.keyUp(event.code));
addEventListener('blur', () => keyboard.releaseAll());

// The keys behind the actions held in the last update, to show that input is arriving.
const heldKeys = () => Object.entries(KEY_ACTIONS)
  .filter(([, action]) => input.isHeld(action))
  .map(([code]) => code.replace('Key', ''))
  .join(' ');

const objects = () => game.asteroids.activeCount() + game.rockets.activeCount() + game.enemyRockets.activeCount()
  + game.ore.activeCount() + game.turrets.activeCount() + (game.ship.active ? 1 : 0);

function frame(now) {
  clock.tick(now);
  const paused = clock.paused ? ' PAUSED' : '';
  const aiming = game.laser.on ? ' LASER' : '';
  const overrun = clock.overrun ? ' OVER BUDGET' : '';
  status.textContent = `update ${updates}, line pixels ${screen.linePixels}/${LINE_PIXEL_LIMIT}, `
    + `bytes cleared ${screen.bytesCleared}, objects ${objects()}, keys ${heldKeys() || '-'}${aiming}${paused}${overrun}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
