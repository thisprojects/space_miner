// Two 1-bit screen buffers, as on the Spectrum 128. Rows are stored in simple top to bottom
// order, 32 bytes each, leftmost pixel in bit 7. Colour is one byte per 8x8 cell.
import {
  SCREEN_WIDTH, SCREEN_HEIGHT, PLAYFIELD_HEIGHT, LINE_PIXEL_LIMIT,
} from '../game/constants.js';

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

// Erase list: each box is a byte column, a top row, a width in bytes and a height in rows.
export const MAX_BOXES = 48;
const BOX_SIZE = 4;

// Single dots are erased by remembering the byte each one was put in, which costs much less
// than a box each. Enough for the target, two rockets, four explosion rings and debris.
export const MAX_DOTS = 128;

// Playfield cells given another ink, so they can be made white again. Enough for the target
// and the flashing ship.
export const MAX_TINTS = 104;

const createBuffer = (index) => ({
  index, // 0 or 1, for anything that remembers what each buffer holds
  bitmap: new Uint8Array(BITMAP_SIZE),
  attributes: new Uint8Array(ROW_BYTES * ATTR_ROWS).fill(attribute(WHITE)),
  boxes: new Uint8Array(MAX_BOXES * BOX_SIZE), // what to clear before the next draw
  boxCount: 0,
  dots: new Uint16Array(MAX_DOTS), // bitmap offsets to clear before the next draw
  dotCount: 0,
  tints: new Uint16Array(MAX_TINTS), // playfield cells to make white before the next draw
  tintCount: 0,
  overflowed: false,
});

export class Screen {
  constructor() {
    this.shown = createBuffer(0); // on display
    this.drawing = createBuffer(1); // being drawn
    this.resetCounts();
  }

  // Development counts of what one update costs. Reset them at the start of each update.
  resetCounts() {
    this.linePixels = 0; // added to by drawLine
    this.bytesCleared = 0; // added to by erase
  }

  overBudget() {
    return this.linePixels > LINE_PIXEL_LIMIT;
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

  // Draw a dot that the next erase removes, without a box. x wraps as a byte, and y may be
  // up to one playfield height outside the playfield.
  plotDot(x, y) {
    let row = y;
    if (row < 0) row += PLAYFIELD_HEIGHT;
    if (row >= PLAYFIELD_HEIGHT) row -= PLAYFIELD_HEIGHT;
    this.plot(x, row);
    const buffer = this.drawing;
    if (buffer.dotCount === MAX_DOTS) {
      buffer.overflowed = true;
      return;
    }
    buffer.dots[buffer.dotCount++] = (row << 5) | ((x & 0xff) >> 3);
  }

  // Colour the ink of the 8x8 cell holding a playfield point, until the next erase. Anything
  // else in the cell takes the colour too, as on the Spectrum. x and y wrap as plotDot.
  tintCell(x, y, ink) {
    let row = y;
    if (row < 0) row += PLAYFIELD_HEIGHT;
    if (row >= PLAYFIELD_HEIGHT) row -= PLAYFIELD_HEIGHT;
    const buffer = this.drawing;
    if (buffer.tintCount === MAX_TINTS) return;
    const cell = ((row >> 3) << 5) | ((x & 0xff) >> 3);
    buffer.attributes[cell] = attribute(ink);
    buffer.tints[buffer.tintCount++] = cell;
  }

  // column 0-31, row 0-3 within the panel.
  setPanelColour(column, row, value) {
    if (column < 0 || column >= ROW_BYTES || row < 0 || row >= ATTR_ROWS - PANEL_ROW) return;
    this.drawing.attributes[((PANEL_ROW + row) << 5) | column] = value;
  }

  // Note an object drawn into the drawing buffer: every pixel within `radius` (0-79) of its
  // centre. The centre may be up to one screen outside the playfield.
  addBox(centreX, centreY, radius) {
    const buffer = this.drawing;
    if (buffer.boxCount === MAX_BOXES) {
      buffer.overflowed = true;
      return;
    }
    const size = (radius << 1) + 1;
    const left = (centreX - radius) & 0xff;
    let top = centreY - radius;
    if (top < 0) top += PLAYFIELD_HEIGHT;
    if (top >= PLAYFIELD_HEIGHT) top -= PLAYFIELD_HEIGHT;

    const at = buffer.boxCount << 2;
    buffer.boxes[at] = left >> 3;
    buffer.boxes[at + 1] = top;
    buffer.boxes[at + 2] = (((left & 7) + size - 1) >> 3) + 1;
    buffer.boxes[at + 3] = size;
    buffer.boxCount++;
  }

  // Clear the whole playfield of the drawing buffer, as when changing screens.
  clearPlayfield() {
    this.drawing.overflowed = true;
    this.erase();
  }

  // Clear the panel's rows of the drawing buffer, white ink, for a screen that fills them or
  // before the panel is drawn again.
  clearPanel() {
    this.drawing.bitmap.fill(0, PLAYFIELD_HEIGHT << 5);
    this.drawing.attributes.fill(attribute(WHITE), PANEL_ROW << 5);
  }

  // Clear what was last drawn into the drawing buffer. Call before drawing anything.
  erase() {
    const buffer = this.drawing;
    if (buffer.overflowed) {
      // Too many boxes: clear the whole playfield and leave no trails.
      buffer.bitmap.fill(0, 0, PLAYFIELD_HEIGHT << 5);
      this.bytesCleared += PLAYFIELD_HEIGHT << 5;
    } else {
      for (let i = 0; i < buffer.boxCount; i++) this.bytesCleared += clearBox(buffer, i << 2);
      for (let i = 0; i < buffer.dotCount; i++) buffer.bitmap[buffer.dots[i]] = 0;
      this.bytesCleared += buffer.dotCount;
    }
    for (let i = 0; i < buffer.tintCount; i++) buffer.attributes[buffer.tints[i]] = attribute(WHITE);
    this.bytesCleared += buffer.tintCount;
    buffer.tintCount = 0;
    buffer.dotCount = 0;
    buffer.boxCount = 0;
    buffer.overflowed = false;
  }
}

// Returns the number of bytes cleared.
function clearBox(buffer, at) {
  const column = buffer.boxes[at];
  const width = buffer.boxes[at + 2];
  const height = buffer.boxes[at + 3];
  let y = buffer.boxes[at + 1];
  let cleared = 0;
  for (let row = 0; row < height; row++) {
    for (let i = 0; i < width; i++) {
      buffer.bitmap[(y << 5) | ((column + i) & (ROW_BYTES - 1))] = 0;
    }
    cleared += width;
    y++;
    if (y === PLAYFIELD_HEIGHT) y = 0;
  }
  return cleared;
}
