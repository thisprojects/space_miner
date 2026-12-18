// The fleet: which ships are owned, which is flown and its figures. Loading a ship copies its
// figures into the fleet record and its outline over SHIP_SHAPE, the table that drawing and
// collision read, so nothing else needs to know about types. Fleet.load is the only writer of
// SHIP_SHAPE, as the Z80 will be.
import {
  Struct, FLEET_OWNED, FLEET_SHIP, FLEET_TURN, FLEET_BURN, FLEET_REACH, FLEET_THRUST, FLEET_PLOUGH, FLEET_PLOUGHED, FLEET_SIZE, FLEET_SPEED, FLEET_RANGE, FLEET_BLAST,
  FLEET_BONUS_SPEED, FLEET_BONUS_RANGE, FLEET_BONUS_BLAST,
} from './structs.js';
import {
  SHIP_SCOUT, SHIP_TYPES, SHIP_TYPE_SIZE, SHIP_OUTLINE_SIZE, ROCKET_SPEED_MAX, ROCKET_RANGE_MAX,
  BLAST_SIZE_MAX, BLAST_RINGS_MIN,
} from './constants.js';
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

  // The rocket the ship fires: its own figures and the munitions factory's notches, capped, so
  // the Fighter's is ahead of every other ship's at every notch.
  get rocketSpeed() {
    const speed = this.u8(FLEET_SPEED) + this.u8(FLEET_BONUS_SPEED);
    return speed > ROCKET_SPEED_MAX ? ROCKET_SPEED_MAX : speed;
  }

  get rocketRange() {
    const range = this.u8(FLEET_RANGE) + this.u8(FLEET_BONUS_RANGE);
    return range > ROCKET_RANGE_MAX ? ROCKET_RANGE_MAX : range;
  }

  get blastSize() {
    const size = this.u8(FLEET_BLAST) + this.u8(FLEET_BONUS_BLAST);
    return size > BLAST_SIZE_MAX ? BLAST_SIZE_MAX : size;
  }

  // How many rings the explosion of the ship's blast shows: its size and 3.
  get rings() {
    return this.blastSize + BLAST_RINGS_MIN;
  }

  // The munitions factory's notches: set when the ship launches.
  setNotches(speed, range, blast) {
    this.set8(FLEET_BONUS_SPEED, speed);
    this.set8(FLEET_BONUS_RANGE, range);
    this.set8(FLEET_BONUS_BLAST, blast);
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
