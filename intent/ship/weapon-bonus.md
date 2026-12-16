# The Fighter's weapons

Status: draft
Depends on: types, weapons (rockets)
Estimated size: 150 lines

## Intent
The Fighter hits more: faster rockets, which reach any mark.

## Scope
- In: rocket speed and range as part of the ship type.
- Out: rocket types and their blast radius (`weapons/rocket-types.md`).

## Behaviour
| | Fighter | Others |
|---|---|---|
| Rocket speed | 6 pixels an update | 4 |
| Range | no limit: any mark | 120 pixels |

A mark is never more than about 170 pixels away, the shorter way round, so no limit is needed for
the Fighter: its rocket stops at the mark or at what it strikes. Every pixel is still checked, so
nothing is jumped over.

## Target hardware
Skipping the range limit is free. A faster rocket checks 6 pixels an update in place of 4, and
the Spectrum's quick rejection of far asteroids (`STRIKE_REACH`, speed + 15) widens with it. Two
rockets in flight are timed before this is done; if they do not fit, the speed comes down to 5.

## Acceptance criteria
- [ ] The Fighter's rocket reaches the furthest mark there is.
- [ ] It strikes the first thing in its way, at its higher speed.
- [ ] Other ships' rockets are as now.
- [ ] The cost of two Fighter rockets is measured and recorded.

## Tests
The furthest marks in each direction, a small target on the path, and the other ships' range.

## Documentation
`docs/weapons.md`.

## Open questions
How rocket types combine with this: a type's speed and range could add to the ship's, or the
Fighter's could stand alone. A long range type would give the Fighter nothing.
