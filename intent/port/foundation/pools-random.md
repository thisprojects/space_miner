# Pools and random numbers

Status: draft
Depends on: record-tests
Estimated size: 250 lines

## Intent
Fixed pools of records and the same random sequence as JavaScript.

## Scope
- In: `pool.asm` (allocate, free, clear, count) and `random.asm` (seed, next).
- Out: Seeding from the machine.

## Target hardware
Allocation scans at most the pool size. The generator is the 16-bit xorshift (7, 9, 8).

## Acceptance criteria
- [ ] The first 1,000 numbers from several seeds match JavaScript.
- [ ] Allocating from a full pool fails cleanly.

## Tests
Sequences; full, empty and reused pools.

## Documentation
`docs/spectrum.md`.
