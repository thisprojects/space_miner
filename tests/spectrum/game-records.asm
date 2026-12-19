; Where game.asm finds its records when a test runs it: the addresses tests/spectrum/states.fuse.js
; gives them, which that test checks. Tests that only need the names for the assembler may
; include this too.
state       EQU 0xF500
ship        EQU 0xF505
laser       EQU 0xF515
stats       EQU 0xF519
cargo       EQU 0xF533
debris      EQU 0xF53B
asteroids   EQU 0xF53F
rockets     EQU 0xF5BF
explosions  EQU 0xF5DF
ore         EQU 0xF5FF
random      EQU 0xF67F
input       EQU 0xF681
visit       EQU 0xF683
tally       EQU 0xF687
buildings   EQU 0xF6A6
fleet       EQU 0xF6C9
tough       EQU 0xF6FA
zone        EQU 0xF700
password    EQU 0xF713
