// Runs in Fuse: npm run test:spectrum
//
// A zone's screen: each zone's picture and words, drawn on the Spectrum as in JavaScript, colours included.
import { test } from 'node:test';
import { fuseMissing } from '../../tools/fuse/harness.js';
import { onScreen, compareScreens } from './screens.js';
import { Buildings } from '../../js/game/buildings.js';
import { STATE_MAP } from '../../js/game/state.js';
import * as s from '../../js/game/structs.js';
import { ZONES, PAGE_ZONE } from '../../js/game/constants.js';
import { drawZoneScreen } from '../../js/platform/zonescreen.js';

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
