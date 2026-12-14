// Portable constants. The Z80 tree uses the same names as EQUs.
export const SCREEN_WIDTH = 256;
export const SCREEN_HEIGHT = 192;
export const UPDATE_HZ = 25;

export const PLAYFIELD_HEIGHT = 160; // the status panel is below
export const ANGLE_STEPS = 32;

// Most line pixels drawn in one update. An estimate until timed on the Z80.
export const LINE_PIXEL_LIMIT = 600;

// Pool sizes
export const MAX_ASTEROIDS = 8;
export const MAX_ROCKETS = 4;
export const MAX_ORE = 8;
