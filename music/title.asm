; Placeholder title tune for Space Miner, in the export format of the zx-editor Music Editor.
; Replace this file with your own export and run: node tools/music.js

TICKS_PER_ROW   equ 6
ORDER_LENGTH    equ 4

period_table:
        defw 6778,6398,6039,5700,5380,5078,4793,4524,4270,4030,3804,3591  ; octave 0
        defw 3389,3199,3019,2850,2690,2539,2397,2262,2135,2015,1902,1795  ; octave 1
        defw 1695,1599,1510,1425,1345,1270,1198,1131,1068,1008,951,898  ; octave 2
        defw 847,800,755,712,673,635,599,566,534,504,476,449  ; octave 3
        defw 424,400,377,356,336,317,300,283,267,252,238,224  ; octave 4
        defw 212,200,189,178,168,159,150,141,133,126,119,112  ; octave 5
        defw 106,100,94,89,84,79,75,71,67,63,59,56  ; octave 6
        defw 53,50,47,45,42,40,37,35,33,31,30,28  ; octave 7

instrument_0_env:  ; "Lead"
        defb 15,14,13,12,11,11,10,10,9,9,8,8,8,8,8,8
instrument_1_env:  ; "Bass"
        defb 13,13,12,12,11,11,10,10,9,9,8,8,7,7,6,6
instrument_2_env:  ; "Pluck"
        defb 10,8,7,6,5,4,3,2,1,0,0,0,0,0,0,0
instrument_loop_table:
        defb 8
        defb 15
        defb 15

PATTERN_0_ROWS equ 32
pattern_0_ch0:
        defb $39,$00,$FF,$00,$00  ; row 0
        defb $FF,$FF,$FF,$00,$00  ; row 1
        defb $FF,$FF,$FF,$00,$00  ; row 2
        defb $FF,$FF,$FF,$00,$00  ; row 3
        defb $3C,$00,$FF,$00,$00  ; row 4
        defb $FF,$FF,$FF,$00,$00  ; row 5
        defb $FF,$FF,$FF,$00,$00  ; row 6
        defb $FF,$FF,$FF,$00,$00  ; row 7
        defb $40,$00,$FF,$00,$00  ; row 8
        defb $FF,$FF,$FF,$00,$00  ; row 9
        defb $FF,$FF,$FF,$00,$00  ; row 10
        defb $FF,$FF,$FF,$00,$00  ; row 11
        defb $3E,$00,$FF,$00,$00  ; row 12
        defb $FF,$FF,$FF,$00,$00  ; row 13
        defb $FF,$FF,$FF,$00,$00  ; row 14
        defb $FF,$FF,$FF,$00,$00  ; row 15
        defb $3C,$00,$FF,$00,$00  ; row 16
        defb $FF,$FF,$FF,$00,$00  ; row 17
        defb $FF,$FF,$FF,$00,$00  ; row 18
        defb $FF,$FF,$FF,$00,$00  ; row 19
        defb $39,$00,$FF,$00,$00  ; row 20
        defb $FF,$FF,$FF,$00,$00  ; row 21
        defb $FF,$FF,$FF,$00,$00  ; row 22
        defb $FF,$FF,$FF,$00,$00  ; row 23
        defb $3B,$00,$FF,$00,$00  ; row 24
        defb $FF,$FF,$FF,$00,$00  ; row 25
        defb $FF,$FF,$FF,$00,$00  ; row 26
        defb $FF,$FF,$FF,$00,$00  ; row 27
        defb $37,$00,$FF,$00,$00  ; row 28
        defb $FF,$FF,$FF,$00,$00  ; row 29
        defb $FF,$FF,$FF,$00,$00  ; row 30
        defb $FF,$FF,$FF,$00,$00  ; row 31
pattern_0_ch1:
        defb $21,$01,$FF,$00,$00  ; row 0
        defb $FF,$FF,$FF,$00,$00  ; row 1
        defb $FF,$FF,$FF,$00,$00  ; row 2
        defb $FF,$FF,$FF,$00,$00  ; row 3
        defb $FF,$FF,$FF,$00,$00  ; row 4
        defb $FF,$FF,$FF,$00,$00  ; row 5
        defb $FF,$FF,$FF,$00,$00  ; row 6
        defb $FF,$FF,$FF,$00,$00  ; row 7
        defb $21,$01,$FF,$00,$00  ; row 8
        defb $FF,$FF,$FF,$00,$00  ; row 9
        defb $FF,$FF,$FF,$00,$00  ; row 10
        defb $FF,$FF,$FF,$00,$00  ; row 11
        defb $FF,$FF,$FF,$00,$00  ; row 12
        defb $FF,$FF,$FF,$00,$00  ; row 13
        defb $FF,$FF,$FF,$00,$00  ; row 14
        defb $FF,$FF,$FF,$00,$00  ; row 15
        defb $1D,$01,$FF,$00,$00  ; row 16
        defb $FF,$FF,$FF,$00,$00  ; row 17
        defb $FF,$FF,$FF,$00,$00  ; row 18
        defb $FF,$FF,$FF,$00,$00  ; row 19
        defb $FF,$FF,$FF,$00,$00  ; row 20
        defb $FF,$FF,$FF,$00,$00  ; row 21
        defb $FF,$FF,$FF,$00,$00  ; row 22
        defb $FF,$FF,$FF,$00,$00  ; row 23
        defb $1F,$01,$FF,$00,$00  ; row 24
        defb $FF,$FF,$FF,$00,$00  ; row 25
        defb $FF,$FF,$FF,$00,$00  ; row 26
        defb $FF,$FF,$FF,$00,$00  ; row 27
        defb $FF,$FF,$FF,$00,$00  ; row 28
        defb $FF,$FF,$FF,$00,$00  ; row 29
        defb $FF,$FF,$FF,$00,$00  ; row 30
        defb $FF,$FF,$FF,$00,$00  ; row 31
pattern_0_ch2:
        defb $2D,$02,$FF,$00,$00  ; row 0
        defb $FF,$FF,$FF,$00,$00  ; row 1
        defb $30,$02,$FF,$00,$00  ; row 2
        defb $FF,$FF,$FF,$00,$00  ; row 3
        defb $34,$02,$FF,$00,$00  ; row 4
        defb $FF,$FF,$FF,$00,$00  ; row 5
        defb $2D,$02,$FF,$00,$00  ; row 6
        defb $FF,$FF,$FF,$00,$00  ; row 7
        defb $2D,$02,$FF,$00,$00  ; row 8
        defb $FF,$FF,$FF,$00,$00  ; row 9
        defb $30,$02,$FF,$00,$00  ; row 10
        defb $FF,$FF,$FF,$00,$00  ; row 11
        defb $34,$02,$FF,$00,$00  ; row 12
        defb $FF,$FF,$FF,$00,$00  ; row 13
        defb $2D,$02,$FF,$00,$00  ; row 14
        defb $FF,$FF,$FF,$00,$00  ; row 15
        defb $29,$02,$FF,$00,$00  ; row 16
        defb $FF,$FF,$FF,$00,$00  ; row 17
        defb $2D,$02,$FF,$00,$00  ; row 18
        defb $FF,$FF,$FF,$00,$00  ; row 19
        defb $30,$02,$FF,$00,$00  ; row 20
        defb $FF,$FF,$FF,$00,$00  ; row 21
        defb $29,$02,$FF,$00,$00  ; row 22
        defb $FF,$FF,$FF,$00,$00  ; row 23
        defb $2B,$02,$FF,$00,$00  ; row 24
        defb $FF,$FF,$FF,$00,$00  ; row 25
        defb $2F,$02,$FF,$00,$00  ; row 26
        defb $FF,$FF,$FF,$00,$00  ; row 27
        defb $32,$02,$FF,$00,$00  ; row 28
        defb $FF,$FF,$FF,$00,$00  ; row 29
        defb $2B,$02,$FF,$00,$00  ; row 30
        defb $FF,$FF,$FF,$00,$00  ; row 31

PATTERN_1_ROWS equ 32
pattern_1_ch0:
        defb $40,$00,$FF,$00,$00  ; row 0
        defb $FF,$FF,$FF,$00,$00  ; row 1
        defb $FF,$FF,$FF,$00,$00  ; row 2
        defb $FF,$FF,$FF,$00,$00  ; row 3
        defb $FF,$FF,$FF,$00,$00  ; row 4
        defb $FF,$FF,$FF,$00,$00  ; row 5
        defb $3E,$00,$FF,$00,$00  ; row 6
        defb $FF,$FF,$FF,$00,$00  ; row 7
        defb $3C,$00,$FF,$00,$00  ; row 8
        defb $FF,$FF,$FF,$00,$00  ; row 9
        defb $FF,$FF,$FF,$00,$00  ; row 10
        defb $FF,$FF,$FF,$00,$00  ; row 11
        defb $FF,$FF,$FF,$00,$00  ; row 12
        defb $FF,$FF,$FF,$00,$00  ; row 13
        defb $3B,$00,$FF,$00,$00  ; row 14
        defb $FF,$FF,$FF,$00,$00  ; row 15
        defb $39,$00,$FF,$00,$00  ; row 16
        defb $FF,$FF,$FF,$00,$00  ; row 17
        defb $FF,$FF,$FF,$00,$00  ; row 18
        defb $FF,$FF,$FF,$00,$00  ; row 19
        defb $FF,$FF,$FF,$00,$00  ; row 20
        defb $FF,$FF,$FF,$00,$00  ; row 21
        defb $FF,$FF,$FF,$00,$00  ; row 22
        defb $FF,$FF,$FF,$00,$00  ; row 23
        defb $34,$00,$FF,$00,$00  ; row 24
        defb $FF,$FF,$FF,$00,$00  ; row 25
        defb $FF,$FF,$FF,$00,$00  ; row 26
        defb $FF,$FF,$FF,$00,$00  ; row 27
        defb $FF,$FF,$FF,$00,$00  ; row 28
        defb $FF,$FF,$FF,$00,$00  ; row 29
        defb $FE,$FF,$FF,$00,$00  ; row 30
        defb $FF,$FF,$FF,$00,$00  ; row 31
pattern_1_ch1:
        defb $1A,$01,$FF,$00,$00  ; row 0
        defb $FF,$FF,$FF,$00,$00  ; row 1
        defb $FF,$FF,$FF,$00,$00  ; row 2
        defb $FF,$FF,$FF,$00,$00  ; row 3
        defb $FF,$FF,$FF,$00,$00  ; row 4
        defb $FF,$FF,$FF,$00,$00  ; row 5
        defb $FF,$FF,$FF,$00,$00  ; row 6
        defb $FF,$FF,$FF,$00,$00  ; row 7
        defb $1D,$01,$FF,$00,$00  ; row 8
        defb $FF,$FF,$FF,$00,$00  ; row 9
        defb $FF,$FF,$FF,$00,$00  ; row 10
        defb $FF,$FF,$FF,$00,$00  ; row 11
        defb $FF,$FF,$FF,$00,$00  ; row 12
        defb $FF,$FF,$FF,$00,$00  ; row 13
        defb $FF,$FF,$FF,$00,$00  ; row 14
        defb $FF,$FF,$FF,$00,$00  ; row 15
        defb $1C,$01,$FF,$00,$00  ; row 16
        defb $FF,$FF,$FF,$00,$00  ; row 17
        defb $FF,$FF,$FF,$00,$00  ; row 18
        defb $FF,$FF,$FF,$00,$00  ; row 19
        defb $FF,$FF,$FF,$00,$00  ; row 20
        defb $FF,$FF,$FF,$00,$00  ; row 21
        defb $FF,$FF,$FF,$00,$00  ; row 22
        defb $FF,$FF,$FF,$00,$00  ; row 23
        defb $1C,$01,$FF,$00,$00  ; row 24
        defb $FF,$FF,$FF,$00,$00  ; row 25
        defb $FF,$FF,$FF,$00,$00  ; row 26
        defb $FF,$FF,$FF,$00,$00  ; row 27
        defb $FF,$FF,$FF,$00,$00  ; row 28
        defb $FF,$FF,$FF,$00,$00  ; row 29
        defb $FF,$FF,$FF,$00,$00  ; row 30
        defb $FF,$FF,$FF,$00,$00  ; row 31
pattern_1_ch2:
        defb $26,$02,$FF,$00,$00  ; row 0
        defb $FF,$FF,$FF,$00,$00  ; row 1
        defb $29,$02,$FF,$00,$00  ; row 2
        defb $FF,$FF,$FF,$00,$00  ; row 3
        defb $2D,$02,$FF,$00,$00  ; row 4
        defb $FF,$FF,$FF,$00,$00  ; row 5
        defb $26,$02,$FF,$00,$00  ; row 6
        defb $FF,$FF,$FF,$00,$00  ; row 7
        defb $29,$02,$FF,$00,$00  ; row 8
        defb $FF,$FF,$FF,$00,$00  ; row 9
        defb $2D,$02,$FF,$00,$00  ; row 10
        defb $FF,$FF,$FF,$00,$00  ; row 11
        defb $30,$02,$FF,$00,$00  ; row 12
        defb $FF,$FF,$FF,$00,$00  ; row 13
        defb $29,$02,$FF,$00,$00  ; row 14
        defb $FF,$FF,$FF,$00,$00  ; row 15
        defb $28,$02,$FF,$00,$00  ; row 16
        defb $FF,$FF,$FF,$00,$00  ; row 17
        defb $2C,$02,$FF,$00,$00  ; row 18
        defb $FF,$FF,$FF,$00,$00  ; row 19
        defb $2F,$02,$FF,$00,$00  ; row 20
        defb $FF,$FF,$FF,$00,$00  ; row 21
        defb $28,$02,$FF,$00,$00  ; row 22
        defb $FF,$FF,$FF,$00,$00  ; row 23
        defb $28,$02,$FF,$00,$00  ; row 24
        defb $FF,$FF,$FF,$00,$00  ; row 25
        defb $2C,$02,$FF,$00,$00  ; row 26
        defb $FF,$FF,$FF,$00,$00  ; row 27
        defb $2F,$02,$FF,$00,$00  ; row 28
        defb $FF,$FF,$FF,$00,$00  ; row 29
        defb $28,$02,$FF,$00,$00  ; row 30
        defb $FF,$FF,$FF,$00,$00  ; row 31

order_table:
        defb 0,0,1,0
