// Text in character cells: 32 columns and 24 rows of 8x8. A cell is copied, not combined
// with what was there, and costs no line pixels. Draws into the drawing buffer.
import { SCREEN_WIDTH, SCREEN_HEIGHT } from '../game/constants.js';
import { FONT, FONT_FIRST, FONT_LAST } from './font.js';

export const TEXT_COLUMNS = SCREEN_WIDTH >> 3;
export const TEXT_ROWS = SCREEN_HEIGHT >> 3;
const UNKNOWN = '?'.charCodeAt(0);

// `code` is the character's ASCII code. Cells off the screen are ignored.
export function drawChar(screen, column, row, code) {
  if (column < 0 || column >= TEXT_COLUMNS || row < 0 || row >= TEXT_ROWS) return;
  const known = code >= FONT_FIRST && code <= FONT_LAST ? code : UNKNOWN;
  drawGlyph(screen, column, row, FONT, (known - FONT_FIRST) << 3);
}

// 8 bytes from `bytes`, starting at `at`, into a cell on the screen: a character, or a graphic
// of our own.
export function drawGlyph(screen, column, row, bytes, at) {
  const top = ((row << 3) << 5) | column;
  for (let line = 0; line < 8; line++) {
    screen.drawing.bitmap[top + (line << 5)] = bytes[at + line];
  }
}

export function drawText(screen, column, row, text) {
  for (let i = 0; i < text.length; i++) drawChar(screen, column + i, row, text.charCodeAt(i));
}

// The last `places` (1-6) decimal digits of a BCD number, with leading zeros.
export function drawNumber(screen, column, row, digits, places) {
  let at = column;
  for (let shift = (places - 1) << 2; shift >= 0; shift -= 4) {
    drawChar(screen, at++, row, 48 + ((digits >> shift) & 15));
  }
}
