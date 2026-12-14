// The one line routine: integer Bresenham, using only adds, shifts and compares.
// Lines wrap at the edges of the playfield. The Z80 version must light the same pixels.
import { SCREEN_WIDTH, PLAYFIELD_HEIGHT } from '../game/constants.js';

const wrapX = (x) => x & (SCREEN_WIDTH - 1);

// y is never more than one playfield height outside the playfield.
function wrapY(y) {
  if (y < 0) return y + PLAYFIELD_HEIGHT;
  if (y >= PLAYFIELD_HEIGHT) return y - PLAYFIELD_HEIGHT;
  return y;
}

// Draws both end points. Ends may lie just off the playfield, but each of x1 - x0 and
// y1 - y0 must be within -127 to 127.
export function drawLine(screen, x0, y0, x1, y1) {
  let x = wrapX(x0);
  let y = wrapY(y0);
  const stepX = x1 < x0 ? -1 : 1;
  const stepY = y1 < y0 ? -1 : 1;
  const width = x1 < x0 ? x0 - x1 : x1 - x0;
  const height = y1 < y0 ? y0 - y1 : y1 - y0;

  screen.linePixels += (width >= height ? width : height) + 1;

  if (width >= height) {
    // Shallow: one pixel in each column.
    let error = width >> 1;
    for (let i = 0; i <= width; i++) {
      screen.plot(x, y);
      error -= height;
      if (error < 0) {
        error += width;
        y = wrapY(y + stepY);
      }
      x = wrapX(x + stepX);
    }
  } else {
    // Steep: one pixel in each row.
    let error = height >> 1;
    for (let i = 0; i <= height; i++) {
      screen.plot(x, y);
      error -= width;
      if (error < 0) {
        error += height;
        x = wrapX(x + stepX);
      }
      y = wrapY(y + stepY);
    }
  }
}

// Joins `count` vertices of a table, starting at vertex `first`, around a centre. The table
// holds signed x, y pairs. To close a shape, repeat its first vertex at the end.
export function drawShape(screen, centreX, centreY, vertices, first, count) {
  let index = first << 1;
  let x = centreX + vertices[index];
  let y = centreY + vertices[index + 1];
  for (let i = 1; i < count; i++) {
    index += 2;
    const nextX = centreX + vertices[index];
    const nextY = centreY + vertices[index + 1];
    drawLine(screen, x, y, nextX, nextY);
    x = nextX;
    y = nextY;
  }
}
