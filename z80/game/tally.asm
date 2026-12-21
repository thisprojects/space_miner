; The ore countdown shown after a return, as js/game/tally.js: each type in turn, a piece at a
; time, counts down as its credits count up. The delivery has already been paid; this only
; shows it, from its own copy of the counts.
; Needs constants.asm, structs.asm, input.asm, tables.asm, bcd.asm and mothership.asm.

        IN_SLOW_RAM

; HL = a tally record, DE = a cargo record. Takes a copy of what is aboard, before the delivery
; empties the hold. Returns carry set if there is anything to count. Changes AF, BC, DE, HL.
tally_start:
        PROC
        LOCAL zero, copy
        push de
        push hl
        ld b, TALLY_SIZE
        xor a
zero:
        ld (hl), a
        inc hl
        djnz zero
        pop de                          ; DE = the tally
        pop hl                          ; HL = the cargo
        ld b, CARGO_SIZE
        ld c, 0                         ; C = every byte of the counts, together
copy:
        ld a, (hl)
        ld (de), a
        or c
        ld c, a
        inc hl
        inc de
        djnz copy
        ld hl, TALLY_TIMER - CARGO_SIZE
        add hl, de
        ld (hl), TALLY_PAUSE
        ld a, c
        or a
        ret z
        scf
        ret
        ENDP

; HL = a tally record. The mission bonus was paid: it is counted last, in one lot.
; Changes DE, HL.
tally_bonus:
        ld de, TALLY_DUE
        add hl, de
        ld (hl), 1
        ret

; HL = a tally record, DE = the input. One update: Space during the count jumps to the final
; figures; Space after it returns carry set, to move on. TALLY_LOT is set on the updates that
; count a lot, for its beep. Changes AF, BC, DE, HL and IX.
tally_update:
        PROC
        LOCAL counting, waiting, skip
        push hl
        pop ix
        ld (ix + TALLY_LOT), 0
        inc de                          ; INPUT_PRESSED
        ld a, (de)
        and ACTION_FIRE
        ld b, a                         ; B = not 0 if Space went down
        ld a, (ix + TALLY_DONE)
        or a
        jr z, counting
        ld a, b
        or a
        ret z
        scf
        ret
counting:
        ld a, b
        or a
        jr z, waiting
skip:
        call tally_lot                  ; at most 9999 pieces of each type, and the bonus
        ld a, (ix + TALLY_DONE)
        or a
        jr z, skip
        ret
waiting:
        dec (ix + TALLY_TIMER)
        ret nz                          ; carry is clear, from the OR
        call tally_lot
        ld (ix + TALLY_LOT), 1
        or a
        ret
        ENDP

; IX = a tally record. Counts one lot: a piece, or after the last piece the bonus, and marks
; the tally done when nothing is left. Changes AF, BC, DE and HL.
tally_lot:
        PROC
        LOCAL bonus, timed, finished
        call tally_next
        cp ORE_TYPES
        jr nc, bonus
        call tally_count                ; HL = where the count is, DE = it
        ex de, hl
        call bcd_previous
        ex de, hl
        ld (hl), e
        inc hl
        ld (hl), d
        ld a, d
        or e
        ld a, TALLY_PAUSE               ; that was the last of its type
        jr z, timed
        ld a, TALLY_STEP
timed:
        ld (ix + TALLY_TIMER), a
        ld a, (ix + TALLY_TYPE)
        ld c, a
        add a, a
        add a, c                        ; 3 bytes of credits for each type
        add a, TALLY_CREDITS
        call tally_at
        call mothership_add_ore
        ld a, TALLY_TOTAL
        call tally_at
        call mothership_add_ore
        call tally_next                 ; on to the next type, if this one is used up
        jr finished
bonus:
        ld a, (ix + TALLY_DUE)
        or a
        jr z, finished
        ld a, TALLY_BONUS
        call tally_at
        ld de, tally_mission_bonus
        call bcd_add
        ld a, TALLY_TOTAL
        call tally_at
        ld de, tally_mission_bonus
        call bcd_add
        ld (ix + TALLY_DUE), 0
finished:
        ld a, (ix + TALLY_TYPE)
        cp ORE_TYPES
        ret nz
        ld a, (ix + TALLY_DUE)
        or a
        ret nz
        ld (ix + TALLY_DONE), 1
        ret
        ENDP

; IX = a tally record. A = the first type from TALLY_TYPE with pieces left, or ORE_TYPES, and
; keeps it there. Changes AF, C, DE and HL.
tally_next:
        PROC
        LOCAL look, found
        ld a, (ix + TALLY_TYPE)
look:
        cp ORE_TYPES
        jr nc, found
        ld c, a
        call tally_count
        ld a, d
        or e
        ld a, c
        jr nz, found
        inc a
        jr look
found:
        ld (ix + TALLY_TYPE), a
        ret
        ENDP

; A = an ore type: HL = where its count is in the tally at IX, DE = the count. Changes AF.
tally_count:
        add a, a
        add a, TALLY_COUNTS
        call tally_at
        ld e, (hl)
        inc hl
        ld d, (hl)
        dec hl
        ret

; HL = IX + A. Changes AF.
tally_at:
        push ix
        pop hl
        add a, l
        ld l, a
        adc a, h
        sub l
        ld h, a
        ret

; The mission bonus as 3 bytes of digits. The mothership's own is in bank 0, where this cannot read it.
tally_mission_bonus: DEFW MISSION_BONUS
                    DEFB 0
        IN_FAST_RAM
