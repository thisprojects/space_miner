// What the player is asking for, one bit per action. Game code sees only this: never keys.
import { Struct } from './structs.js';

export const ACTION_UP = 0x01;
export const ACTION_DOWN = 0x02;
export const ACTION_LEFT = 0x04;
export const ACTION_RIGHT = 0x08;
export const ACTION_FIRE = 0x10;
export const ACTION_LASER = 0x20;
export const ACTION_ROCKET_TYPE = 0x40;
export const ACTION_MOTHERSHIP = 0x80;

export const INPUT_HELD = 0; // down during this update
export const INPUT_PRESSED = 1; // went down since the last update
export const INPUT_SIZE = 2;

export class Input extends Struct {
  constructor(bytes = new Uint8Array(INPUT_SIZE), base = 0) {
    super(bytes, base);
  }

  isHeld(action) {
    return (this.u8(INPUT_HELD) & action) !== 0;
  }

  wasPressed(action) {
    return (this.u8(INPUT_PRESSED) & action) !== 0;
  }
}
