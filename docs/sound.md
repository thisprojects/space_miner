# Sound

The Spectrum 128 has an AY-3-8912 chip: three tone channels, one noise generator, a mixer and
one envelope. The game never makes a sound itself. It writes numbers into the chip's 14
registers, and the chip does the rest. The browser version emulates the chip, so the browser and
the Spectrum are driven by the same register values.

## The chip

`js/platform/ay.js` is the emulation. It is browser-only, and it is the one place the game may
use floating point (to make audio samples).

| Register | Holds |
|---|---|
| 0, 1 / 2, 3 / 4, 5 | Tone period of channel A / B / C: fine byte, then coarse (4 bits) |
| 6 | Noise period (5 bits) |
| 7 | Mixer: bit 0-2 tone off for A-C, bit 3-5 noise off for A-C. A **0** switches a sound **on** |
| 8, 9, 10 | Volume of A / B / C (0-15). Bit 4 set takes the volume from the envelope |
| 11, 12 | Envelope period (fine, coarse) |
| 13 | Envelope shape: continue 8, attack 4, alternate 2, hold 1. Writing it restarts the envelope |

- The chip clock is 1,773,400 Hz. A tone's pitch is `clock / (16 * period)`; for example period
  424 is 261 Hz (C4). Period 0 plays as 1.
- Noise shifts a 17-bit register (it repeats after 131,071 steps) every `2 * period` ticks of
  8 clocks.
- The envelope steps through 16 levels, one step every `2 * period` ticks. Shapes 0-7 do one
  run and fall silent; 8-15 repeat, alternate or hold as the bits say.
- A channel with both tone and noise switched off gives a steady output at its volume. The real
  chip does the same.
- The 16 volume steps are about 3 dB apart.

`AyChip` works in ticks of 8 clocks: `write(reg, value)`, `tick()` and `render(out, sampleRate)`,
which runs enough ticks to fill an array of samples. Tests step it a tick at a time.

## In the browser

`js/platform/sound.js` (`Sound`) starts the audio and passes writes through: `write(reg, value)`
is the same call as a Z80 `out` pair. `ay-worklet.js` runs the chip in the audio thread.

- Browsers allow audio only after a key press, so `main.js` calls `sound.resume()` on every key
  down, and the first one starts it. Writes made before that are kept (up to 256) and sent when
  it is ready.
- **X** mutes and unmutes.
- Sound never touches the game state, so it cannot change a game or its timing.
- `sound-test.html` plays a tone, a chord, noise and each envelope shape, to hear the chip.

## The effects player

`js/game/effects.js` and `z80/game/effects.asm` (`Effects`). Game code asks for an effect by
number; each update the player turns the effects now playing into the values for AY registers
0-10, kept in the record (`SND_REGS`). The platform then writes them: `Sound.sendRegisters` in the
browser (only the ones that changed), `sound_flush` on the Spectrum (all 11, to ports `0xFFFD`
and `0xBFFD`). The game never sees the chip, and a seed and the same requests give the same
register values on both.

An effect is one 8-byte row of a table, with no multiply to find it (`id << 3`):

| Field | Meaning |
|---|---|
| `FX_PRIORITY` | 1-255. A higher one takes a channel from a lower |
| `FX_LENGTH` | updates it plays, 1-255 |
| `FX_PERIOD` | the tone period it starts at, 12 bits (0: no tone) |
| `FX_SLOPE` | signed, added to the period every update: a falling or rising sound |
| `FX_VOLUME` | the volume it starts at, 0-15 |
| `FX_FADE` | updates between drops of 1 in volume (0: constant) |
| `FX_NOISE` | the noise period, 1-31 (0: no noise) |

This is smaller than a table of register values for every step: a whole effect is 8 bytes. It
cannot make an effect whose pitch jumps about; those would need more fields.

| Routine | Takes | Does |
|---|---|---|
| `effects_reset` | `HL` record | every channel free, the chip silent |
| `effects_request` | `HL` record, `DE` table, `A` effect | starts it; carry set if it did |
| `effects_update` | `HL` record, `DE` table | one update: registers from the channels, then each effect moves on |
| `sound_flush` | `HL` the registers | writes registers 0-10 to the chip |

- **Channels.** Three effects play at once, on AY channels A, B and C. A request takes the first
  free channel. If all are busy it takes the one playing the lowest priority, but only if that is
  lower than its own: an equal or lower priority is dropped, and a higher one is never replaced.
- **Asking again.** A request for an effect that is already playing is ignored. So a looping sound
  such as the engine is asked for on every update while it is wanted: it plays on, and starts again
  when it runs out.
- **Noise** has one period for the whole chip. The last channel with noise sets it, and it keeps
  its value when none does.
- A tone period wraps at 12 bits and a volume stops at 0.

**Size and cost on the Spectrum** (measured in Fuse, contention included): the code, the
record and the register write take **432 bytes** of bank 2. An update takes about **2,100
T-states** with all three channels busy, and about **2,800** with `sound_flush`: 2% of an update
and about 5% of the 55,000 T-states left in typical play. The effects table is extra, at 8 bytes an
effect. The Fuse tests cannot read the chip, so `sound_flush` is tested only to leave the
records alone; the register values are checked, and the port numbers and order are not.

## Still to come

The effects themselves, and the title music (`intent/sound/`).
