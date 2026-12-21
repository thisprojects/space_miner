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
enemy_rockets EQU 0xF5DF
turrets     EQU 0xF5FF
explosions  EQU 0xF60F
ore         EQU 0xF62F
random      EQU 0xF6AF
input       EQU 0xF6B1
visit       EQU 0xF6B3
tally       EQU 0xF6B7
buildings   EQU 0xF6D6
fleet       EQU 0xF6F9
tough       EQU 0xF72A
zone        EQU 0xF730
password    EQU 0xF743
