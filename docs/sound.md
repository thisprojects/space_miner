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
| `FX_SLOPE` | signed, added to the period: a falling or rising sound |
| `FX_VOLUME` | the volume it starts at, 0-15 |
| `FX_FADE` | updates between drops of 1 in volume (0: constant) |
| `FX_NOISE` | the noise period, 1-31 (0: no noise), plus the two flags below |

This is smaller than a table of register values for every step: a whole effect is 8 bytes. It
cannot make an effect whose pitch jumps about freely; those would need more fields. Two flags in
`FX_NOISE` give the three shapes the game needs:

- `FX_OCTAVE` (`0x80`): the period is halved, an octave up, while bit 2 of (updates left - 1) is
  set. With a length of 12 that is low, high, low, 4 updates each; with 8, high then low.
- `FX_ECHO` (`0x20`): the volume is cut by 0, 2, 4 and 6 over each run of 4 updates (by the updates
  left, as above), so the note is plucked again every 4 updates, and the fade makes each pluck
  quieter than the last. It sounds like an echo.
- `FX_GAPS` (`0x40`): silent on the updates where the number left is even. With a length of 5
  that is three beeps.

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
T-states** with all three channels busy, and about **3,100** with `sound_flush`: 2% of an update
and about 5% of the 57,000 T-states left in typical play. The effects table is extra, at 8 bytes an
effect. The Fuse tests cannot read the chip, so `sound_flush` is tested only to leave the
records alone; the register values are checked, and the port numbers and order are not.

## The sound effects

`js/game/events.js` and `z80/game/events.asm` decide when a sound plays. They do not touch the
game: after the game's own update they compare its records with how they were at the last update
(kept in a `Heard` record) and ask the effects player for a sound. No game code knows about
sound, and nothing here changes a game or its replay. The effects are rows of `EFFECT_TABLE`,
which `tools/tables.js` writes for both versions (152 bytes), numbered `EFFECT_*` in the constants.

| Effect | When | Priority |
|---|---|---|
| `WARNING` | the ship is flying with fuel or hull low: at once, then every 10 seconds (below) | 10 |
| `COUNTDOWN` | each second of the return countdown | 8 |
| `HIT` | the hull dropped (a crash or your own blast) | 6 |
| `LEVEL_COMPLETE` | the mothership screen opens with the level done | 6 |
| `EXPLOSION` | a blast starts (and the ship's wreck) | 5 |
| `LAUNCH` | a rocket leaves the ship | 4 |
| `TURRET_FIRE` | a turret's rocket appears: a low, rough falling whoosh (8 updates, period 260 falling 18 an update, noise 14); both turrets sound the same | 4 |
| `LASER_ON` | the targeting laser goes on: three quick beeps (period 252, 440 Hz) | 4 |
| `LASER_OFF` | the laser goes off, by L or by thrusting: two tones, 220 Hz (period 504) then the beeps' pitch | 4 |
| `BUY` | the credits change on the mothership screen | 4 |
| `PICKUP` | ore is picked up | 3 |
| `TOUGH` | the asteroids turn tough (the time ran out): a rising run of 16 updates, with `FX_ECHO` | 5 |
| `PLINK` | a rocket's blast is over a tough asteroid and breaks nothing: a short high plink (3 updates) | 3 |
| `PLOUGH` | the Tank's plough breaks a quarter, each update it does: a short dull crunch (5 updates, period 1,400, noise) | 2 |
| `COIN` | each lot of the ore countdown: a short rising note | 5 |
| `FANFARE` | a building completes its zone (with `BUY`): a rising run of plucks over 24 updates, period falling from 240 by 7 an update, with `FX_ECHO` | 6 |
| `VICTORY` | a building completes the last zone (with `BUY`, instead of `FANFARE`): the same rising plucks, twice as long: 48 updates, period falling from 300 by 5, volume 14 dropping every 6 updates, `FX_ECHO` | 7 |
| `PING` | the frame moves to another zone on the zone map: a low, soft note (about 370 Hz) plucked 3 times in 12 updates, each pluck quieter: an echo (`FX_ECHO`) | 4 |
| `ENGINE` | the ship is thrusting. Asked for on every update, it plays on without a gap | 1 |

- Warnings have the highest priorities, so they are heard over the engine and explosions.
- `WARNING` is a short alarm: low, high, low, an octave apart (880 and 1,760 Hz).
- Moving the laser's mark makes no sound.
- **Low fuel and hull.** Fuel is low below `FUEL_LOW_BAR` (16) of its bar, and the hull below
  `HULL_LOW_BAR` (24). `WARNING` plays once when either becomes low, again if the other joins
  it, and then every `WARNING_PERIOD` (250 updates, 10 seconds) while either stays low. After
  each one the low bar and its label flash red for `WARNING_FLASH` (48 updates, about 2
  seconds): three flashes. The events keep the timer, and say which bars are red in
  `HEARD_FLASH`, which the panel is given to draw. It is the one thing sound tells the screen.
- The title and game over screens make no sound. Nor does the update on which the screen changes,
  so reaching the mothership screen does not sound as a purchase, and the new game does not sound
  as a pickup.
- Ore lost to a crash or a blast is not a pickup: when the hull drops, only `HIT` sounds.
- To add an effect: add a number in `constants.js` and `constants.asm`, a row in `tools/tables.js`,
  and a check in both `events` files. `tests/events.test.js` and `tests/spectrum/events.fuse.js`
  then show whether the two versions agree.

**Cost on the Spectrum** (Fuse, contention included): the effects, events and `sound_flush` take
about **1,100 bytes** of bank 2 with their records, table and the flashing bars, and **about
4,000 T-states** an update when nothing is happening and **about 5,400** in a busy one (3.8% of
an update; about 9% of the 57,000 T-states left in typical play). The turret's shot added about 200 (counting the enemy rockets). A request for an effect that is
already playing is a short scan, so the engine costs little after its first update.

## The title music

`js/game/music.js` and `z80/game/music.asm` (`Music`) play a tune on the title screen. It stops
when the game starts, because the effects then write all the registers, and it begins again
from the start the next time the title shows. Nothing plays it during the game.

**Making the tune.** Write it in the Music Editor of `zx-editor`, use its "Export ASM" button,
save the file as `music/title.asm` and run:

```sh
node tools/music.js   # writes js/game/tune.js and z80/game/tune.asm
node --test           # checks that packing kept every row
node tools/build-spectrum.js
```

The file there now is a short placeholder. The player plays notes, instruments (their volume
envelopes) and fixed volumes. Like the editor's own exported player, it ignores the effect columns
and noise. It takes at most 16 instruments.

**Timing.** The tune is ticked once a PAL frame (50 Hz), twice in each update: on the Spectrum
before and after a `halt`, in the browser with a 20 ms timer. A row lasts exactly "ticks per row"
frames. The editor's exported assembly player waits one frame more than that, so its tunes play a
little slower than here. Browsers allow no sound until a key is pressed, so on the first visit the
title is silent until then (any key but Space, which starts the game).

**Packed form.** The export uses 5 bytes for every row of every channel. The packed tune is one
run of bytes holding only what happens, with offsets from its start (the same in both versions):
a 10-byte header (`TUNE_*`), the order, 17 bytes an instrument, a period for each note the tune
uses, 7 bytes a pattern, and each channel's bytes:

| Byte | Meaning |
|---|---|
| `0x00-0x5F` | a note: its place in the tune's periods. It ends the row |
| `0x60` | note off. It ends the row |
| `0x80` + 1-63 | that many rows with nothing new |
| `0xC0` + 0-15 | the instrument, for the notes from here on |
| `0xD0` + 0-15 | a fixed volume, for the next note only |

**Size.** The placeholder (2 patterns of 32 rows, 3 channels) is **237 bytes**; its export holds
960 bytes of rows and 192 of periods. A note costs 1 byte, plus 1 for the wait after it, so a
longer tune of 500 notes would be about 1.2 KB. With the player and its record, the music takes
**733 bytes**, all in the slow block at `0x6000` (`docs/memory.md`), which has room for a much
longer tune. Its time is not measured: it runs only on the title, where little else does.
