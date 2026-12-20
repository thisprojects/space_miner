// Runs in Fuse: npm run test:spectrum
//
// A zone's screen: each zone's picture and words, drawn on the Spectrum as in JavaScript, colours included.
import { test } from 'node:test';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { onScreen, compareScreens } from './screens.js';
import { Buildings } from '../../js/game/buildings.js';
import { STATE_MAP, STATE_BUILD } from '../../js/game/state.js';
import * as s from '../../js/game/structs.js';
import { ZONES, PAGE_ZONE, PAGE_WIN } from '../../js/game/constants.js';
import { drawZoneScreen } from '../../js/platform/zonescreen.js';
import { drawVictory } from '../../js/platform/victory.js';

const skip = fuseMissing;

function zoneScreen(name, zone, levels = 0) {
  const buildings = new Buildings();
  buildings.set8(s.BUILD_ZONE, zone);
  buildings.set8(s.BUILD_PAGE, PAGE_ZONE);
  for (let b = 0; b < 3; b++) buildings.set8(s.BUILD_LEVELS + zone * 3 + b, levels);
  return {
    name,
    ...onScreen(STATE_MAP, buildings, zone),
    code: '        call map_enter',
    whole: true, // it covers the status panel
    draw: (screen, game) => {
      screen.clearPanel();
      drawZoneScreen(screen, game.buildings);
    },
  };
}

test('every zone\'s screen looks as in JavaScript', { skip }, async () => {
  const tries = [];
  for (let zone = 0; zone < ZONES; zone++) tries.push(zoneScreen(`zone ${zone}`, zone));
  tries.push(zoneScreen('a complete zone', 2, 3));
  tries.push(zoneScreen('a zone with one building built', 4, 1));
  await compareScreens(tries);
});

test('the victory page looks as in JavaScript: words, totals, picture and colour', { skip }, async () => {
  const win = (name, owned, levels) => {
    const buildings = new Buildings();
    buildings.set8(s.BUILD_PAGE, PAGE_WIN);
    return {
      name,
      ...onScreen(STATE_BUILD, buildings, 0, (game) => {
        game.fleet.set8(s.FLEET_OWNED, owned);
        levels.forEach((level, i) => game.zone.set8(s.ZONE_LEVEL + i, level));
      }),
      code: '        call build_enter',
      whole: true,
      draw: (screen, game) => {
        screen.clearPanel();
        drawVictory(screen, game.fleet, game.zone);
      },
    };
  };
  await compareScreens([
    win('one ship, no levels', 0x01, [0, 0, 0, 0, 0, 0]),
    win('three ships', 0x0b, [0x01, 0x12, 0x09, 0x04, 0x03, 0x20]),
    win('all four, levels past 100', 0x0f, [0x18, 0x18, 0x18, 0x18, 0x18, 0x18]),
  ]);
});
