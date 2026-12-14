// Browser only: turns key events into the input bytes, once per update.
import {
  ACTION_UP, ACTION_DOWN, ACTION_LEFT, ACTION_RIGHT, ACTION_FIRE, ACTION_LASER,
  ACTION_ROCKET_TYPE, ACTION_MOTHERSHIP, INPUT_HELD, INPUT_PRESSED,
} from '../game/input.js';

// By key position (KeyboardEvent.code), so other keyboard layouts keep the same shape.
export const KEY_ACTIONS = {
  KeyW: ACTION_UP,
  KeyS: ACTION_DOWN,
  KeyA: ACTION_LEFT,
  KeyD: ACTION_RIGHT,
  Space: ACTION_FIRE,
  KeyL: ACTION_LASER,
  KeyR: ACTION_ROCKET_TYPE,
  KeyM: ACTION_MOTHERSHIP,
};

const actionFor = (code) => (Object.hasOwn(KEY_ACTIONS, code) ? KEY_ACTIONS[code] : 0);

export class Keyboard {
  constructor() {
    this.down = 0; // actions whose key is down now
    this.tapped = 0; // actions pressed since the last read
  }

  // Both return true if the key is one of the game's.
  keyDown(code) {
    const action = actionFor(code);
    if (action === 0) return false;
    // A key that repeats is already down, so it is not a new press.
    this.tapped |= action & ~this.down;
    this.down |= action;
    return true;
  }

  keyUp(code) {
    const action = actionFor(code);
    if (action === 0) return false;
    this.down &= ~action;
    return true;
  }

  // Call when the window loses focus, as the key releases will not arrive.
  releaseAll() {
    this.down = 0;
  }

  // Fill `input` for one update. A tap shorter than an update counts as held for that one.
  read(input) {
    input.set8(INPUT_HELD, this.down | this.tapped);
    input.set8(INPUT_PRESSED, this.tapped);
    this.tapped = 0;
  }
}
