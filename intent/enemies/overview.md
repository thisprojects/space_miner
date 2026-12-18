# Enemies: section overview

## Design
- Contested zones have enemy turrets. They are only harder: any zone can be chosen, but the
  starting ship struggles there.
- A turret is fixed in place and fires heat-seeking rockets at the ship.
- Turrets can be destroyed by the player's rockets and blasts. The Fighter is the ship for them
  (longest range, strongest rockets): the zones with turrets open after it goes on sale
  (`progression/overview.md`).
- Turrets do not shoot at asteroids. A homing rocket that strikes an asteroid damages it.
- Homing rockets must be cheap to draw and to update.

## Budget
Time is the limit, not RAM. A typical update leaves about 57,000 T-states, which sound also
needs (`docs/spectrum.md`, Whole-game timing). So: at most 2 turrets and 2 enemy rockets at
once, smaller waves where turrets are present, and every feature is measured at its own step
with a `contested` recorded game before it counts as done.

RAM: about 600 to 1,200 bytes of bank 2 for all three features (an estimate), against 2,005 free
free (`docs/memory.md`). If sound is wanted too, some tables need a paged bank.

## Build order
1. `homing-rockets.md`
2. `turrets.md`
3. `contested-zones.md`
