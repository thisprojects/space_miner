// The status panel: 4 rows of 32 cells below the playfield. It is never erased. Each field
// is redrawn only when its value differs from what that screen buffer last showed.
import {
  PANEL_ROW, attribute, BLACK, WHITE, CYAN, GREEN, YELLOW, RED, BRIGHT,
} from './screen.js';
import { drawText, drawNumber } from './text.js';
import {
  STATS_CREDITS, STATS_LEVEL, STATS_FUEL, STATS_HULL, STATS_COUNTDOWN,
} from '../game/structs.js';
import { FLASH_FUEL, FLASH_HULL } from '../game/constants.js';
import { stillNeeded } from '../game/level.js';
import { ORE_SHAPE, ORE_DOTS, ORE_TYPES } from '../game/tables.js';

export const BAR_CELLS = 10;
const ORE_CELLS = 8; // columns given to each ore type
const NEVER_DRAWN = -1; // no field can hold this
const TOUGH_MARK = 256; // in the docking field's value: the asteroids are tough

// How a field's value is read and drawn
const NUMBER = 0; // 2 digits, from a byte
const BAR = 1;
const NEEDED = 2; // 2 digits: how many of an ore type are still to be collected
const CREDITS = 3; // 6 digits, from 3 bytes
const DOCKING = 4; // "DOCK" and the seconds left, or nothing

// A bar and its label go red while warning. They are not fields: one check covers both, so
// an update with nothing to flash costs next to nothing.
const LAMP_CELLS = 15; // the label, the gap and the bar
const LAMPS = [[1, FLASH_FUEL, CYAN], [17, FLASH_HULL, GREEN]]; // column, bit, usual colour

const field = (column, row, kind, offset, places) => (
  { column, row: PANEL_ROW + row, kind, offset, places });

export const FIELDS = [
  field(9, 0, CREDITS, STATS_CREDITS, 6),
  field(16, 0, DOCKING, STATS_COUNTDOWN, 1),
  field(29, 0, NUMBER, STATS_LEVEL, 2),
  field(6, 1, BAR, STATS_FUEL, BAR_CELLS),
  field(22, 1, BAR, STATS_HULL, BAR_CELLS),
];
// For these the offset is the ore type.
for (let type = 0; type < ORE_TYPES; type++) {
  FIELDS.push(field(type * ORE_CELLS + 4, 2, NEEDED, type, 2));
}

// Labels and their ink colours, which never change.
const LABELS = [
  [1, 0, 'CREDITS'], [23, 0, 'LEVEL'], [1, 1, 'FUEL'], [17, 1, 'HULL'],
];
const COLOURS = [
  [0, 0, 16, YELLOW], [16, 0, 16, WHITE], [0, 1, 16, CYAN], [16, 1, 16, GREEN],
  [0, 2, 32, WHITE | BRIGHT],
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
export function drawIcon(screen, column, row, type) {
  const first = type << 4; // type * ORE_DOTS * 2
  for (let i = first; i < first + (ORE_DOTS << 1); i += 2) {
    const y = (row << 3) + 3 + ORE_SHAPE[i + 1];
    screen.drawing.bitmap[(y << 5) | column] |= 0x80 >> (3 + ORE_SHAPE[i]);
  }
}

export class Panel {
  constructor() {
    this.drawn = [0, 1].map(() => new Int32Array(FIELDS.length)); // what each buffer shows
    this.red = new Uint8Array(2); // which bars each buffer shows red
  }

  // Draws the colours and labels into both buffers, and forgets the values. Call once.
  reset(screen) {
    for (let buffer = 0; buffer < 2; buffer++) {
      this.frame(screen);
      screen.swap();
    }
  }

  // The same for the drawing buffer alone, as after a screen that covered the panel.
  frame(screen) {
    for (const [column, row, width, ink] of COLOURS) {
      for (let i = 0; i < width; i++) {
        screen.setPanelColour(column + i, row, attribute(ink, BLACK) | (ink & BRIGHT));
      }
    }
    for (const [column, row, text] of LABELS) drawText(screen, column, PANEL_ROW + row, text);
    for (let type = 0; type < ORE_TYPES; type++) {
      drawIcon(screen, type * ORE_CELLS + 2, PANEL_ROW + 2, type);
    }
    this.drawn[screen.drawing.index].fill(NEVER_DRAWN);
    this.red[screen.drawing.index] = 0;
  }

  // Redraws the fields that have changed in the drawing buffer. Returns how many, counting a
  // change of the bars' colours as one. `flash` says which bars are shown red (FLASH_*).
  update(screen, stats, cargo, flash = 0, tough = false) {
    const drawn = this.drawn[screen.drawing.index];
    let count = 0;
    for (let i = 0; i < FIELDS.length; i++) {
      const { column, row, kind, offset, places } = FIELDS[i];
      let value;
      if (kind === CREDITS) value = stats.credits;
      else if (kind === NEEDED) value = stillNeeded(stats, cargo, offset);
      else value = stats.u8(offset);
      if (kind === DOCKING && tough) value |= TOUGH_MARK; // TOUGH shows when not docking
      if (drawn[i] === value) continue;
      drawn[i] = value;
      count++;
      if (kind === BAR) drawBar(screen, column, row, value);
      else if (kind === DOCKING) {
        const seconds = value & 255;
        drawText(screen, column, row, seconds ? 'DOCK ' : (value ? 'TOUGH ' : '      '));
        if (seconds) drawNumber(screen, column + 5, row, seconds, 1);
      } else drawNumber(screen, column, row, value, places);
    }
    if (this.red[screen.drawing.index] !== flash) {
      this.red[screen.drawing.index] = flash;
      count++;
      for (const [column, bit, ink] of LAMPS) {
        for (let cell = 0; cell < LAMP_CELLS; cell++) {
          screen.setPanelColour(column + cell, 1, attribute(flash & bit ? RED : ink, BLACK));
        }
      }
    }
    return count;
  }
}
