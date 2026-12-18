// The fleet: which ships are owned, which is flown and its figures. Loading a ship copies its
// figures into the fleet record and its outline over SHIP_SHAPE, the table that drawing and
// collision read, so nothing else needs to know about types. Fleet.load is the only writer of
// SHIP_SHAPE, as the Z80 will be.
import {
  Struct, FLEET_OWNED, FLEET_SHIP, FLEET_TURN, FLEET_BURN, FLEET_REACH, FLEET_THRUST, FLEET_PLOUGH, FLEET_PLOUGHED, FLEET_SIZE,
} from './structs.js';
import { SHIP_SCOUT, SHIP_TYPES, SHIP_TYPE_SIZE, SHIP_OUTLINE_SIZE } from './constants.js';
import { SHIP_TYPE_TABLE, SHIP_OUTLINES, SHIP_SHAPE } from './tables.js';

export class Fleet extends Struct {
  constructor(bytes = new Uint8Array(FLEET_SIZE), base = 0) {
    super(bytes, base);
  }

  // A new game: the Scout alone, and flown.
  reset() {
    for (let offset = 0; offset < FLEET_SIZE; offset++) this.set8(offset, 0);
    this.set8(FLEET_OWNED, 1 << SHIP_SCOUT);
    this.load(SHIP_SCOUT);
  }

  owns(type) {
    return ((this.u8(FLEET_OWNED) >> type) & 1) !== 0;
  }

  // Adds a ship to those owned.
  own(type) {
    this.set8(FLEET_OWNED, this.u8(FLEET_OWNED) | (1 << type));
  }

  get ship() {
    return this.u8(FLEET_SHIP);
  }

  get turn() {
    return this.u8(FLEET_TURN);
  }

  get burn() {
    return this.u8(FLEET_BURN);
  }

  get reach() {
    return this.u8(FLEET_REACH);
  }

  get plough() {
    return this.u8(FLEET_PLOUGH) !== 0;
  }

  // Whether the plough broke a quarter in the last update (for its sound).
  get ploughed() {
    return (this.u8(FLEET_PLOUGHED) & 1) !== 0;
  }

  // The thrust along x at an angle; along y it is the same a quarter turn on.
  thrust(angle) {
    return this.s8(FLEET_THRUST + angle);
  }

  // Makes `type` the ship flown: its figures and its outline. Nothing else changes.
  load(type) {
    this.set8(FLEET_SHIP, type);
    const from = type * SHIP_TYPE_SIZE;
    for (let i = 0; i < SHIP_TYPE_SIZE; i++) this.set8(FLEET_TURN + i, SHIP_TYPE_TABLE[from + i]);
    const outline = type * SHIP_OUTLINE_SIZE;
    SHIP_SHAPE.set(SHIP_OUTLINES.subarray(outline, outline + SHIP_OUTLINE_SIZE));
  }

  // Flies an owned ship. Returns false, changing nothing, for one that is not.
  fly(type) {
    if (type >= SHIP_TYPES || !this.owns(type)) return false;
    this.load(type);
    return true;
  }
}
