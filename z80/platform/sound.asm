; Writes the sound registers to the AY chip, as js/platform/sound.js does in the browser.

AY_SELECT       EQU 0xFFFD              ; the port that selects a register
AY_DATA         EQU 0xBFFD              ; the port that writes the selected register

; HL = AY_REG_COUNT bytes, for registers 0 up. Writes them all. Changes AF, BC, DE and HL.
sound_flush:
        PROC
        LOCAL next
        xor a                           ; A = the register
        ld e, AY_REG_COUNT
next:
        ld bc, AY_SELECT
        out (c), a
        ld bc, AY_DATA
        ld d, (hl)
        out (c), d
        inc hl
        inc a
        dec e
        jr nz, next
        ret
        ENDP
