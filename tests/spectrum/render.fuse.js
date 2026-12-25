// Runs in Fuse: npm run test:spectrum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runZ80, fuseMissing } from '../../tools/fuse/harness.js';
import { screenPosition } from '../../tools/fuse/dump.js';
import { Screen } from '../../js/platform/screen.js';
import { drawShip, drawAsteroid, drawEnemyRocket, drawTurret } from '../../js/platform/render.js';
import { EnemyRocket } from '../../js/game/enemyrocket.js';
import { Turret, createTurrets, placeTurret } from '../../js/game/turret.js';
import { Ship } from '../../js/game/ship.js';
import { Asteroid } from '../../js/game/asteroid.js';
import * as s from '../../js/game/structs.js';
import { SHIP_OUTLINES, SHIP_SHAPE } from '../../js/game/tables.js';
import { SHIP_OUTLINE_SIZE } from '../../js/game/constants.js';

const skip = fuseMissing;
const includes = [
  'game/constants.asm', 'game/structs.asm', 'game/tables.asm', 'platform/screen.asm',
  'platform/line.asm', 'platform/render.asm', 'platform/text.asm', 'platform/font.asm', '../tests/spectrum/held.asm',
];
const FRAME_T_STATES = 70908;

function ship(x, y, angle) {
  const record = new Ship();
  record.reset();
  record.set16(s.SHIP_X, (x << 8) | 0x80); // the fraction is not drawn
  record.set16(s.SHIP_Y, (y << 8) | 0x80);
  record.set8(s.SHIP_ANGLE, angle);
  return { kind: 'ship', bytes: record.bytes };
}

function asteroid(x, y, angle, mask, outlines) {
  const record = new Asteroid(new Uint8Array(s.AST_SIZE), 0);
  record.set16(s.AST_X, (x << 8) | 0x80);
  record.set16(s.AST_Y, (y << 8) | 0x80);
  record.set8(s.AST_ANGLE, angle);
  record.set8(s.AST_MASK, mask);
  record.set8(s.AST_OUTLINES, outlines);
  return { kind: 'asteroid', bytes: record.bytes };
}

// Heading `angle`, its velocity set for it; `exploded` for the flash.
function enemyRocket(x, y, angle, exploded = false) {
  const record = new EnemyRocket(new Uint8Array(s.ENEMY_ROCKET_SIZE), 0);
  record.set8(s.ENEMY_ROCKET_FLAGS, exploded ? 5 : 1);
  record.set16(s.ENEMY_ROCKET_X, (x << 8) | 0x80);
  record.set16(s.ENEMY_ROCKET_Y, (y << 8) | 0x80);
  record.head(angle);
  return { kind: 'enemy_rocket', bytes: record.bytes };
}

function turret(x, y, barrel, armoured = false) {
  const record = placeTurret(createTurrets(), x, y);
  if (armoured) record.set8(s.TURRET_FLAGS, record.u8(s.TURRET_FLAGS) | s.TURRET_ARMOURED);
  record.set8(s.TURRET_BARREL, barrel);
  return { kind: 'turret', bytes: Uint8Array.from(record.bytes.subarray(0, s.TURRET_SIZE)) };
}

const call = (objects) => objects.map((object, i) => `
        LOCAL over${i}, data${i}
        jp over${i}
data${i}: DEFB ${Array.from(object.bytes).join(', ')}
over${i}:
        ld ix, data${i}
        call render_${object.kind}`).join('');

function draw(screen, objects) {
  for (const { kind, bytes } of objects) {
    if (kind === 'ship') drawShip(screen, new Ship(bytes, 0));
    else if (kind === 'turret') drawTurret(screen, new Turret(bytes, 0));
    else if (kind === 'enemy_rocket') drawEnemyRocket(screen, new EnemyRocket(bytes, 0));
    else drawAsteroid(screen, new Asteroid(bytes, 0));
  }
}

function compareScreen(bytes, expected, name) {
  const wrong = [];
  for (let offset = 0; offset < bytes.length; offset++) {
    const { x, y } = screenPosition(offset);
    const want = expected.drawing.bitmap[(y << 5) | (x >> 3)];
    if (bytes[offset] !== want) wrong.push({ x, y, got: bytes[offset], want });
  }
  assert.deepEqual(wrong.slice(0, 8), [], `${name}: ${wrong.length} bytes differ`);
}

async function compare(screens) {
  const results = await runZ80(screens.map((objects) => ({
    code: `        call screen_init${call(objects)}`,
    result: [0xc000, 6140],
  })), { includes });
  results.forEach((bytes, i) => {
    const expected = new Screen();
    draw(expected, screens[i]);
    compareScreen(bytes, expected, `screen ${i}`);
  });
}

// 28 places on a screen where objects do not touch.
const place = (i) => [(i % 7) * 36 + 18, Math.floor(i / 7) * 40 + 20];

test('an enemy rocket matches JavaScript at every angle, and as a flash, also across the edges', { skip }, async () => {
  const rockets = Array.from({ length: 32 }, (_, angle) => (
    enemyRocket((angle % 8) * 32 + 16, Math.floor(angle / 8) * 40 + 20, angle)));
  const flashes = Array.from({ length: 8 }, (_, i) => enemyRocket(i * 32 + 16, 70, i, true));
  const edges = [[0, 0], [255, 159], [0, 159], [255, 0], [128, 0], [128, 159]].flatMap(([x, y], i) => (
    [enemyRocket(x, y, i * 5), enemyRocket(x, y, i * 5 + 3, true)]));
  // Edges apart, so that no two overlap: one screen each.
  await compare([rockets, flashes, ...edges.map((one) => [one])]);
});

test('a turret matches JavaScript with its barrel in each quarter, also across the edges', { skip }, async () => {
  const four = [0, 1, 2, 3].map((barrel) => turret(barrel * 60 + 30, 80, barrel));
  const edges = [[0, 0], [255, 159], [128, 0], [2, 157]].map(([x, y], i) => turret(x, y, i));
  await compare([four, ...edges.map((one) => [one])]);
});

test('an armoured turret matches JavaScript, beside a plain one', { skip }, async () => {
  await compare([[turret(38, 40, 0, true), turret(102, 40, 1), turret(166, 120, 2, true)], [turret(246, 153, 3, true)]]);
});

test('the ship matches JavaScript at every angle', { skip }, async () => {
  const ships = Array.from({ length: 32 }, (_, angle) => (
    ship((angle % 8) * 32 + 16, Math.floor(angle / 8) * 40 + 20, angle)));
  await compare([ships]);
});

// Each ship's own outline (the Tank repeats its last point), loaded over SHIP_SHAPE as a ship change does.
test('every ship matches JavaScript at every angle', { skip }, async () => {
  const kept = Uint8Array.from(SHIP_SHAPE);
  const ships = Array.from({ length: 32 }, (_, angle) => (
    ship((angle % 8) * 32 + 16, Math.floor(angle / 8) * 40 + 20, angle)));
  const outline = (type) => SHIP_OUTLINES.subarray(type * SHIP_OUTLINE_SIZE, (type + 1) * SHIP_OUTLINE_SIZE);
  const cases = [1, 2, 3].map((type) => ({
    code: `        LOCAL data, over
        jp over
data:   DEFB ${Array.from(outline(type), (byte) => byte & 0xff).join(', ')}
over:   ld hl, data
        ld de, SHIP_SHAPE
        ld bc, ${SHIP_OUTLINE_SIZE}
        ldir
        call screen_init${call(ships)}`,
    result: [0xc000, 6140],
  }));
  const results = await runZ80(cases, { includes });
  try {
    results.forEach((bytes, i) => {
      SHIP_SHAPE.set(outline(i + 1));
      const expected = new Screen();
      draw(expected, ships);
      compareScreen(bytes, expected, `ship type ${i + 1}`);
    });
  } finally {
    SHIP_SHAPE.set(kept);
  }
});

test('every quarter mask at every angle matches JavaScript', { skip }, async () => {
  const all = [];
  for (let mask = 1; mask <= 15; mask++) {
    for (let angle = 0; angle < 32; angle++) {
      // Outlines that change, so that each is used in each position and angle.
      all.push([angle, mask, (angle * 0x1b + mask * 0x47) & 0xff]);
    }
  }
  const screens = [];
  for (let first = 0; first < all.length; first += 28) {
    screens.push(all.slice(first, first + 28).map((each, i) => asteroid(...place(i), ...each)));
  }
  await compare(screens);
});

// Across each edge and in the corners.
const EDGES = [[0, 0], [255, 159], [128, 0], [128, 159], [0, 80], [255, 80], [250, 4], [4, 154]];

test('the ship and asteroids wrap at the edges as in JavaScript', { skip }, async () => {
  await compare([
    EDGES.map(([x, y], i) => ship(x, y, (i * 5) & 31)),
    EDGES.map(([x, y], i) => asteroid(x, y, i * 3, 0x0f, 0xe4)),
    EDGES.map(([x, y], i) => asteroid(x, y, (i * 7 + 1) & 31, [1, 5, 10, 7, 14, 3, 12, 9][i], 0x1b)),
  ]);
});

// Fill the screen, draw, erase: only a box in the right place clears the same pixels.
test('each object notes one box, where JavaScript notes it', { skip }, async () => {
  const objects = [ship(40, 40, 3), asteroid(128, 80, 5, 0x0f, 0), asteroid(250, 155, 9, 1, 0)];
  const [filled, boxes] = await runZ80([{
    code: `        call screen_init
        ld hl, 0xC000
        ld de, 0xC001
        ld bc, 0x17FF
        ld (hl), 0xFF
        ldir${call(objects)}
        call screen_erase`,
    result: [0xc000, 6140],
  }, {
    code: `        call screen_init${call(objects)}
        ld a, (box_list_C0)
        ld (H_SCRATCH), a`,
    result: ['H_SCRATCH', 1],
  }], { includes });
  const expected = new Screen();
  expected.drawing.bitmap.fill(0xff);
  draw(expected, objects);
  expected.erase();
  compareScreen(filled, expected, 'erased');
  assert.deepEqual([...boxes], [objects.length]);
});

// Timed with the frame counter, contention included: each is drawn and noted 256 times.
test('T-states to draw each object', { skip }, async (t) => {
  const timed = [
    ['ship', ship(128, 80, 3)],
    ['whole asteroid', asteroid(128, 80, 3, 0x0f, 0xe4)],
    ['three quarters', asteroid(128, 80, 3, 0x07, 0xe4)],
    ['one quarter', asteroid(128, 80, 3, 0x01, 0xe4)],
    ['enemy rocket', enemyRocket(128, 80, 3)],
    ['enemy rocket flash', enemyRocket(128, 80, 3, true)],
    ['turret', turret(128, 80, 1)],
  ];
  const results = await runZ80(timed.map(([, object]) => ({
    code: `        LOCAL again, over, data
        jp over
data:   DEFB ${Array.from(object.bytes).join(', ')}
over:
        call screen_init
        halt
        ld a, (screen_ticks)
        ld (H_SCRATCH), a
        ld b, 0
again:  push bc
        ld a, 0                         ; keep the box list from filling
        ld (box_list_C0), a
        ld ix, data
        call render_${object.kind}
        pop bc
        djnz again
        ld a, (screen_ticks)
        ld hl, H_SCRATCH
        sub (hl)
        ld (hl), a`,
    result: ['H_SCRATCH', 1],
  })), { includes });
  results.forEach(([frames], i) => {
    const each = (frames * FRAME_T_STATES) / 256;
    t.diagnostic(`${timed[i][0]}: ${frames} frames, about ${each.toFixed(0)} T-states`);
    assert.ok(frames > 0 && each < 30000, `${timed[i][0]}: ${each}`);
  });
});
