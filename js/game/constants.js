// Portable constants. The Z80 tree uses the same names as EQUs.
export const SCREEN_WIDTH = 256;
export const SCREEN_HEIGHT = 192;
export const UPDATE_HZ = 25;

export const PLAYFIELD_HEIGHT = 160; // the status panel is below
export const ANGLE_STEPS = 32;

// Most line pixels drawn in one update, from timing on the Spectrum (docs/spectrum.md).
export const LINE_PIXEL_LIMIT = 500;

// Ship handling. Speeds are 8.8 fixed point pixels per update.
export const SHIP_MAX_SPEED = 512; // on each axis
export const SHIP_THRUST_SHIFT = 2; // thrust is the sine table value shifted down by this
export const SHIP_DRAG_SHIFT = 6; // drag takes 1/64 of the speed each update
export const SHIP_SCOUT = 0; // the four ships, as numbered in the fleet and in BUILD_SALE
export const SHIP_HAULER = 1;
export const SHIP_TANK = 2;
export const SHIP_FIGHTER = 3;
export const SHIP_TYPES = 4;
export const SHIP_TYPE_SIZE = 43; // a type's turning, burn and reach, 32 thrust values, the plough flag, its rocket's speed, range and blast size, and its 4 hit vertices
export const SHIP_OUTLINE_SIZE = 576; // 32 angles of 9 points (8, and the nose again)
export const SHIP_RADIUS = 10; // the ship is drawn within this many pixels of its centre

// Fewest updates between an asteroid's rotation steps. Up to 3 more are added at random.
export const ASTEROID_SPIN_MIN = 4;

export const ASTEROID_RADIUS = 16; // as SHIP_RADIUS; matches the shape tables

// Targeting laser
export const BLAST_RADIUS = 12; // of the basic rocket, marked around the target
export const SOUND_CHANNELS = 3; // effects playing at once, one on each AY channel
export const AY_REG_COUNT = 11; // the AY registers the effects set: tone, noise, mixer, volume
export const LASER_SPEED = 3; // pixels the cursor moves in each update
export const LASER_START_SHIFT = 1; // a new cursor starts sine value >> this ahead of the ship

// A separated quarter is pushed away at sine value >> this, in 1/256 pixels per update.
export const SPLIT_PUSH_SHIFT = 1;

// The basic rocket
export const ROCKET_SPEED = 4; // pixels along its path in each update
export const ROCKET_RANGE = 90; // the Scout's, in pixels; no ship's can pass ROCKET_RANGE_MAX
export const ROCKET_SPEED_MAX = 7; // no ship's rocket, with the munitions factory, goes faster
export const ROCKET_RANGE_MAX = 127; // a byte of fuel, in half pixels
export const BLAST_SIZE_MAX = 3; // blast sizes 0 to 3, radii 9, 12, 15 and 18 (BLAST_RADII)
export const BLAST_RINGS_MIN = 3; // rings the smallest blast shows (each is 3 pixels wider than the last); a bigger one shows one more for each size
export const STRIKE_ASTEROID = 15; // what an asteroid adds to a rocket's speed: the reach of the Z80 pre-filter
export const ASTEROID_HIT_RADIUS = 14; // at most 15
export const QUARTER_CENTRE_DISTANCE = 9; // from an asteroid's centre: what a blast reaches

export const EXPLOSION_UPDATES = 4; // how long the ring takes to reach the blast radius

// Loose ore
export const ORE_LIFETIME = 250; // updates before a piece disappears, at most 255 (10 s)
export const ORE_RADIUS = 2; // of the shapes, and what a rocket must come within
export const ORE_DRIFT_SHIFT = 2; // a piece drifts at sine value >> this
export const ORE_COLLECT_RADIUS = 7; // how near the ship's centre a piece is picked up

export const BAR_STEPS = 80; // a full fuel or hull bar in the panel, one step to a pixel

// Fuel. The tank is BAR_STEPS << FUEL_BAR_SHIFT, so the panel bar needs only a shift.
export const FUEL_MAX = 1280;
export const FUEL_BAR_SHIFT = 4;
export const FUEL_THRUST_USE = 1; // in each update of thrust: a full tank gives 51 seconds

// Hull damage
export const HULL_MAX = 80; // the same as BAR_STEPS, so the panel bar shows it directly
export const COLLISION_DAMAGE = 20; // four collisions destroy a full hull
export const BLAST_DAMAGE = 27; // three blasts
export const SAFE_UPDATES = 25; // after a collision, no other for this long

// Enemy homing rockets (enemies/homing-rockets.md). They fly at 3 times SIN_TABLE, about 1.5
// pixels an update, under the ship's top speed of 2 on each axis, and turn one step in 3 updates.
export const ENEMY_TURN_EVERY = 3;
export const ENEMY_ROCKET_LIFE = 100; // updates: about 150 pixels, 4 seconds
export const ENEMY_ROCKET_DAMAGE = 16; // five hits destroy a full hull
export const ENEMY_ROCKET_RADIUS = 6; // how near the middle of the ship it must come to hit
// Turrets (intent/enemies/turrets.md): first guesses, to tune by play.
export const TURRET_LEVEL = 0x03; // turrets come from this level of a zone, as decimal digits
export const TURRET_LEVEL_LATE = 0x01; // and from this one in the zones numbered TURRET_ARMOURED_ZONE and up
export const TURRET_ARRIVAL = 250; // updates after the level starts, or a launch (10 seconds)
export const TURRET_ARMOURED_ZONE = 3; // zones of this number up (DELTA, EPSILON, ZETA) have armoured turrets
export const TURRET_WAVE_MOST = 2; // asteroids in a wave while a zone with every turret slot has any left
export const TURRET_PIERCE = 2; // the blast size that armour takes: the Fighter's
export const TURRET_HIT_POINTS = 2; // rockets to destroy one
export const TURRET_RANGE = 80; // it fires at a ship this near, across and down
export const TURRET_INTERVAL = 75; // updates between shots, at least (3 seconds)
export const TURRET_JITTER = 31; // up to this many more, at random: all ones
export const TURRET_RADIUS = 6; // a player's rocket this near goes off on it
export const TURRET_CRASH_RADIUS = 12; // the ship this near flies into it

export const GAME_OVER_DELAY = 50; // updates the wreck is shown before the game over screen

// Levels. Difficulty rises by one step each level, up to DIFFICULTY_MAX.
export const ORE_REQUIRED_MIN = 2; // of each type at level 1, and one more each step
export const ORE_REQUIRED_SPREAD = 3; // a mask: up to this many more, at random
export const DIFFICULTY_MAX = 15;
export const WAVE_SIZE_MIN = 2; // asteroids in a wave at level 1
export const WAVE_SIZE_MAX = 3; // set by the Spectrum timing
export const SPEED_STEPS_MAX = 3; // each adds a quarter to the speed of new asteroids

// Waves
export const WAVE_DELAY = 25; // updates the screen stays clear before the next wave
export const WAVE_SAFE_DISTANCE = 39; // new asteroids are further than this; at most 39

// Returning to the mothership. Credits are written in hex so that each digit is a decimal
// digit: 0x0010 is ten credits.
export const RETURN_SECONDS = 5; // the countdown, at most 9
export const CREDITS_PER_ORE = 0x0010;
export const MISSION_BONUS = 0x0100; // for a whole level on the first trip

// Buying at the mothership. Prices are in decimal digits, as CREDITS_PER_ORE.
export const FUEL_PRICE = 0x0001; // for one step of the fuel bar
export const REPAIR_PRICE = 0x0001; // for one point of hull
export const BUY_STEPS = 8; // bought with one press: a tenth of a bar
export const FREE_FUEL = 320; // a tank below this is topped up to it, for nothing

export const DEBRIS_UPDATES = 10; // how long pieces fly from the ship after a collision

// Pool sizes
export const MAX_ASTEROIDS = 8;
export const MAX_ROCKETS = 2; // four did not fit the update with the laser on (docs/spectrum.md)
export const MAX_ORE = 8;
export const MAX_EXPLOSIONS = 4;
export const MAX_ENEMY_ROCKETS = 2; // a turret's rockets in flight (enemies/overview.md)
export const MAX_TURRETS = 2;

// Sound effects, by number in EFFECT_TABLE (js/game/tables.js).
export const EFFECT_ENGINE = 0;
export const EFFECT_LASER_ON = 1;
export const EFFECT_PICKUP = 2;
export const EFFECT_LAUNCH = 3;
export const EFFECT_BUY = 4;
export const EFFECT_EXPLOSION = 5;
export const EFFECT_HIT = 6;
export const EFFECT_LEVEL_COMPLETE = 7;
export const EFFECT_COUNTDOWN = 8;
export const EFFECT_WARNING = 9;
export const EFFECT_LASER_OFF = 10;
export const EFFECT_COIN = 11;
export const EFFECT_PING = 12; // the map's frame moves to another zone
export const EFFECT_FANFARE = 13; // a zone is completed
export const EFFECT_PLOUGH = 14; // the Tank's plough breaks a quarter
export const EFFECT_TOUGH = 15; // the asteroids turn tough
export const EFFECT_PLINK = 16; // a blast over a tough asteroid
export const EFFECT_VICTORY = 17; // the last zone is completed
export const EFFECT_TURRET_FIRE = 18; // a turret fires a rocket
export const EFFECT_COUNT = 19;
export const FUEL_LOW_BAR = 16; // below this many steps of the fuel bar, a warning sounds
export const HULL_LOW_BAR = 24; // and below this many of the hull
export const WARNING_PERIOD = 250; // updates between warnings while either is low: 10 seconds
export const WARNING_FLASH = 48; // updates the low bar flashes red after one: about 2 seconds
export const FLASH_FUEL = 1; // in HEARD_LOW and HEARD_FLASH
export const FLASH_HULL = 2;

// The title tune, packed by tools/music.js. It starts with a header: ticks in a row, the
// length of the order, then the offsets (2 bytes each) of the order, the instruments, the
// note periods and the patterns.
export const TUNE_HEADER_SIZE = 10;
export const TUNE_ORDER = 2;
export const TUNE_INSTRUMENTS = 4; // each a loop step and 16 volumes
export const TUNE_PERIODS = 6;
export const TUNE_PATTERNS = 8; // each the rows, then 3 offsets to the channels' bytes
// The bytes of a channel: below TUNE_NOTE_OFF a note, then these.
export const TUNE_NOTE_OFF = 0x60;
export const TUNE_WAIT = 0x80; // + 1-63 rows with nothing new
export const TUNE_INSTRUMENT = 0xc0; // + 0-15, for the notes from here on
export const TUNE_VOLUME = 0xd0; // + 0-15, a fixed volume for the next note

// The ore countdown screen
export const TALLY_STEP = 3; // updates between pieces of one type
export const TALLY_PAUSE = 12; // and before the first piece of a type

// Zones and buildings
export const ZONES = 6; // zones to build up
export const BUILDINGS = 3; // in each zone: shipyard, fuel refinery, munitions factory
export const BUILDING_LEVELS = 3;
export const BUILD_SHIPYARD = 0;
export const BUILD_REFINERY = 1;
export const BUILD_FACTORY = 2;
export const MAP_DELAY = 14; // updates (over half a second) between moves of the map's frame
export const MAP_ACROSS = 3; // zones in each row of the map
export const PAGE_WIN = 4; // BUILD_PAGE on the victory page, after the notice of the last zone completed
export const PAGE_CODE = 3; // BUILD_PAGE on the building screen's code page: the password
export const PAGE_ZONE = 2; // BUILD_PAGE while the map shows a zone's screen (0 and 1 are the building screen's pages)
export const OVER_CONTINUE = 0; // STATE_CURSOR on the game over screen: restore the held password
export const OVER_TITLE = 1;
