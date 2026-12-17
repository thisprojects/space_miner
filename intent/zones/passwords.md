# Passwords

Status: draft
Depends on: buildings, choose-zone, progression
Estimated size: 350 lines

## Intent
The player can write down a code and go back to that point in a later game. A game over
still resets everything.

## Scope
- In: encoding the building state and chosen zone into a password, a new one shown after
  each building is built, entering one on the title screen, and rejecting a bad one.
- Out: saving to tape or a file.

## Behaviour
- The state is 18 building levels (2 bits each, 5 bytes), the zones open (3 bits), the ships
  owned (3 bits), the zone and a checksum: about 10 bytes, shown as 16 letters from a 32-letter
  alphabet. A new one is shown whenever a zone is completed.
- The scramble uses XOR, add and rotate only. A password with a wrong checksum is refused.
- Credits are kept coarsely (about 3 bits, in steps of 100 credits, rounded down), which adds
  under a byte. The ore stock is not kept: a restored game starts with an empty stock.
- Entry uses the keyboard routines and our font: letters in, delete, and Space to accept.

## Target hardware
About 200 to 400 bytes of code and no per-frame cost, so it can live in contended RAM.

## Acceptance criteria
- [ ] Every reachable state encodes and decodes to itself.
- [ ] Any single changed character is refused.
- [ ] JavaScript and Z80 give the same password for the same state.

## Tests
Round trips for random states, every one-character change, and the same passwords in Fuse.

## Documentation
The format, in `docs/game-flow.md`.

## Open questions
- The size of the coarse credit step: tune by play.
- (Decided: ships owned are kept, and so are the zones open, so a password is a real checkpoint.)
