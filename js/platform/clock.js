// Decides when the next update runs. Browser only: on the Spectrum the frame interrupt
// does this. Times are in milliseconds and are passed in, so tests need no real clock.
import { UPDATE_HZ } from '../game/constants.js';

export const UPDATE_MS = 1000 / UPDATE_HZ; // two PAL frames
export const OVERRUN_MS = 20; // an update over budget lasts one frame longer

export class Clock {
  // update() runs one game update and returns true if it went over budget.
  constructor(update) {
    this.update = update;
    this.paused = false;
    this.overrun = false;
    this.stepWanted = false;
    this.due = null; // null: run at the next tick
  }

  togglePause() {
    this.paused = !this.paused;
    this.stepWanted = false;
    this.due = null;
  }

  // Ask for exactly one update while paused.
  step() {
    if (this.paused) this.stepWanted = true;
  }

  // Call once per display refresh. Runs at most one update.
  tick(now) {
    if (this.paused) {
      if (!this.stepWanted) return;
      this.stepWanted = false;
      this.overrun = this.update();
      return;
    }
    if (this.due === null) this.due = now;
    if (now < this.due) return;
    // A whole update or more behind (slow or hidden tab): start again from now.
    if (now - this.due >= UPDATE_MS) this.due = now;
    this.overrun = this.update();
    this.due += this.overrun ? UPDATE_MS + OVERRUN_MS : UPDATE_MS;
  }
}
