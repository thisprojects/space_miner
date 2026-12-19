// The password screens: the code page (the building screen's page 3) and the title's entry. Letters are the
// PASSWORD_LETTERS, in groups of four.
import { PASS_TEXT, PASS_POS, PASS_BAD } from '../game/structs.js';
import { PASSWORD_LETTERS } from '../game/tables.js';
import { PASS_LETTERS } from '../game/password.js';
import { drawText } from './text.js';

const COLUMN = 7; // the first letter
const column = (position) => COLUMN + position + (position >> 2);

function drawLetters(screen, text, row) {
  for (let position = 0; position < PASS_LETTERS; position++) {
    drawText(screen, column(position), row, String.fromCharCode(PASSWORD_LETTERS[text.u8(PASS_TEXT + position)]));
  }
}

// The building screen's code page: the words and the code, which does not change while it is open.
export function drawCodePage(screen, text) {
  drawText(screen, 14, 1, 'CODE');
  drawLetters(screen, text, 8);
  drawText(screen, 4, 12, 'WRITE IT DOWN. ENTER IT');
  drawText(screen, 4, 13, 'ON THE TITLE SCREEN TO');
  drawText(screen, 4, 14, 'COME BACK TO THIS POINT.');
  drawText(screen, 4, 16, 'ORE AND FUEL ARE NOT KEPT.');
  drawText(screen, 4, 22, 'SPACE BACK');
}

// The title's two lines, and the arrow.
export function drawTitleChoices(screen, cursor) {
  drawText(screen, 8, 10, cursor === 0 ? '>' : ' ');
  drawText(screen, 8, 12, cursor === 1 ? '>' : ' ');
}

export function drawTitleWords(screen) {
  drawText(screen, 10, 10, 'NEW GAME');
  drawText(screen, 10, 12, 'PASSWORD');
}

// The entry's words.
export function drawEntryWords(screen) {
  drawText(screen, 9, 4, 'ENTER PASSWORD');
  drawText(screen, 4, 17, 'W S LETTER  A D MOVE');
  drawText(screen, 4, 19, 'SPACE TRY  M BACK');
}

// The letters, the mark under the one being changed, and BAD CODE: drawn every update.
export function drawEntryValues(screen, text) {
  drawLetters(screen, text, 10);
  for (let position = 0; position < PASS_LETTERS; position++) {
    drawText(screen, column(position), 11, position === text.u8(PASS_POS) ? '-' : ' ');
  }
  drawText(screen, 11, 14, text.u8(PASS_BAD) ? 'BAD CODE' : '        ');
}
