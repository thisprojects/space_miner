; What each level asks for, as js/game/level.js. Only level_still_needed is ported so far.
; Needs structs.asm and bcd.asm.

; HL = a stats record, DE = a cargo record, A = an ore type. Returns HL = how many are still
; to be collected, counting what is aboard as well as what has been delivered, as decimal
; digits and never below zero. Changes AF, BC and DE.
level_still_needed:
        add a, a                        ; 2 bytes of digits for each type
        ld c, a
        ld b, 0
        push de
        add hl, bc
        push hl
        ld de, STATS_REQUIRED
        add hl, de
        ld e, (hl)
        inc hl
        ld d, (hl)
        ld (level_need), de
        pop hl
        ld de, STATS_DELIVERED
        add hl, de
        ld e, (hl)
        inc hl
        ld d, (hl)
        ld (level_have), de
        pop hl
        add hl, bc                      ; CARGO_COUNTS is 0
        ld e, (hl)
        inc hl
        ld d, (hl)
        ld (level_carried), de
        xor a                           ; the top digits of the two that get written
        ld (level_need + 2), a
        ld (level_have + 2), a
        ld hl, level_have
        ld de, level_carried
        call bcd_add
        ld hl, level_need
        ld de, level_have
        call bcd_subtract               ; carry set: there is more than enough
        ld hl, 0
        ret c
        ld hl, (level_need)
        ret

level_need:     DEFS 3
level_have:     DEFS 3
level_carried:  DEFS 3
