; Where game.asm finds its records when a test runs it: the addresses tests/spectrum/states.fuse.js
; gives them, which that test checks. Tests that only need the names for the assembler may
; include this too. RECORDS_AT is the harness's: 0xF500, or below the paged area with banks.
state       EQU RECORDS_AT + 0x000
ship        EQU RECORDS_AT + 0x005
laser       EQU RECORDS_AT + 0x015
stats       EQU RECORDS_AT + 0x019
cargo       EQU RECORDS_AT + 0x035
debris      EQU RECORDS_AT + 0x03D
asteroids   EQU RECORDS_AT + 0x041
rockets     EQU RECORDS_AT + 0x0C1
enemy_rockets EQU RECORDS_AT + 0x0E1
turrets     EQU RECORDS_AT + 0x101
explosions  EQU RECORDS_AT + 0x111
ore         EQU RECORDS_AT + 0x131
random      EQU RECORDS_AT + 0x1B1
input       EQU RECORDS_AT + 0x1B3
visit       EQU RECORDS_AT + 0x1B5
tally       EQU RECORDS_AT + 0x1B9
buildings   EQU RECORDS_AT + 0x1D8
fleet       EQU RECORDS_AT + 0x1FB
tough       EQU RECORDS_AT + 0x22C
zone        EQU RECORDS_AT + 0x232
password    EQU RECORDS_AT + 0x249
