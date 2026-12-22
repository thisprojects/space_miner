# Sound effects

Status: done
Depends on: effects-player, and the features that trigger each sound
Estimated size: 300 lines

## Intent
The player hears what is happening.

## Scope
| Group | Effects |
|---|---|
| Ship and weapons | Engine, rocket launch, explosion |
| Collect and collide | Ore pickup, hull hit |
| Warnings | Low fuel or hull (one sound), return countdown |
| Menus | Laser on and off, buying, level complete |

## Decisions
- Low fuel and low hull share one alarm (low, high, low, an octave apart), repeated every 10 seconds, with the low bar flashing
  red for about 2 seconds. A warning that never stopped was too annoying.
- A turret's shot sounds when its rocket appears (`turret-fire.md`); a turret arriving does not.
- The laser sounds as it goes on (three quick beeps at 440 Hz) and off (220 Hz, then 440 Hz), not as its
  mark moves. They were two octaves higher (1,760 and 880 Hz) until 2026-12-22, which clashed with the alarm (880 and 1,760 Hz).

## Target hardware
Tables only. The engine sound repeats while thrusting and has the lowest priority.
Warnings have the highest.

## Acceptance criteria
- [x] Each event plays its effect.
- [x] Warnings can be heard over engine and explosion noise.

## Tests
Each game event requests the right effect.

## Documentation
Effect list and priorities, in `docs/sound.md`.
