// The rocket readout: figures on the ships screen and the next notch on the building screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { Random } from '../js/game/random.js';
import { Buildings } from '../js/game/buildings.js';
import { Fleet } from '../js/game/shiptype.js';
import { Stats } from '../js/game/stats.js';
import {
  FIGURE_SPEED, FIGURE_RANGE, FIGURE_BLAST, rocketBase, rocketTotal, rocketAdded, blastRadius, nextNotch,
} from '../js/game/readout.js';
import { BLAST_RADII } from '../js/game/tables.js';
import { Screen } from '../js/platform/screen.js';
import { drawBuildScreen, drawBuildValues } from '../js/platform/build.js';
import { FONT, FONT_FIRST } from '../js/platform/font.js';
import * as s from '../js/game/structs.js';
import { BUILD_FACTORY, SHIP_TYPES, ZONES } from '../js/game/constants.js';

// The munitions factory built to `levels` in all, spread over the zones, 3 levels at most in each.
function built(levels) {
  const buildings = new Buildings();
  buildings.reset();
  let left = levels;
  for (let zone = 0; zone < ZONES; zone++) {
    const here = Math.min(3, left);
    buildings.set8(s.BUILD_LEVELS + zone * 3 + BUILD_FACTORY, here);
    left -= here;
  }
  assert.equal(buildings.total(BUILD_FACTORY), levels);
  return buildings;
}

test('the figures shown are those of the rocket launched, for every ship and every level', () => {
  for (let levels = 0; levels <= 18; levels++) {
    for (let ship = 0; ship < SHIP_TYPES; ship++) {
      const game = new Game(new Random());
      game.buildings.set8(s.BUILD_LEVELS, 0);
      for (let zone = 0; zone < ZONES; zone++) {
        game.buildings.set8(s.BUILD_LEVELS + zone * 3 + BUILD_FACTORY, Math.min(3, Math.max(0, levels - zone * 3)));
      }
      game.fleet.own(ship);
      game.fleet.fly(ship);
      game.armRockets();
      const shown = [FIGURE_SPEED, FIGURE_RANGE, FIGURE_BLAST].map((f) => rocketTotal(game.buildings, ship, f));
      assert.deepEqual(shown, [game.fleet.rocketSpeed, game.fleet.rocketRange, game.fleet.blastSize],
        `ship ${ship}, ${levels} levels`);
    }
  }
});

test('base and added: the added part is what the factory gave, after the cap', () => {
  const none = built(0);
  for (let ship = 0; ship < SHIP_TYPES; ship++) {
    for (const f of [FIGURE_SPEED, FIGURE_RANGE, FIGURE_BLAST]) assert.equal(rocketAdded(none, ship, f), 0);
  }
  assert.deepEqual([0, 1, 2, 3].map((ship) => rocketBase(ship, FIGURE_SPEED)), [4, 4, 3, 6]);
  assert.deepEqual([0, 1, 2, 3].map((ship) => rocketBase(ship, FIGURE_RANGE)), [90, 90, 60, 127]);
  const top = built(18);
  assert.equal(rocketAdded(top, 0, FIGURE_SPEED), 2);
  assert.equal(rocketAdded(top, 3, FIGURE_SPEED), 1, 'the Fighter is capped at 7');
  assert.equal(rocketAdded(top, 3, FIGURE_RANGE), 0, 'and at 127');
  assert.equal(rocketAdded(top, 0, FIGURE_RANGE), 30);
  assert.equal(rocketAdded(top, 0, FIGURE_BLAST), 1);
  assert.equal(blastRadius(2) - blastRadius(1), 3);
  assert.equal(blastRadius(0), BLAST_RADII[0]);
});

test('the next notch: every third level, and nothing at the top', () => {
  const next = (levels) => [FIGURE_SPEED, FIGURE_RANGE, FIGURE_BLAST].map((f) => nextNotch(built(levels), f));
  assert.deepEqual(next(0), [0, 0, 0], 'level 1 gives nothing');
  assert.deepEqual(next(2), [1, 0, 0], 'level 3: speed');
  assert.deepEqual(next(3), [0, 0, 0]);
  assert.deepEqual(next(5), [1, 0, 0], 'level 6: speed');
  assert.deepEqual(next(8), [0, 10, 0], 'level 9: range 10');
  assert.deepEqual(next(11), [0, 10, 0], 'level 12: range 10 more');
  assert.deepEqual(next(14), [0, 10, 0], 'level 15');
  assert.deepEqual(next(17), [0, 0, 1], 'level 18: blast');
  assert.deepEqual(next(18), [0, 0, 0], 'none after the last');
});

const text = (screen, column, row, string) => [...string].every((ch, i) => {
  for (let line = 0; line < 8; line++) {
    const want = FONT[(ch.charCodeAt(0) - FONT_FIRST) * 8 + line];
    if (screen.drawing.bitmap[(row * 8 + line) * 32 + column + i] !== want) return false;
  }
  return true;
});

function shipsPage(levels, cursor) {
  const buildings = built(levels);
  buildings.set8(s.BUILD_PAGE, 1);
  const fleet = new Fleet();
  fleet.reset();
  const stats = new Stats();
  stats.reset();
  const screen = new Screen();
  screen.clearPanel();
  drawBuildScreen(screen, buildings);
  drawBuildValues(screen, buildings, cursor, fleet, stats);
  return screen;
}

test('the ships page: the rocket of the ship at the arrow, with what the factory added', () => {
  assert.ok(text(shipsPage(0, 0), 2, 17, 'SPD 4 RNG 90 BLAST 12'), 'the Scout, nothing built');
  assert.ok(text(shipsPage(0, 2), 2, 17, 'SPD 3 RNG 60 BLAST 9 '), 'the Tank');
  assert.ok(text(shipsPage(6, 0), 2, 17, 'SPD 4+2 RNG 90 BLAST 12'), 'two speed notches');
  assert.ok(text(shipsPage(18, 0), 2, 17, 'SPD 4+2 RNG 90+30 BLAST 12+3'), 'everything built');
  assert.ok(text(shipsPage(18, 3), 2, 17, 'SPD 6+1 RNG 127 BLAST 15+3'), 'the Fighter, capped');
  assert.ok(text(shipsPage(6, 4), 2, 17, 'SPD 4+2 RNG 90 BLAST 12'), 'on BACK: the ship flown (the Scout)');
});

test('the building page: the factory says what its next level adds', () => {
  const draw = (levels) => {
    const buildings = built(levels);
    buildings.set8(s.BUILD_ZONE, 5); // built from the first zone, so this one has the last levels
    const fleet = new Fleet();
    fleet.reset();
    const stats = new Stats();
    stats.reset();
    const screen = new Screen();
    screen.clearPanel();
    drawBuildScreen(screen, buildings);
    drawBuildValues(screen, buildings, 0, fleet, stats);
    return screen;
  };
  assert.ok(text(draw(0), 6, 16, '         '), 'nothing when the level gives no notch');
  assert.ok(text(draw(2), 6, 16, 'BONUS +1 SPEED'));
  assert.ok(text(draw(8), 6, 16, 'BONUS +10 RANGE'));
  assert.ok(text(draw(17), 6, 16, 'BONUS +1 BLAST'));
  assert.ok(text(draw(18), 6, 16, '         '), 'nothing on a finished factory');
});
