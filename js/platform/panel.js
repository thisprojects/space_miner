// The status panel: 4 rows of 32 cells below the playfield. It is never erased. Each field
// is redrawn only when its value differs from what that screen buffer last showed.
import { PANEL_ROW, attribute, BLACK, WHITE, CYAN, GREEN, YELLOW, BRIGHT } from './screen.js';
import { drawText, drawNumber } from './text.js';
import {
  CARGO_COUNTS, STATS_CREDITS, STATS_LEVEL, STATS_FUEL, STATS_HULL, STATS_DELIVERED,
  STATS_REQUIRED, STATS_COUNTDOWN,
} from '../game/structs.js';
import { ORE_SHAPE, ORE_DOTS, ORE_TYPES } from '../game/tables.js';

export const BAR_CELLS = 10;
const ORE_CELLS = 8; // columns given to each ore type
const NEVER_DRAWN = -1; // no field can hold this

// How a field's value is read and drawn
const NUMBER = 0; // 4 or 2 digits, from a 16 or 8 bit value
const BAR = 1;
const SHORT = 2; // 3 digits, stopping at 999
const CREDITS = 3; // 6 digits, from 3 bytes
const DOCKING = 4; // "DOCK" and the seconds left, or nothing

const field = (column, row, kind, offset, places, cargo = false) => (
  { column, row: PANEL_ROW + row, kind, offset, places, cargo });

export const FIELDS = [
  field(9, 0, CREDITS, STATS_CREDITS, 6),
  field(16, 0, DOCKING, STATS_COUNTDOWN, 1),
  field(29, 0, NUMBER, STATS_LEVEL, 2),
  field(6, 1, BAR, STATS_FUEL, BAR_CELLS),
  field(22, 1, BAR, STATS_HULL, BAR_CELLS),
];
for (let type = 0; type < ORE_TYPES; type++) {
  const column = type * ORE_CELLS;
  FIELDS.push(
    field(column + 2, 2, NUMBER, CARGO_COUNTS + (type << 1), 4, true),
    field(column, 3, SHORT, STATS_DELIVERED + (type << 1), 3),
    field(column + 4, 3, SHORT, STATS_REQUIRED + (type << 1), 3),
  );
}

// Labels and their ink colours, which never change.
const LABELS = [
  [1, 0, 'CREDITS'], [23, 0, 'LEVEL'], [1, 1, 'FUEL'], [17, 1, 'HULL'],
];
const COLOURS = [
  [0, 0, 16, YELLOW], [16, 0, 16, WHITE], [0, 1, 16, CYAN], [16, 1, 16, GREEN],
  [0, 2, 32, WHITE | BRIGHT], [0, 3, 32, YELLOW],
];

// A bar of BAR_CELLS cells, filled from the left to `value` pixels, 5 pixels high.
function drawBar(screen, column, row, value) {
  for (let cell = 0; cell < BAR_CELLS; cell++) {
    const filled = value - (cell << 3);
    let byte = 0;
    if (filled >= 8) byte = 0xff;
    else if (filled > 0) byte = (0xff << (8 - filled)) & 0xff;
    for (let line = 1; line < 6; line++) {
      screen.drawing.bitmap[(((row << 3) + line) << 5) | (column + cell)] = byte;
    }
  }
}

// An ore type's dots in one cell. The playfield plot routine cannot reach the panel.
function drawIcon(screen, column, row, type) {
  const first = type << 4; // type * ORE_DOTS * 2
  for (let i = first; i < first + (ORE_DOTS << 1); i += 2) {
    const y = (row << 3) + 3 + ORE_SHAPE[i + 1];
    screen.drawing.bitmap[(y << 5) | column] |= 0x80 >> (3 + ORE_SHAPE[i]);
  }
}

export class Panel {
  constructor() {
    this.drawn = [0, 1].map(() => new Int32Array(FIELDS.length)); // what each buffer shows
  }

  // Draws the colours and labels into both buffers, and forgets the values. Call once.
  reset(screen) {
    for (let buffer = 0; buffer < 2; buffer++) {
      for (const [column, row, width, ink] of COLOURS) {
        for (let i = 0; i < width; i++) {
          screen.setPanelColour(column + i, row, attribute(ink, BLACK) | (ink & BRIGHT));
        }
      }
      for (const [column, row, text] of LABELS) drawText(screen, column, PANEL_ROW + row, text);
      for (let type = 0; type < ORE_TYPES; type++) {
        drawIcon(screen, type * ORE_CELLS, PANEL_ROW + 2, type);
        drawText(screen, type * ORE_CELLS + 3, PANEL_ROW + 3, '/');
      }
      this.drawn[buffer].fill(NEVER_DRAWN);
      screen.swap();
    }
  }

  // Redraws the fields that have changed in the drawing buffer. Returns how many.
  update(screen, stats, cargo) {
    const drawn = this.drawn[screen.drawing.index];
    let count = 0;
    for (let i = 0; i < FIELDS.length; i++) {
      const { column, row, kind, offset, places, cargo: carried } = FIELDS[i];
      const source = carried ? cargo : stats;
      let value;
      if (kind === CREDITS) value = stats.credits;
      else if (kind === BAR || kind === DOCKING || places === 2) value = source.u8(offset);
      else value = source.u16(offset);
      if (drawn[i] === value) continue;
      drawn[i] = value;
      count++;
      if (kind === BAR) drawBar(screen, column, row, value);
      else if (kind === DOCKING) {
        drawText(screen, column, row, value ? 'DOCK ' : '      ');
        if (value) drawNumber(screen, column + 5, row, value, 1);
      } else drawNumber(screen, column, row, kind === SHORT && value > 0x999 ? 0x999 : value, places);
    }
    return count;
  }
}
