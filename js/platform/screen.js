// Two 1-bit screen buffers, as on the Spectrum 128. Rows are stored in simple top to bottom
// order, 32 bytes each, leftmost pixel in bit 7. Colour is one byte per 8x8 cell.
import { SCREEN_WIDTH, SCREEN_HEIGHT, PLAYFIELD_HEIGHT } from '../game/constants.js';

export const ROW_BYTES = SCREEN_WIDTH >> 3;
export const BITMAP_SIZE = ROW_BYTES * SCREEN_HEIGHT;
export const ATTR_ROWS = SCREEN_HEIGHT >> 3;
export const PANEL_ROW = PLAYFIELD_HEIGHT >> 3; // first colour row of the panel

// Spectrum attribute byte: ink in bits 0-2, paper in bits 3-5, bright in bit 6.
export const BLACK = 0;
export const BLUE = 1;
export const RED = 2;
export const MAGENTA = 3;
export const GREEN = 4;
export const CYAN = 5;
export const YELLOW = 6;
export const WHITE = 7;
export const BRIGHT = 0x40;
export const attribute = (ink, paper = BLACK) => ink | (paper << 3);

const createBuffer = () => ({
  bitmap: new Uint8Array(BITMAP_SIZE),
  attributes: new Uint8Array(ROW_BYTES * ATTR_ROWS).fill(attribute(WHITE)),
});

export class Screen {
  constructor() {
    this.shown = createBuffer(); // on display
    this.drawing = createBuffer(); // being drawn
  }

  // Show the finished buffer and draw into the other one.
  swap() {
    const finished = this.drawing;
    this.drawing = this.shown;
    this.shown = finished;
  }

  // x is 0-255 and wraps as a byte. Points outside the playfield rows are ignored.
  plot(x, y) {
    if (y < 0 || y >= PLAYFIELD_HEIGHT) return;
    const column = x & 0xff;
    this.drawing.bitmap[(y << 5) | (column >> 3)] |= 0x80 >> (column & 7);
  }

  // column 0-31, row 0-3 within the panel. The playfield cannot be coloured.
  setPanelColour(column, row, value) {
    if (column < 0 || column >= ROW_BYTES || row < 0 || row >= ATTR_ROWS - PANEL_ROW) return;
    this.drawing.attributes[((PANEL_ROW + row) << 5) | column] = value;
  }
}
