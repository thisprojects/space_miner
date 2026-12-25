; Where game.asm finds its records when a test runs it: the addresses tests/spectrum/states.fuse.js
; gives them, which that test checks. Tests that only need the names for the assembler may
; include this too. RECORDS_AT is the harness's: 0xF500, or below the paged area with banks.
state       EQU RECORDS_AT + 0x000
ship        EQU RECORDS_AT + 0x005
laser       EQU RECORDS_AT + 0x015
stats       EQU RECORDS_AT + 0x019
cargo       EQU RECORDS_AT + 0x036
debris      EQU RECORDS_AT + 0x03E
asteroids   EQU RECORDS_AT + 0x042
rockets     EQU RECORDS_AT + 0x0C2
enemy_rockets EQU RECORDS_AT + 0x0E2
turrets     EQU RECORDS_AT + 0x102
explosions  EQU RECORDS_AT + 0x112
ore         EQU RECORDS_AT + 0x132
random      EQU RECORDS_AT + 0x1B2
input       EQU RECORDS_AT + 0x1B4
visit       EQU RECORDS_AT + 0x1B6
tally       EQU RECORDS_AT + 0x1BA
buildings   EQU RECORDS_AT + 0x1D9
fleet       EQU RECORDS_AT + 0x1FD
tough       EQU RECORDS_AT + 0x22E
zone        EQU RECORDS_AT + 0x234
password    EQU RECORDS_AT + 0x24B
held        EQU RECORDS_AT + 0x25D
