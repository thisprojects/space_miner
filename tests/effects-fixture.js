// A small effect table for the effects player's tests, in the table's byte layout.
import {
  FX_PRIORITY, FX_LENGTH, FX_PERIOD, FX_SLOPE, FX_VOLUME, FX_FADE, FX_NOISE, FX_SIZE,
} from '../js/game/structs.js';

export function effect({
  priority, length, period = 0, slope = 0, volume, fade = 0, noise = 0,
}) {
  const bytes = new Uint8Array(FX_SIZE);
  bytes[FX_PRIORITY] = priority;
  bytes[FX_LENGTH] = length;
  bytes[FX_PERIOD] = period & 0xff;
  bytes[FX_PERIOD + 1] = period >> 8;
  bytes[FX_SLOPE] = slope;
  bytes[FX_VOLUME] = volume;
  bytes[FX_FADE] = fade;
  bytes[FX_NOISE] = noise;
  return bytes;
}

export const ENGINE = 0;
export const LAUNCH = 1;
export const EXPLOSION = 2;
export const PICKUP = 3;
export const WARNING = 4;
export const HIT = 5;
export const WRAP_UP = 6;
export const WRAP_DOWN = 7;
export const LAUNCH_TOO = 8; // the same priority as LAUNCH
export const ECHO = 9; // plucked three times, each quieter
export const EFFECT_COUNT = 10;

export const TABLE = Uint8Array.from([
  effect({ priority: 1, length: 4, period: 0x200, volume: 6 }),
  effect({ priority: 5, length: 10, period: 0x100, slope: 12, volume: 12, fade: 3 }),
  effect({ priority: 8, length: 25, volume: 15, fade: 2, noise: 20 }),
  effect({ priority: 4, length: 6, period: 0x90, slope: -6, volume: 10, fade: 2 }),
  effect({ priority: 10, length: 12, period: 0x150, volume: 13 }),
  effect({ priority: 7, length: 12, period: 0x300, slope: -20, volume: 14, fade: 1, noise: 8 }),
  effect({ priority: 3, length: 200, period: 0xff0, slope: 100, volume: 15, fade: 7 }),
  effect({ priority: 2, length: 255, period: 0x10, slope: -128, volume: 8, fade: 255 }),
  effect({ priority: 5, length: 8, period: 0x80, slope: 1, volume: 9, fade: 4, noise: 3 }),
  effect({ priority: 4, length: 12, period: 0x12c, volume: 14, fade: 1, noise: 0x20 }),
].flatMap((e) => [...e]));
