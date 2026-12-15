; Moves a record by its velocity and wraps it at the playfield edges, as js/game/motion.js.
; Needs constants.asm and structs.asm.

; HL = a record with MOVE_X, MOVE_Y, MOVE_DX and MOVE_DY. HL is kept. Changes AF, BC, DE.
motion_move:
        PROC
        LOCAL carried, below, store
        push hl
        ld bc, MOVE_DX
        add hl, bc
        ld c, (hl)                      ; BC = dx
        inc hl
        ld b, (hl)
        inc hl
        ld e, (hl)                      ; DE = dy
        inc hl
        ld d, (hl)
        pop hl
        push hl
        inc hl                          ; MOVE_X: wraps at 256 pixels by itself
        ld a, (hl)
        add a, c
        ld (hl), a
        inc hl
        ld a, (hl)
        adc a, b
        ld (hl), a
        inc hl                          ; MOVE_Y
        ld b, d                         ; keeps the sign of dy
        ld a, (hl)
        add a, e
        ld e, a
        inc hl
        ld a, (hl)
        adc a, d                        ; A, E = y + dy
        ; The limit's low byte is 0, so only the high byte is corrected.
        jr c, carried
        bit 7, b
        jr nz, below
        cp PLAYFIELD_HEIGHT
        jr c, store
        sub PLAYFIELD_HEIGHT            ; past the bottom
        jr store
below:
        add a, PLAYFIELD_HEIGHT         ; above the top
        jr store
carried:
        bit 7, b
        jr nz, store                    ; moved up and stayed on the field
        sub PLAYFIELD_HEIGHT            ; past the bottom, and past 65535
store:
        ld (hl), a
        dec hl
        ld (hl), e
        pop hl
        ret
        ENDP

; DE = a signed value, shifted down by B places (1-15), rounding towards zero.
; Changes AF and B; the result is in DE.
motion_shift_down:
        PROC
        LOCAL negate, shift
        bit 7, d
        jr z, shift
        call negate
        call shift
negate:
        xor a
        sub e
        ld e, a
        sbc a, a
        sub d
        ld d, a
        ret
shift:
        srl d
        rr e
        djnz shift
        ret
        ENDP

; A = an angle (0-31), B = a shift (1-15): returns DE = the sine table value for it, as a signed
; 16-bit number shifted down, rounding towards zero. Changes AF, B, HL; DE has the result.
; Needs tables.asm.
motion_sine_down:
        ld e, a
        ld d, 0
        ld hl, SIN_TABLE
        add hl, de
        ld e, (hl)
        ld a, e
        rla
        sbc a, a
        ld d, a
        jp motion_shift_down
