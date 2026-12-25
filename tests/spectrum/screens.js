// Draws a screen on the Spectrum and in JavaScript and compares them: shared by the Fuse tests of the
// building screen, the ships page and the map.
import assert from 'node:assert/strict';
import { runZ80 } from '../../tools/fuse/harness.js';
import { screenPosition } from '../../tools/fuse/dump.js';
import { recordsOf } from './game-records.js';
import { Game } from '../../js/game/game.js';
import { Random } from '../../js/game/random.js';
import { Input } from '../../js/game/input.js';
import { Screen } from '../../js/platform/screen.js';
import { STATE_CURRENT, STATE_CURSOR } from '../../js/game/structs.js';

// The modules a screen needs: every screen of words, with all four ships' outlines.
export const screens = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'game/input.asm', 'game/bcd.asm',
  'game/level.asm', 'game/random.asm', 'game/state.asm', 'platform/screen.asm', 'platform/line.asm',
  'platform/render.asm', 'platform/text.asm', 'platform/font.asm', 'platform/panel.asm',
  'platform/map.asm', 'platform/build.asm', 'platform/shop.asm', 'game/buildings.asm', 'game/shop.asm',
  'game/readout.asm', 'game/shiptype.asm', 'game/ship-tables.asm', 'platform/zonescreen.asm', 'platform/victory.asm', 'game/picture-tables.asm', 'platform/password.asm', 'game/password.asm',
  '../tests/spectrum/game-records.asm',
];

// What a screen reads of the game. Only these go in the test program, so that it has room for the
// screens' code and the ships' tables.
const NEEDED = ['state', 'stats', 'buildings', 'fleet', 'visit', 'password', 'zone', 'held'];

// A case which copies those records to where game-records.asm has them, and then runs `code`.
function screenCase(records, code) {
  const bytes = (name) => Array.from(records[name]).join(', ');
  const locals = NEEDED.map((name) => `from_${name}`).join(', ');
  const copies = NEEDED.map((name) => `        ld hl, from_${name}
        ld de, ${name}
        ld bc, ${records[name].length}
        ldir`).join('\n');
  const data = NEEDED.map((name) => `from_${name}:\n        DEFB ${bytes(name)}`).join('\n');
  return {
    code: `        LOCAL ${locals}, over
${copies}
        jp over
${data}
over:
        call screen_init
${code}`,
    data: NEEDED.reduce((sum, name) => sum + records[name].length, 0),
  };
}

// A game on one of the two screens, its records where game-records.asm has them. `change` may set up
// more of the game.
export function onScreen(state, buildings, cursor, change) {
  const generator = new Random();
  const game = new Game(generator);
  game.buildings.bytes.set(buildings.bytes);
  game.state.set8(STATE_CURRENT, state);
  game.state.set8(STATE_CURSOR, cursor);
  game.paid = 0x001234;
  change?.(game);
  return { game, records: recordsOf(game, generator, new Input()) };
}

// Draws with `code` on the Spectrum and `draw` in JavaScript, and compares the playfields. A screen
// with `whole` set fills all 24 rows, panel included; one with `third` set (0 to 2) compares only the
// eight character rows of that third of the screen, and not the colours.
export async function compareScreens(tries) {
  const cases = tries.flatMap(({ records, code, whole, third }) => {
    const base = screenCase(records, code);
    if (third !== undefined) return [{ ...base, result: [0xc000 + third * 0x800, 0x800] }];
    return [{ ...base, result: [0xc000, whole ? 6140 : 5120] },
      { ...base, result: [0xd800, whole ? 768 : 640] }];
  });
  const results = await runZ80(cases, { includes: screens, slowBlock: true });
  let next = 0;
  tries.forEach(({ name, game, draw, whole, third, skipRows = [] }) => {
    const expected = new Screen();
    draw(expected, game);
    const bitmap = results[next++];
    const colours = third === undefined ? results[next++] : undefined;
    const wrong = [];
    for (let offset = 0; offset < bitmap.length; offset++) {
      const { x, y } = screenPosition(offset + (third ?? 0) * 0x800);
      if (y >= 160 && !whole && third === undefined) continue;
      if (skipRows.includes(y >> 3)) continue;
      const want = expected.drawing.bitmap[(y << 5) | (x >> 3)];
      if (bitmap[offset] !== want) wrong.push({ x, y, got: bitmap[offset], want });
    }
    assert.deepEqual(wrong.slice(0, 8), [], `${name}: ${wrong.length} bytes differ`);
    if (colours) {
      assert.deepEqual([...colours], [...expected.drawing.attributes.slice(0, colours.length)],
        `${name}: colours`);
    }
  });
}
