# Ship rockets

Status: draft
Depends on: rockets, blast, ship (types)
Estimated size: 200 lines
Replaces: the rocket types and ammunition (R key) of the earlier draft

## Intent
Each ship fires its own rocket, so swapping ships changes how the player shoots, with nothing
more to manage.

## Scope
- In: speed, range and blast radius as fields of the ship type; the munitions factory's
  upgrades on top of them; the Fighter's rockets as the best.
- Out: choosing a rocket, ammunition, the R key and the ammunition screen: all gone.

## Behaviour
- The rocket the player fires is the current ship's (`ship/types.md` has the figures). A mark
  beyond the ship's range is reached no further: the rocket explodes where its range ends.
- The Fighter has the longest range (any mark), the fastest rockets and the largest blast.
  The Tank's are short, slow and small: it is for ramming.
- The munitions factory raises every ship's rocket a step for each level, in this order: speed,
  then range, then blast radius. The Fighter's stays ahead of the others'.
- A blast radius is one of a few sizes, each with its own ring table (`explosions.md`).

## Target hardware
Three bytes in each ship record, copied with the rest on a swap. The munitions bonus is two
bytes of the buildings record, added where a rocket is launched. A bigger blast needs one more
ring table: about 32 bytes each.

## Acceptance criteria
- [ ] Each ship's rocket has its speed, range and blast radius.
- [ ] A mark beyond the range explodes at the range.
- [ ] Each munitions level changes the rocket in the order above, for every ship.
- [ ] The Fighter's rocket outranges and out-blasts every other ship's at every munitions level.

## Tests
Each ship's figures; range limits; each munitions level; swapping ships mid-game.

## Documentation
The figures and how to add a ship's rocket, in `docs/weapons.md`.

## Open questions
- Which blast sizes exist, and the ring tables they need.
