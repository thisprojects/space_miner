// Times whole scenes, drawn and erased, in Fuse: npm run test:spectrum
// The scenes are built from a fixed seed with the game's own code, so they are repeatable.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runZ80, fuseMissing } from '../../tools/fuse/harness.js';
import { screenPosition } from '../../tools/fuse/dump.js';
import { createAsteroids, spawnAsteroid, updateAsteroids } from '../../js/game/asteroid.js';
import { Ship } from '../../js/game/ship.js';
import { Random } from '../../js/game/random.js';
import { AST_MASK, SHIP_ANGLE } from '../../js/game/structs.js';
import { ASTEROID_SHAPE } from '../../js/game/tables.js';
import { Screen } from '../../js/platform/screen.js';
import { drawAsteroid, drawShip } from '../../js/platform/render.js';

const skip = fuseMissing;
const FRAME_T_STATES = 70908;
const SCENES = 8; // different angles and positions, so that one lucky layout does not count
const REPEATS = 6;
const includes = ['game/constants.asm', 'platform/screen.asm', 'platform/line.asm',
  'game/tables.asm'];
const PLACES = [[40, 30], [216, 30], [40, 130], [216, 130], [128, 30], [128, 130],
  [40, 80], [216, 80]];

// `count` asteroids with the quarters in `mask`, and the ship, at SCENES moments.
function build({ count, mask, ore }) {
  const random = new Random();
  random.seed(1234);
  const asteroids = createAsteroids();
  for (let i = 0; i < count; i++) {
    spawnAsteroid(asteroids, random, ...PLACES[i]).set8(AST_MASK, mask);
  }
  const ship = new Ship();
  ship.reset();
  return Array.from({ length: SCENES }, (_, scene) => {
    for (let i = 0; i < 9; i++) updateAsteroids(asteroids);
    ship.set8(SHIP_ANGLE, (scene * 5) & 31);
    const screen = new Screen();
    const objects = [];
    for (const asteroid of asteroids.records.filter((record) => record.active)) {
      drawAsteroid(screen, asteroid);
      const shapes = [];
      for (let position = 0; position < 4; position++) {
        if (!(mask & (1 << position))) continue;
        const entry = asteroid.outline(position) * 32 + ((asteroid.angle + position * 8) & 31);
        shapes.push({ at: `ASTEROID_SHAPE + ${entry * 6}`, count: 3 });
        // Cut edges, as two vertex shapes from the centre.
        for (const [neighbour, vertex] of [[position + 3, 0], [position + 1, 2]]) {
          if (mask & (1 << (neighbour & 3))) continue;
          const at = (entry * 3 + vertex) * 2;
          shapes.push({ cut: [ASTEROID_SHAPE[at], ASTEROID_SHAPE[at + 1]], count: 2 });
        }
      }
      objects.push({ x: asteroid.x, y: asteroid.y, radius: 16, shapes });
    }
    drawShip(screen, ship);
    objects.push({
      x: ship.x,
      y: ship.y,
      radius: 10,
      shapes: [{ at: `SHIP_SHAPE + ${ship.angle * 10}`, count: 5 }],
    });
    // Ore dots are not written in Z80 yet: here a piece costs only its erase box.
    for (let i = 0; i < ore; i++) {
      objects.push({ x: 20 + i * 29, y: 56, radius: 2, shapes: [] });
    }
    return { screen, objects, pixels: screen.linePixels };
  });
}

// Each object is x, y, radius, shape count, then (address, vertex count) for each shape.
function sceneData(scenes, drawLines) {
  const cuts = [];
  const lines = scenes.map(({ objects }, index) => {
    const rows = objects.map(({ x, y, radius, shapes }) => {
      const list = drawLines ? shapes : [];
      const entries = list.map(({ at, cut, count }) => {
        let address = at;
        if (cut) {
          address = `cut_${cuts.length}`;
          cuts.push(`${address}: DEFB 0, 0, ${cut[0]}, ${cut[1]}`);
        }
        return `\n        DEFW ${address}\n        DEFB ${count}`;
      });
      return `        DEFB ${x}, ${y}, ${radius}, ${list.length}${entries.join('')}`;
    });
    return `scene_${index}:\n${rows.join('\n')}\n        DEFB 0, 0, 0`;
  });
  return [...lines, ...cuts,
    `scene_list: DEFW ${scenes.map((_, i) => `scene_${i}`).join(', ')}`].join('\n');
}

// The Z80 to erase the last scene and draw the one at HL.
const DRAW = `
draw_scene:
        push hl
        call screen_erase
        pop hl
object:
        ld e, (hl)
        inc hl
        ld d, (hl)
        inc hl
        ld a, (hl)                      ; radius: 0 ends the scene
        or a
        ret z
        inc hl
        ld b, (hl)                      ; shapes
        inc hl
        push bc
        push de
        push hl
        call screen_add_box
        pop hl
        pop de
        pop bc
shape:
        ld a, b
        or a
        jr z, object
        push bc
        push de
        ld c, (hl)
        inc hl
        ld b, (hl)
        inc hl
        ld a, (hl)                      ; vertices
        inc hl
        push hl
        ld h, b
        ld l, c
        ld b, a
        call line_shape
        pop hl
        pop de
        pop bc
        dec b
        jr shape`;

// Draws every scene REPEATS times and returns the number of frames taken.
const timing = (data) => ({
  code: `        LOCAL again, next, over
        call screen_init
        halt
        ld a, (screen_ticks)
        ld (H_SCRATCH), a
        ld a, ${REPEATS}
again:  push af
        ld ix, scene_list
        ld b, ${SCENES}
next:   push bc
        push ix
        ld l, (ix+0)
        ld h, (ix+1)
        call draw_scene
        pop ix
        inc ix
        inc ix
        pop bc
        djnz next
        pop af
        dec a
        jr nz, again
        ld a, (screen_ticks)
        ld hl, H_SCRATCH
        sub (hl)
        ld (hl), a
        jp over
${DRAW}
${data}
over:`,
  result: ['H_SCRATCH', 1],
});

const run = async (testCase) => (await runZ80([testCase], { includes }))[0];
const perUpdate = ([frames]) => (frames * FRAME_T_STATES) / (SCENES * REPEATS);

test('the timed scene is the game\'s own picture', { skip }, async () => {
  const scenes = build({ count: 4, mask: 0x07, ore: 0 });
  const bytes = await run({
    code: `        LOCAL over
        call screen_init
        ld hl, scene_0
        call draw_scene
        jp over
${DRAW}
${sceneData(scenes.slice(0, 1), true)}
over:`,
    result: [0xc000, 6140],
  });
  const wrong = [...bytes].filter((value, offset) => {
    const { x, y } = screenPosition(offset);
    return value !== scenes[0].screen.drawing.bitmap[(y << 5) | (x >> 3)];
  });
  assert.equal(wrong.length, 0);
});

test('T-states to draw and erase whole scenes', { skip }, async (t) => {
  const scenarios = [
    ['2 whole asteroids, 8 ore', { count: 2, mask: 0x0f, ore: 8 }],
    ['3 whole asteroids', { count: 3, mask: 0x0f, ore: 0 }],
    ['3 whole asteroids, 8 ore', { count: 3, mask: 0x0f, ore: 8 }],
    ['3 three-quarter asteroids, 8 ore', { count: 3, mask: 0x07, ore: 8 }],
    ['6 single quarters, 8 ore', { count: 6, mask: 0x01, ore: 8 }],
    ['4 whole asteroids, 8 ore', { count: 4, mask: 0x0f, ore: 8 }],
  ];
  for (const [name, options] of scenarios) {
    const scenes = build(options);
    const total = perUpdate(await run(timing(sceneData(scenes, true))));
    const erasing = perUpdate(await run(timing(sceneData(scenes, false))));
    const pixels = scenes.reduce((sum, scene) => sum + scene.pixels, 0) / SCENES;
    t.diagnostic(`${name}: ${Math.round(pixels)} pixels, ${Math.round(total / 1000)}k T-states `
      + `(erasing ${Math.round(erasing / 1000)}k, lines ${Math.round((total - erasing) / pixels)} `
      + `per pixel), ${Math.round((total / (2 * FRAME_T_STATES)) * 100)}% of an update`);
    assert.ok(total > erasing);
  }
});
