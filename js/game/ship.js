// The player's ship: turning, thrust, drag, speed limit and wrapping.
import {
  Struct, FLAG_ACTIVE, FLAG_THRUSTING,
  SHIP_FLAGS, SHIP_X, SHIP_Y, SHIP_DX, SHIP_DY, SHIP_ANGLE, SHIP_FUEL, SHIP_HULL,
  SHIP_SAFE, SHIP_TURN, SHIP_BURN, SHIP_SIZE,
} from './structs.js';
import {
  SCREEN_WIDTH, PLAYFIELD_HEIGHT, ANGLE_STEPS,
  SHIP_MAX_SPEED, SHIP_DRAG_SHIFT, FUEL_MAX, FUEL_BAR_SHIFT,
  FUEL_THRUST_USE, HULL_MAX,
} from './constants.js';
import { ACTION_UP, ACTION_LEFT, ACTION_RIGHT } from './input.js';
import { move } from './motion.js';
import { Fleet } from './shiptype.js';

const ANGLE_MASK = ANGLE_STEPS - 1;
const QUARTER_TURN = ANGLE_STEPS >> 2;

// The figures of the Scout, for a ship that is updated without a fleet.
const SCOUT = new Fleet();
SCOUT.reset();

// Slows a speed by a fraction of itself, and by at least 1 so that it reaches zero.
function drag(speed) {
  if (speed === 0) return 0;
  const size = speed < 0 ? -speed : speed;
  const loss = (size >> SHIP_DRAG_SHIFT) || 1;
  return speed < 0 ? speed + loss : speed - loss;
}

function limit(speed) {
  if (speed > SHIP_MAX_SPEED) return SHIP_MAX_SPEED;
  if (speed < -SHIP_MAX_SPEED) return -SHIP_MAX_SPEED;
  return speed;
}

export class Ship extends Struct {
  constructor(bytes = new Uint8Array(SHIP_SIZE), base = 0) {
    super(bytes, base);
  }

  // At rest in the middle of the playfield, pointing up.
  reset() {
    for (let offset = 0; offset < SHIP_SIZE; offset++) this.set8(offset, 0);
    this.set8(SHIP_FLAGS, FLAG_ACTIVE);
    this.set16(SHIP_X, (SCREEN_WIDTH >> 1) << 8);
    this.set16(SHIP_Y, (PLAYFIELD_HEIGHT >> 1) << 8);
    this.set16(SHIP_FUEL, FUEL_MAX);
    this.set8(SHIP_HULL, HULL_MAX);
  }

  // Back out from the mothership: at rest in the middle, with the same fuel and hull.
  relaunch() {
    const { fuel, hull } = this;
    this.reset();
    this.set16(SHIP_FUEL, fuel);
    this.set8(SHIP_HULL, hull);
  }

  get hull() {
    return this.u8(SHIP_HULL);
  }

  // Takes hull away. With none left the ship is destroyed: no longer active.
  damage(amount) {
    const left = this.hull - amount;
    this.set8(SHIP_HULL, left > 0 ? left : 0);
    if (left <= 0) this.set8(SHIP_FLAGS, 0);
  }

  get x() {
    return this.u8(SHIP_X + 1); // whole pixels
  }

  get y() {
    return this.u8(SHIP_Y + 1);
  }

  get angle() {
    return this.u8(SHIP_ANGLE);
  }

  get thrusting() {
    return (this.u8(SHIP_FLAGS) & FLAG_THRUSTING) !== 0;
  }

  get fuel() {
    return this.u16(SHIP_FUEL);
  }

  // The tank as a panel bar, rounded up so that it is empty only when the fuel is.
  get fuelBar() {
    return (this.fuel + (1 << FUEL_BAR_SHIFT) - 1) >> FUEL_BAR_SHIFT;
  }

  // Burns `burn` halves of fuel (a whole unit for each 2, the odd half kept for the next).
  burnFuel(burn = FUEL_THRUST_USE << 1) {
    const halves = this.u8(SHIP_BURN) + burn;
    this.set8(SHIP_BURN, halves & 1);
    const left = this.fuel - (halves >> 1);
    this.set16(SHIP_FUEL, left > 0 ? left : 0);
  }

  // `locked` is true while the laser is on: the keys belong to its cursor, so the ship can
  // neither turn nor thrust, and only drifts.
  // `fleet` holds the figures of the ship flown: turning, thrust and fuel burn.
  update(input, locked = false, fleet = SCOUT) {
    if (!this.active) return;
    const safe = this.u8(SHIP_SAFE);
    if (safe !== 0) this.set8(SHIP_SAFE, safe - 1);
    const holding = (action) => !locked && input.isHeld(action);
    let angle = this.angle;
    const left = holding(ACTION_LEFT);
    if (left !== holding(ACTION_RIGHT)) { // both keys cancel
      // Quarter steps add up, and a whole step is made for each 4.
      const quarters = this.u8(SHIP_TURN) + fleet.turn;
      this.set8(SHIP_TURN, quarters & 3);
      const steps = quarters >> 2;
      angle = (left ? angle - steps : angle + steps) & ANGLE_MASK;
    }
    this.set8(SHIP_ANGLE, angle);

    let dx = this.s16(SHIP_DX);
    let dy = this.s16(SHIP_DY);
    // With the tank empty the reserve runs everything but the engine.
    if (holding(ACTION_UP) && this.fuel !== 0) {
      this.burnFuel(fleet.burn);
      // Angle 0 points up and angles increase clockwise.
      dx += fleet.thrust(angle);
      dy -= fleet.thrust((angle + QUARTER_TURN) & ANGLE_MASK);
      this.set8(SHIP_FLAGS, this.u8(SHIP_FLAGS) | FLAG_THRUSTING);
    } else {
      dx = drag(dx);
      dy = drag(dy);
      this.set8(SHIP_FLAGS, this.u8(SHIP_FLAGS) & ~FLAG_THRUSTING);
    }
    dx = limit(dx);
    dy = limit(dy);
    this.set16(SHIP_DX, dx);
    this.set16(SHIP_DY, dy);

    move(this);
  }
}
