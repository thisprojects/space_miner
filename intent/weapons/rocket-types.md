# Rocket types

Status: draft
Depends on: rockets, blast, ship (input)
Estimated size: 250 lines

## Intent
Different rockets suit different shots.

## Scope
- In: a type table (range, blast radius, speed, price), ammunition counts, R to change type,
  the current type and count in the panel.
- Out: the ship's own rocket speed and range (`ship/weapon-bonus.md`). Ammunition is bought on the
  shop screen (`game-flow/mothership-shop.md`), which this adds to.

## Behaviour
The basic rocket is free and unlimited. Other types use bought ammunition. A rocket whose
mark is out of range explodes where its range ends.

## Target hardware
One table entry per type, shared with Z80. One count per type.

## Acceptance criteria
- [ ] Each type's explosion ring ends at its blast radius.
- [ ] A type with no ammunition cannot be fired.
- [ ] R skips types with no ammunition.
- [ ] A new type needs only a table entry.

## Tests
Range limits, ammunition use, cycling.

## Documentation
Type table and how to add a rocket, in `docs/weapons.md`.

## Open questions
Which types come after the basic one. Proposal: long range, and heavy blast.
