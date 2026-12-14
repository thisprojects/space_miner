# Structs and object pools

Status: draft
Depends on: project-setup
Estimated size: 300 lines

## Intent
One way of storing every game object, matching how the Z80 will store it.

## Scope
- In: byte-array record access (8 and 16 bit, signed and unsigned), fixed-size pools with
  allocate, free and iterate, shared constants.
- Out: the fields of particular objects.

## Target hardware
Offsets become `EQU` values. A pool is a block of fixed-size records with an active flag;
allocation is a bounded linear search.

## Acceptance criteria
- [ ] Values wrap at 8 and 16 bits.
- [ ] A full pool refuses allocation.
- [ ] Nothing is allocated on the JavaScript heap during play.

## Tests
Wrapping, signed reads, little-endian order, full and empty pools.

## Documentation
How to add a record type, in `docs/foundation.md`.
