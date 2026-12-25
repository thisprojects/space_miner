# Memory on the Spectrum 128K, and how Space Miner uses it

This is a guide for someone new to the machine. It explains what memory the Spectrum 128K has,
why some of it is slower than the rest, how our game is laid out in it, and how much fast
memory is left. Figures are from the build of `build/space_miner.tap`: 15,037 bytes in bank 2,
8,012 in the slow block and 4,836 in the high block (bank 7 above screen B).

## 1. The basics

The Z80 processor sees **64K of addresses**, `0x0000` to `0xFFFF`. Every byte it reads or
writes has an address in that range. An address is not the same as a chip: the 128K machine
has **128K of RAM** in eight 16K pieces called **banks** (numbered 0 to 7), and only some of
them can be seen at a time.

The 64K is cut into four 16K slots:

| Addresses | Slot holds | Can it change? |
|---|---|---|
| `0x0000-0x3FFF` | ROM (the built-in BASIC) | Two ROMs, one chosen at a time. We do not use them. |
| `0x4000-0x7FFF` | Bank 5 | Never. Fixed. |
| `0x8000-0xBFFF` | Bank 2 | Never. Fixed. |
| `0xC000-0xFFFF` | **Any one of banks 0-7** | Yes: write to port `0x7FFD` to choose. |

That last slot is the 128K machine's trick. Eight banks share one window. Banks 5 and 2 are
also in the fixed slots, so bank 5 appears twice, and bank 2 appears twice, if you page them
into the window.

## 2. Why some memory is slower: contention

The chip that draws the picture on the television (the ULA) reads the screen from RAM all the
time, 50 times a second. While it reads, it holds the memory bus. If the processor wants the
same memory at that moment, **the processor is made to wait**. This is called **contention**.

On the 128K, the banks that are contended are the **odd** ones: **1, 3, 5 and 7**. The even
banks (**0, 2, 4, 6**) are not. Contention only bites during the part of the frame where the
picture is being drawn on the screen, but that is most of the frame, and it can slow code by
10 to 20 per cent or more.

So the rule is simple:

- **Code that runs a lot, and tables it reads a lot, go in uncontended memory.** For us that
  is bank 2, at `0x8000-0xBFFF`.
- **Pictures go where the ULA looks for them**, in bank 5 and bank 7, which are contended, and
  there is nothing to do about it except to touch them as little as possible.

A "fast RAM" figure below always means **uncontended RAM that our code can use**.

## 3. The two screens

The screen is 6,912 bytes: 6,144 bytes of pixels (256x192, one bit each) followed by 768
bytes of colour (one byte per 8x8 cell). Two places on the 128K can hold a screen that the ULA
will show: **bank 5** and **bank 7**.

We use both for **double buffering**: one screen is shown while we draw the next into the
other, and then we swap them with one write to port `0x7FFD`. The player never sees a
half-drawn picture.

| Where | Address we use | What it is |
|---|---|---|
| Bank 5, fixed slot | `0x4000-0x5AFF` | Screen A |
| Bank 7, in the paging window | `0xC000-0xDAFF` | Screen B |

We leave **bank 7 paged in at `0xC000` all the time**, so both screens are always reachable and
swapping costs nothing but a port write. This has a price: the window can no longer show any
other bank (see section 7).

## 4. How the game is laid out

```
0x4000 ┌──────────────────────┐
       │ Screen A  (bank 5)   │  6,912 bytes, contended
0x5B00 ├──────────────────────┤
       │ system variables and │  1,280 bytes (used while loading)
       │ the BASIC loader     │
0x6000 ├──────────────────────┤  <- the slow block: contended
       │ Start-up, menus,     │  8,012 bytes
       │ title and its music  │
       │ FREE                 │  180 bytes
0x8000 ├──────────────────────┤  <- everything below here is bank 2, not contended
       │ Game records         │  about 650 bytes   (ship, the pools, stats, buildings, zones ...)
       │ Code                 │  about 9,600 bytes (all that runs in play)
       │ Erase lists          │  about 1,300 bytes (what to wipe on each screen)
       │ Font                 │  472 bytes
       │ Lookup tables        │  about 2,800 bytes (sine, shapes, hit tables, sound effects ...)
0xBABD ├──────────────────────┤  <- end of the block: 15,037 bytes
       │ FREE for code        │  67 bytes
0xBB00 ├──────────────────────┤
       │ Empty buffers        │  481 bytes, either side of the interrupt jump at 0xBBBB
0xBD00 │ Interrupt table      │  257 bytes
0xBE01 │ Stack, growing down  │  from 0xC000 towards the table
0xC000 ├──────────────────────┤
       │ Screen B  (bank 7)   │  6,912 bytes, contended
0xDB00 ├──────────────────────┤
       │ The high block       │  4,836 bytes: the held password, the ships' tables, the zones' pictures and the password code
       │ FREE, contended      │  4,636 bytes (the tests use it for results)
0xFFFF └──────────────────────┘
```

**Records.** All game objects live in fixed-size arrays ("pools") of small records: one ship,
8 asteroids, 2 rockets, 4 explosions, 8 pieces of ore, 2 enemy rockets, 2 turrets, and the game's state. They add up to about 650
bytes and sit at the very start of bank 2, where one 16-bit register walks through them.
No memory is ever allocated while the game runs, so there is nothing to run out of or fragment.

**Code.** Each module of the game (ship, asteroid, laser, line drawing and so on) is a block
of Z80 instructions. Together they are the largest part. Beside them sit the **erase lists**:
for each of the two screens, the boxes, dots and coloured cells drawn last time, so they can
be cleared next time. They are in fast memory too, because they are read and written on every
update.

**The slow block.** What runs only when there is time to spare is assembled at `0x6000`:
start-up, the title screen and its music, the mothership's menu and words, and what
sets up a new game or level. The mothership's and the buildings' logic was here too, until it moved to bank 0. Contention makes it run a little slower, which nobody can see.
In the source it sits between `IN_SLOW_RAM` and `IN_FAST_RAM` (`z80/memory.asm`), in the same
files as before. The assembler stops if two such sections are nested or one is left open.

**Empty buffers.** Some memory only has to exist, not be loaded: the table of row addresses,
one screen's colour list and what each panel shows. They are just addresses, in the free
space either side of the interrupt jump.

**Tables.** Rather than calculate, we look things up. The sine table, the rotated ship and
asteroid outlines for all 32 angles, the blast rings and the hit tests are all precalculated by
`tools/tables.js` and are about 2,800 bytes in all. A table read costs a few T-states; the sum it
replaces would cost hundreds.

**Interrupt area.** The 128K machine ticks 50 times a second. We use this tick to time
updates and to swap screens. The processor finds the code to run through a 257-byte table
at `0xBD00`, which holds the same byte everywhere, so wherever the hardware happens to point, it
lands on a three-byte jump at `0xBBBB`. The build stops if code would grow into `0xBB00`.

**Banks.** Bank 0 holds code that runs only now and then: the enemy rockets, the turrets, and the buildings and mothership logic (1,825 of its 16,384 bytes). It
is not contended, and appears at `0xC000`, over the second screen, only while a small stub in bank 2 calls into it
(`docs/spectrum.md`, "The tape"). Code there never draws.

**Stack.** `push`, `pop`, `call` and `ret` use a stack that grows **downwards** from
`0xC000`. It is in the gap between the interrupt table and the paging window. It has not been
measured; our code does not nest more than a few calls deep, and it never uses recursion, so
it is small.

## 5. How this gives good performance

1. **Hot code and tables are in bank 2.** (What runs only with time to spare is in the slow
   block.) The drawing loops, the line routine, the sine table
   and the shapes are read many thousands of times an update. They run at full speed, with
   no waiting for the ULA.
2. **We touch the contended screens as little as we can.** Erasing and drawing are the one
   thing that must write to bank 5 and bank 7, so we clear only the **bounding box** of each
   object, and we remember exactly which dots to wipe, instead of clearing the playfield.
3. **No allocation.** Pools are fixed. A new asteroid is a record marked "in use", not a call
   to an allocator.
4. **Table lookups, not arithmetic.** There is no multiply or divide on the Z80, so any sum
   that would need one is a shift, an add or a table read.
5. **Walking records in order.** `HL` steps through a record byte by byte; `IX+d` addressing
   costs about 19 T-states against 7 for `(HL)`, so hot loops avoid it.

How well this works is measured in `docs/spectrum.md` ("Whole-game timing"): a typical update
takes about 80,000-87,000 of the 141,800 T-states available. Game logic is only about 10,000
of those; drawing is most of the rest, and drawing is where contention hurts.

## 6. How much fast RAM is left

All fast memory (not contended) that the game can use is **bank 2**, 16,384 bytes.

| Use | Bytes | Left over |
|---|---|---|
| Bank 2, total | 16,384 | |
| The fast block: records, code, erase lists, font, tables | 15,037 | |
| **Free for code and tables, `0xBABD-0xBAFF`** | | **67** |
| `0xBB00-0xBFFF`: interrupt jump and table, empty buffers, stack | 1,280 | the stack needs its part |

**The answer is 67 bytes** of free fast RAM for code and tables, **0.4% of the space we
gave ourselves** (15,104 bytes, `0x8000-0xBAFF`). There are also **180 bytes** free in the
slow block and **4,636** in the high block (below), for anything that does not run in play.

The growth: 12,176 bytes before the mothership menu, 12,645 after the port, 13,077 with the
sound effects player, 14,312 with all of sound and 14,496 with the alarm and beeps, which left
608 bytes. Moving 2,221 bytes to the slow block and 471 bytes of buffers to the top of the bank
raised it to 3,291, of which the ore countdown has since used 119, and the
ore and target bitmaps 585 and
the buildings and zone map 75. The port averaged about 500 bytes a feature.

| Where | Bytes free | Contended | Use |
|---|---|---|---|
| `0x7F4C-0x7FFF` (the rest of the slow block) | 180 | yes | Menus, screens, music, anything with time to spare |
| `0xEDE4-0xFFFF` (the rest of the high block, bank 7) | 4,636 | yes | The high block: loaded by the tape, never paged out. Ship tables are in it; room for data read rarely. The tests use `0xDC00` and above, so in them its contents go to the slow block (`HIGH_IN_SLOW`) |
| Bank 0 | 14,559 | no | Code that does not draw, called through a stub (22 bytes a routine, in bank 2 or the slow block) |
| Banks 4, 6 | 16,384 each | no | The same, not used yet |
| Banks 1, 3 | 16,384 each | yes | Not used |

## 7. What happens when we run out

In order of cost:

1. **Put more that is rarely used in the slow block.** Wrap it in `IN_SLOW_RAM` and
   `IN_FAST_RAM`. The font could go too (472 bytes): text would draw a little slower.
2. **Shrink tables.** The 32-angle shape tables are the biggest block (about 1,100 bytes); the
   asteroid outlines could be rotated at run time from fewer entries if bank 2 gets tight, at
   a cost in speed.
3. **Move more code into a bank** (`intent/spectrum/bank-code.md`; done for the enemy rockets and turrets). Code can go there
   if it runs rarely, never draws and never touches `0xC000` and above, and if everything it reads is in bank 2. Each routine
   bank 2 calls costs a 22-byte stub and about 138 T-states a call. Bank 0 has 14,559 bytes free, and banks 4 and 6 are empty.
4. **Single-screen drawing.** Dropping double buffering would give back 6,912 bytes of bank 7,
   but the player would see the screen being drawn and flicker. Not recommended.

### Browser-only tables, not counted above

Some tables are marked `jsOnly` in `tools/tables.js`: the JavaScript files hold them and the Z80 files
do not, until their features are ported. They are the ship prices (54) and the old blast tables the new ones replaced
(`BLAST_WIDTH`, `EXPLOSION_RINGS`, `TARGET_RING`, 157 bytes). The ships' outlines and figures (1,420 bytes) are on the Z80 now, in
`ship-tables.asm` in the high block (bank 7, above screen B; step 1 of `intent/spectrum/banked-data.md`), and the 45-byte fleet record is in fast memory. The zones' table (66 bytes) is in the slow block, with the 23-byte zone record in fast memory. The rocket's tables are on it too: the blast
tables (258 bytes) in the fast block, the munitions notches (57) in the slow one.

## 8. Words used here

- **Bank:** one 16K piece of RAM. The 128K has eight.
- **Paging:** choosing which bank shows at `0xC000`, by writing to port `0x7FFD`.
- **Contention:** the processor waiting for the ULA to finish with the same memory.
- **ULA:** the chip that makes the picture, and the one that holds up the processor.
- **T-state:** one tick of the processor's clock. The 128K runs about 3.55 million a second, so an
  update at 25 a second has 141,800.
- **Record, pool:** a fixed block of bytes holding one game object, and an array of them.
- **Stack:** memory used by `call`, `ret`, `push` and `pop`, growing downwards.
- **Interrupt:** a call from the hardware, 50 times a second, that we use as the clock.
