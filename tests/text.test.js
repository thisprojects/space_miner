import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GLYPHS, OUTPUTS } from '../tools/font.js';
import { FONT, FONT_FIRST, FONT_LAST } from '../js/platform/font.js';
import { drawChar, drawText, drawNumber } from '../js/platform/text.js';
import { Screen } from '../js/platform/screen.js';

const cell = (screen, column, row) =>
  Array.from({ length: 8 }, (_, line) => screen.drawing.bitmap[(row * 8 + line) * 32 + column]);
const glyph = (character) => {
  const at = (character.charCodeAt(0) - FONT_FIRST) * 8;
  return [...FONT.slice(at, at + 8)];
};
const read = (screen, column, row, length) => Array.from({ length }, (_, i) => {
  const bytes = String(cell(screen, column + i, row));
  return Object.keys(GLYPHS).find((character) => String(glyph(character)) === bytes) ?? ' ';
}).join('');

test('committed font files match the generator', () => {
  for (const { path, render } of OUTPUTS) {
    const url = new URL(path, new URL('../tools/', import.meta.url));
    assert.equal(readFileSync(url, 'utf8'), render(), `${path}: run node tools/font.js`);
  }
});

test('the font covers space to Z, and every glyph is different', () => {
  assert.equal(FONT.length, (FONT_LAST - FONT_FIRST + 1) * 8);
  const supported = Object.keys(GLYPHS);
  for (const character of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') {
    assert.ok(supported.includes(character), character);
  }
  assert.equal(new Set(supported.map((c) => String(glyph(c)))).size, supported.length);
  assert.ok(supported.every((c) => glyph(c).some((byte) => byte)));
});

test('a known glyph has the expected bytes', () => {
  assert.deepEqual(glyph('A'), [0x38, 0x44, 0x44, 0x7c, 0x44, 0x44, 0x44, 0]);
});

test('every supported character draws at any cell, and only there', () => {
  const characters = Object.keys(GLYPHS);
  characters.forEach((character, i) => {
    const [column, row] = [(i * 7) & 31, i % 24];
    const screen = new Screen();
    drawChar(screen, column, row, character.charCodeAt(0));
    assert.deepEqual(cell(screen, column, row), glyph(character));
    const set = (bytes) => bytes.filter((byte) => byte).length;
    assert.equal(set([...screen.drawing.bitmap]), set(glyph(character)));
  });
});

test('a cell is replaced, unknown characters show ?, and cells off screen are ignored', () => {
  const screen = new Screen();
  drawText(screen, 0, 0, 'W');
  drawText(screen, 0, 0, ' ');
  assert.ok(screen.drawing.bitmap.every((byte) => byte === 0));
  drawText(screen, 0, 0, 'a');
  assert.deepEqual(cell(screen, 0, 0), glyph('?'));
  drawText(screen, 30, 23, 'ABC');
  assert.equal(read(screen, 30, 23, 2), 'AB');
  drawChar(screen, 0, 24, 65);
  drawChar(screen, -1, 5, 65);
  assert.ok(screen.drawing.bitmap.slice(5 * 8 * 32, 6 * 8 * 32).every((byte) => byte === 0));
});

test('numbers show BCD digits with leading zeros', () => {
  for (const [digits, places, shown] of [[0, 4, '0000'], [0x0042, 4, '0042'],
    [0x9999, 4, '9999'], [0x0307, 3, '307'], [0x0005, 1, '5']]) {
    const screen = new Screen();
    drawNumber(screen, 3, 2, digits, places);
    assert.equal(read(screen, 3, 2, places), shown);
  }
});

test('text adds no line pixels', () => {
  const screen = new Screen();
  drawText(screen, 0, 20, 'SPACE MINER');
  drawNumber(screen, 0, 21, 0x1234, 4);
  assert.equal(screen.linePixels, 0);
});
