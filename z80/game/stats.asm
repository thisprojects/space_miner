; The values the status panel shows, as js/game/stats.js.
; Needs constants.asm and structs.asm.

        IN_SLOW_RAM
; HL = a stats record, set for a new game: level 1, full tank and hull, nothing earned.
; Changes AF, BC, DE and HL.
stats_reset:
        ld d, h
        ld e, l
        inc de
        ld (hl), 0
        push hl
        ld bc, STATS_SIZE - 1
        ldir
        pop hl
        ld bc, STATS_LEVEL
        add hl, bc
        ld (hl), 0x01                   ; STATS_LEVEL
        inc hl
        ld (hl), BAR_STEPS              ; STATS_FUEL
        inc hl
        ld (hl), BAR_STEPS              ; STATS_HULL
        ret
        IN_FAST_RAM
