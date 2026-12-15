; Counting in decimal digits, as js/game/bcd.js: 0x0199 means 199.

; HL = up to 4 digits; returns HL one higher. Callers stop at 9999. Changes AF.
bcd_next:
        ld a, l
        add a, 1                        ; not INC, which leaves the carry alone
        daa
        ld l, a
        ld a, h
        adc a, 0
        daa
        ld h, a
        ret

; HL = up to 4 digits, not 0; returns HL one lower. Changes AF.
bcd_previous:
        ld a, l
        sub 1                           ; not DEC, which leaves the carry alone
        daa
        ld l, a
        ld a, h
        sbc a, 0
        daa
        ld h, a
        ret

; The number at HL becomes itself plus the number at DE, stopping at 999999. Each is 6
; digits in 3 bytes, the low digits first. HL and DE are kept. Changes AF, B.
bcd_add:
        PROC
        LOCAL next
        push hl
        push de
        ex de, hl
        ld b, 3
        or a
next:
        ld a, (de)
        adc a, (hl)
        daa
        ld (de), a
        inc hl
        inc de
        djnz next
        pop de
        pop hl
        ret nc
        push hl
        ld (hl), 0x99
        inc hl
        ld (hl), 0x99
        inc hl
        ld (hl), 0x99
        pop hl
        ret
        ENDP

; The number at HL becomes itself less the number at DE, which must not be the larger.
; Laid out as for bcd_add. HL and DE are kept. Changes AF, B.
bcd_subtract:
        PROC
        LOCAL next
        push hl
        push de
        ex de, hl
        ld b, 3
        or a
next:
        ld a, (de)
        sbc a, (hl)
        daa
        ld (de), a
        inc hl
        inc de
        djnz next
        pop de
        pop hl
        ret
        ENDP
