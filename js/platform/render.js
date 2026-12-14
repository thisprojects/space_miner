// Draws game objects. Game code holds the state; only this side knows about the screen.
import { SHIP_RADIUS } from '../game/constants.js';
import { SHIP_SHAPE, SHIP_SHAPE_VERTICES } from '../game/tables.js';
import { drawShape } from './line.js';

export function drawShip(screen, ship) {
  const angle = ship.angle;
  const first = (angle << 2) + angle; // angle * SHIP_SHAPE_VERTICES, which is 5
  drawShape(screen, ship.x, ship.y, SHIP_SHAPE, first, SHIP_SHAPE_VERTICES);
  screen.addBox(ship.x, ship.y, SHIP_RADIUS);
}
