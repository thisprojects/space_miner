// Records are views onto a byte array. Offsets become EQUs in z80/game/structs.asm.
// 16-bit values are stored low byte first, as on the Z80.

export const REC_FLAGS = 0; // the first byte of every pooled record
export const FLAG_ACTIVE = 0x01;

// Every moving record starts with these, so one routine can move any of them.
export const MOVE_X = 1; // 8.8 fixed, low byte first
export const MOVE_Y = 3; // 8.8 fixed, 0 to just under PLAYFIELD_HEIGHT
export const MOVE_DX = 5; // signed 8.8
export const MOVE_DY = 7; // signed 8.8

// An asteroid
export const AST_FLAGS = REC_FLAGS; // bit 0 active, bit 1 FLAG_TOUGH
export const AST_X = MOVE_X;
export const AST_Y = MOVE_Y;
export const AST_DX = MOVE_DX;
export const AST_DY = MOVE_DY;
export const AST_ANGLE = 9; // 0-31
export const AST_SPIN_STEP = 10; // added to the angle: 1, or 31 to turn the other way
export const AST_SPIN_PERIOD = 11; // updates between rotation steps
export const AST_SPIN_TIMER = 12; // updates left until the next step
export const AST_MASK = 13; // bits 0-3: the quarter at that position is present
export const AST_OUTLINES = 14; // 2 bits for each position: which outline it uses
export const AST_SIZE = 16;

// The ship
export const SHIP_FLAGS = REC_FLAGS; // bit 0: active, bit 1: thrusting
export const SHIP_X = 1; // 8.8 fixed, low byte first
export const SHIP_Y = 3; // 8.8 fixed, 0 to just under PLAYFIELD_HEIGHT
export const SHIP_DX = 5; // signed 8.8
export const SHIP_DY = 7; // signed 8.8
export const SHIP_ANGLE = 9; // 0-31
export const SHIP_FUEL = 10; // 16 bits, 0 to FUEL_MAX
export const SHIP_HULL = 12; // 0 to HULL_MAX. At 0 the ship is destroyed and inactive
export const SHIP_SAFE = 13; // updates until it can collide again
export const SHIP_TURN = 14; // quarter steps of turning not yet made (0-3)
export const SHIP_BURN = 15; // halves of fuel not yet burned (0-1)
export const SHIP_SIZE = 16;

// The fleet: the ships owned, the one flown and its figures
export const FLEET_OWNED = 0; // a bit for each ship
export const FLEET_SHIP = 1; // the ship flown
export const FLEET_TURN = 2; // quarter steps of turning an update
export const FLEET_BURN = 3; // halves of fuel burned an update of thrust
export const FLEET_REACH = 4; // pixels from which ore is picked up
export const FLEET_THRUST = 5; // 32 signed bytes, by angle: the thrust along x
export const FLEET_PLOUGH = 37; // 1 if the ship has a plough
export const FLEET_SPEED = 38; // the ship's rocket: pixels an update
export const FLEET_RANGE = 39; // pixels, at most 127
export const FLEET_BLAST = 40; // blast size 0 to 3
export const FLEET_HULL = 41; // 4 bytes (the last of a type's record): the outline vertices that hurt, by number
export const FLEET_PLOUGHED = 45; // bit 0: the plough broke a quarter this update; bit 1: skip the next one's ore
export const FLEET_BONUS_SPEED = 46; // the munitions factory's notches, added to those (set on launch)
export const FLEET_BONUS_RANGE = 47;
export const FLEET_BONUS_BLAST = 48;
export const FLEET_SIZE = 49;
export const FLAG_THRUSTING = 0x02;
export const FLAG_TOUGH = 0x02; // an asteroid only the plough breaks

// The targeting laser
export const LASER_FLAGS = 0;
export const LASER_X = 1; // the mark, in whole pixels
export const LASER_Y = 2;
export const LASER_SIZE = 4;
export const FLAG_LASER_ON = 0x01;
export const FLAG_LASER_MARKED = 0x02; // a mark has been placed

// The effects player: three channels, then the AY registers 0-10 as they should be written.
export const SND_CHANNELS = 0;
export const SND_REGS = 18;
export const SND_SIZE = 29;
export const CHAN_EFFECT = 0; // the effect's number + 1, or 0 when the channel is free
export const CHAN_LEFT = 1; // updates left to play
export const CHAN_PERIOD = 2; // 16 bits: the tone period now
export const CHAN_VOLUME = 4; // 0-15
export const CHAN_FADE = 5; // updates until the volume next drops
export const CHAN_SIZE = 6;
// One effect in a table
export const FX_PRIORITY = 0; // 1-255; higher takes a channel from lower
export const FX_LENGTH = 1; // updates, 1-255
export const FX_PERIOD = 2; // 16 bits: where the tone starts (0: no tone)
export const FX_SLOPE = 4; // signed: added to the period every update
export const FX_VOLUME = 5; // where the volume starts, 0-15
export const FX_FADE = 6; // updates between drops of 1 in volume (0: it does not fade)
export const FX_NOISE = 7; // the noise period, 1-31 (0: no noise), and these two flags
export const FX_OCTAVE = 0x80; // an octave up while bit 2 of (updates left - 1) is set
export const FX_ECHO = 0x20; // the volume dips by 2, 4, 6 within each run of 4 updates: repeated plucks
export const FX_GAPS = 0x40; // silent when the updates left are even: separate beeps
export const FX_NOISE_PERIOD = 0x1f;
export const FX_SIZE = 8;

// What the events module saw at the last update, to tell what has just happened.
export const HEARD_STATE = 0;
export const HEARD_HULL = 1; // the ship's
export const HEARD_ROCKETS = 2; // how many were in flight
export const HEARD_EXPLOSIONS = 3; // how many were showing
export const HEARD_COUNTDOWN = 4;
export const HEARD_LASER = 5; // whether the laser was on
export const HEARD_LOW = 6; // which of fuel and hull were low (FLASH_*)
export const HEARD_CREDITS = 7; // 3 bytes
export const HEARD_CARGO = 10; // 8 bytes
export const HEARD_WARN_TIMER = 18; // updates until the next warning
export const HEARD_FLASH = 19; // which bars the panel shows red now (FLASH_*)
export const HEARD_CURSOR = 20; // the zone the map's frame was on
export const HEARD_ENEMY_ROCKETS = 21; // how many of a turret's rockets were in flight
export const HEARD_SIZE = 22;

// The music player: where it is, three channels, then the AY registers 0-10.
export const MUS_ON = 0; // 0: the next tick starts the tune from the beginning
export const MUS_TICK = 1; // ticks left in this row
export const MUS_ORDER = 2; // the place in the order
export const MUS_ROWS = 3; // rows left in the pattern
export const MUS_CHANNELS = 4;
export const MUS_REGS = 28;
export const MUS_SIZE = 39;
export const MUSC_AT = 0; // 16 bits: the offset in the tune of the channel's next byte
export const MUSC_WAIT = 2; // rows still to wait
export const MUSC_INSTRUMENT = 3;
export const MUSC_VOLUME = 4; // of the note playing: 0-15, or 255 to follow the envelope
export const MUSC_STEP = 5; // the envelope step, 0-15
export const MUSC_ACTIVE = 6;
export const MUSC_NEXT_VOLUME = 7; // for the note to come, 255 if none was given
export const MUSC_SIZE = 8;

// A rocket. It follows a Bresenham line from where it was launched to the mark.
export const ROCKET_FLAGS = REC_FLAGS;
export const ROCKET_X = 1; // whole pixels
export const ROCKET_Y = 2;
export const ROCKET_STEP_X = 3; // signed: -1 or 1
export const ROCKET_STEP_Y = 4;
export const ROCKET_MAJOR = 5; // the longer side of the line, also its length in steps
export const ROCKET_MINOR = 6;
export const ROCKET_ERROR = 7;
export const ROCKET_LEFT = 8; // steps left to the mark
export const ROCKET_FUEL = 9; // range left, in half pixels
export const ROCKET_SIZE = 16;
export const FLAG_STEEP = 0x02; // y is the longer side
export const FLAG_EXPLODED = 0x04; // stays for one update, at the point it went off

// An enemy rocket (a turret's): it steers towards the ship. Position and velocity as ore.
export const ENEMY_ROCKET_FLAGS = REC_FLAGS; // bit 0: active, bit 2: FLAG_EXPLODED
export const ENEMY_ROCKET_X = MOVE_X;
export const ENEMY_ROCKET_Y = MOVE_Y;
export const ENEMY_ROCKET_DX = MOVE_DX;
export const ENEMY_ROCKET_DY = MOVE_DY;
export const ENEMY_ROCKET_ANGLE = 9; // 0-31, the way it flies
export const ENEMY_ROCKET_LEFT = 10; // updates of life left
export const ENEMY_ROCKET_WAIT = 11; // updates until it may turn
export const ENEMY_ROCKET_SIZE = 16;

// A turret. It does not move, so its place is in whole pixels.
export const TURRET_FLAGS = REC_FLAGS; // bit 0: active
export const TURRET_X = 1;
export const TURRET_Y = 2;
export const TURRET_HITS = 3; // rocket hits left
export const TURRET_TIMER = 4; // updates until it may fire
export const TURRET_BARREL = 5; // the quarter of the circle the ship is in, 0-3
export const TURRET_SIGHT = 6; // it fires at a ship this near, across and down
export const TURRET_PERIOD = 7; // updates between shots, at least
export const TURRET_SIZE = 8;
export const TURRET_ARMOURED = 2; // in TURRET_FLAGS: only a big enough blast hurts it

// The ring shown where a rocket went off
export const EXPLOSION_FLAGS = REC_FLAGS;
export const EXPLOSION_X = 1; // whole pixels
export const EXPLOSION_Y = 2;
export const EXPLOSION_AGE = 3; // updates shown so far: which ring to draw
export const EXPLOSION_SIZE = 8;

// A loose piece of ore
export const ORE_FLAGS = REC_FLAGS;
export const ORE_X = MOVE_X;
export const ORE_Y = MOVE_Y;
export const ORE_DX = MOVE_DX;
export const ORE_DY = MOVE_DY;
export const ORE_TYPE = 9; // 0-3
export const ORE_TIMER = 10; // updates left
export const ORE_SIZE = 16;

// Ore carried by the ship: a count for each type, as 4 decimal digits in 2 bytes, so that it
// can be shown without dividing.
export const CARGO_COUNTS = 0; // 2 bytes for each type, the low digits first
export const CARGO_SIZE = 8;

// What the status panel shows, apart from the cargo. Counts are decimal digits, as Cargo.
export const STATS_CREDITS = 0; // 6 digits, in 3 bytes, the low digits first
export const STATS_LEVEL = 3; // 2 digits
export const STATS_FUEL = 4; // 0 to BAR_STEPS
export const STATS_HULL = 5; // 0 to BAR_STEPS
export const STATS_DIFFICULTY = 6; // levels completed, up to DIFFICULTY_MAX
export const STATS_COUNTDOWN = 7; // seconds left before docking, or 0
export const STATS_DELIVERED = 8; // 4 digits for each ore type
export const STATS_REQUIRED = 16; // the same
export const STATS_TRIPS = 24; // returns made on this level: 0 or 1 (meaning any)
export const STATS_TURRETS = 26; // turrets of this level still to be destroyed
export const STATS_TURRET_WAIT = 27; // updates until they arrive, or 0
export const STATS_GOAL = 28; // 1 if this level needs its turrets destroyed to finish
export const STATS_SIZE = 29;

// Which screen of the game is running
export const STATE_CURRENT = 0;
export const STATE_TIMER = 1; // updates counted towards the next change
export const STATE_WAVE = 2; // updates the screen has been clear for
export const STATE_TICKS = 3; // updates counted towards the next second of a countdown
export const STATE_CURSOR = 4; // the line chosen on the mothership screen
export const STATE_SIZE = 5;

// The password being typed on the title screen.
export const PASS_TEXT = 0; // 16 letters, each 0-31: an index into PASSWORD_LETTERS
export const PASS_POS = 16; // the letter under the cursor, 0-15
export const PASS_BAD = 17; // 1 once a code was tried and refused
export const PASS_SIZE = 18;
export const HELD_FLAG = 16; // the latest password held while the machine is on: 16 letters (as PASS_TEXT), then 1 if there is one
export const HELD_SIZE = 17;

// Pieces thrown off the ship by a collision
export const DEBRIS_FLAGS = REC_FLAGS;
export const DEBRIS_X = 1; // where the collision was, in whole pixels
export const DEBRIS_Y = 2;
export const DEBRIS_AGE = 3;
export const DEBRIS_SIZE = 4;

export class Struct {
  constructor(bytes, base) {
    this.bytes = bytes;
    this.base = base;
  }

  u8(offset) {
    return this.bytes[this.base + offset];
  }

  s8(offset) {
    return (this.u8(offset) << 24) >> 24;
  }

  u16(offset) {
    return this.u8(offset) | (this.u8(offset + 1) << 8);
  }

  s16(offset) {
    return (this.u16(offset) << 16) >> 16;
  }

  // Writes wrap, so signed and unsigned values use the same routine.
  set8(offset, value) {
    this.bytes[this.base + offset] = value;
  }

  set16(offset, value) {
    this.set8(offset, value);
    this.set8(offset + 1, value >> 8);
  }

  get active() {
    return (this.u8(REC_FLAGS) & FLAG_ACTIVE) !== 0;
  }
}

// The ore countdown after a return
export const TALLY_COUNTS = 0; // 4 counts still to show, 2 bytes of decimal digits each
export const TALLY_CREDITS = 8; // credits counted for each type, 3 bytes of digits
export const TALLY_TOTAL = 20; // 3 bytes
export const TALLY_BONUS = 23; // 3 bytes
export const TALLY_DUE = 26; // 1 while the bonus is still to be counted
export const TALLY_TYPE = 27; // the type being counted
export const TALLY_TIMER = 28; // updates to the next lot
export const TALLY_LOT = 29; // 1 on an update that counted a lot
export const TALLY_DONE = 30; // 1 when all is counted
export const TALLY_SIZE = 31;

// The buildings and the ore stock
export const BUILD_ZONE = 0; // the zone the player is in
export const BUILD_LEVELS = 1; // 18 levels: 3 buildings for each of 6 zones
export const BUILD_STOCK = 19; // 4 counts, 2 bytes of decimal digits each
export const BUILD_BUILT = 27; // 1 on an update that built, 2 if that completed the zone
export const BUILD_CURSOR = 28; // the zone the map's cursor is on
export const BUILD_TRAVEL = 29; // 1 if the map was opened from the mothership
export const BUILD_DELAY = 30; // updates before the map's frame may move again
export const BUILD_OPEN = 31; // a bit for each zone that is open
export const BUILD_SALE = 32; // a bit for each ship on sale (bit 1 Hauler, 2 Tank, 3 Fighter)
export const BUILD_NOTICE = 33; // 0, or the zone just completed + 1, until Space is pressed
export const BUILD_PAGE = 34; // 0 the buildings, 1 the ships: the two pages of the building screen; 2 on the map: a zone's screen
export const BUILD_BEATEN = 35; // a bit for each zone where such a level has been finished
export const BUILD_SIZE = 36;

// The tough asteroids' cycle (asteroids/tough.md): off, armed (the next wave is tough), or the
// tough wave is out. The time counts seconds of play in a zone that has a time.
export const TOUGH_ARMED = 0; // TOUGH_OFF, TOUGH_ARMED_NEXT or TOUGH_OUT
export const TOUGH_TICKS = 1; // updates counted towards the next second
export const TOUGH_SECONDS = 2; // seconds of play since the level began or the last tough wave
export const TOUGH_ALERT = 3; // 1 for the update in which the time ran out (the warning sound)
export const TOUGH_PLINK = 4; // 1 for an update in which a blast was over a tough asteroid
export const TOUGH_LATER = 5; // 1 once a tough wave has been cleared this level: the longer gap applies
export const TOUGH_SIZE = 6;

// The figures of the zone being played, and each zone's level counters (progression/zone-parameters.md).
export const ZONE_CEILING = 0; // the most difficulty steps a level in it reaches
export const ZONE_SPEED = 1; // quarters of speed added to new asteroids
export const ZONE_WAVE = 2; // asteroids in a wave at the lowest difficulty
export const ZONE_DELAY = 3; // updates the screen stays clear before the next wave
export const ZONE_DRIFT = 4; // ore drifts at sine value >> this
export const ZONE_LIFE = 5; // updates before loose ore disappears
export const ZONE_PAY = 6; // times CREDITS_PER_ORE
export const ZONE_TURRETS = 7; // turrets from TURRET_LEVEL (TURRET_LEVEL_LATE) on
export const ZONE_TURRET_HITS = 8; // rockets to destroy one
export const ZONE_TURRET_RANGE = 9; // how near a ship they fire at
export const ZONE_TURRET_EVERY = 10; // updates between shots
export const ZONE_FIGURES = 11; // bytes of a row of ZONE_TABLE, copied here when a zone is entered
export const ZONE_LEVEL = 11; // 6 bytes: the level of each zone, as 2 decimal digits
export const ZONE_STEP = 17; // 6 bytes: the difficulty steps reached in each zone
export const ZONE_SIZE = 23;
