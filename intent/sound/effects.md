# Sound effects

Status: draft
Depends on: effects-player, and the features that trigger each sound
Estimated size: 300 lines

## Intent
The player hears what is happening.

## Scope
| Group | Effects |
|---|---|
| Ship and weapons | Engine, rocket launch, explosion |
| Collect and collide | Ore pickup, hull hit |
| Warnings | Low fuel, low hull, return countdown |
| Menus | Laser cursor, buying, level complete |

## Target hardware
Tables only. The engine sound repeats while thrusting and has the lowest priority.
Warnings have the highest.

## Acceptance criteria
- [ ] Each event plays its effect.
- [ ] Warnings can be heard over engine and explosion noise.

## Tests
Each game event requests the right effect.

## Documentation
Effect list and priorities, in `docs/sound.md`.
