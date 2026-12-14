# Game loop, overruns and stepping

Status: done
Depends on: project-setup
Estimated size: 250 lines

## Intent
A fixed 25 Hz update that slows down as the hardware would, and can be paused.

## Scope
- In: fixed update, overrun flag and slowdown, pause, single step.
- Out: counting pixels (`display/`).

## Target hardware
On the Spectrum an update is two frames. The browser will not slow down by itself, so the
prototype must do it: an update over the pixel limit lasts three frames (60 ms) and not
two. This is a proposal based on estimates, not measured timing.

## Acceptance criteria
- [x] Updates run at 25 Hz whatever the display refresh rate.
- [x] No catching up after a slow or hidden tab.
- [x] An overrun is visible on screen and delays the next update.
- [x] While paused, one key advances exactly one update.

## Tests
Timing logic driven by a fake clock.

## Documentation
Loop behaviour and controls, in `docs/foundation.md`.
