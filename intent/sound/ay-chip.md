# AY chip in the browser

Status: draft
Depends on: foundation (project setup)
Estimated size: 350 lines

## Intent
The prototype sounds like the Spectrum 128.

## Scope
- In: emulating tone, noise, mixer, volume and envelope registers; audio output; mute.
- Out: effects and music.

## Target hardware
Browser only, in `platform/`; the real chip does this on the Spectrum. It may use floating
point for audio output. The Web Audio API is built in, so no libraries are needed.

## Acceptance criteria
- [ ] All sound registers behave as on the chip, at the Spectrum 128 clock rate.
- [ ] Audio starts after the first key press, as browsers require.
- [ ] Sound does not affect game timing or results.

## Tests
Samples for known register values: pitch, noise sequence, volume and envelope shapes.

## Documentation
Registers and clock rate, in `docs/sound.md`.
