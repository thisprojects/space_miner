; Where game.asm finds its records when a test runs it: the addresses tests/spectrum/states.fuse.js
; gives them, which that test checks. Tests that only need the names for the assembler may
; include this too. RECORDS_AT is the harness's: 0xF500, or below the paged area with banks.
state       EQU RECORDS_AT + 0x000
ship        EQU RECORDS_AT + 0x005
laser       EQU RECORDS_AT + 0x015
stats       EQU RECORDS_AT + 0x019
cargo       EQU RECORDS_AT + 0x033
debris      EQU RECORDS_AT + 0x03B
asteroids   EQU RECORDS_AT + 0x03F
rockets     EQU RECORDS_AT + 0x0BF
enemy_rockets EQU RECORDS_AT + 0x0DF
turrets     EQU RECORDS_AT + 0x0FF
explosions  EQU RECORDS_AT + 0x10F
ore         EQU RECORDS_AT + 0x12F
random      EQU RECORDS_AT + 0x1AF
input       EQU RECORDS_AT + 0x1B1
visit       EQU RECORDS_AT + 0x1B3
tally       EQU RECORDS_AT + 0x1B7
buildings   EQU RECORDS_AT + 0x1D6
fleet       EQU RECORDS_AT + 0x1F9
tough       EQU RECORDS_AT + 0x22A
zone        EQU RECORDS_AT + 0x230
password    EQU RECORDS_AT + 0x243
