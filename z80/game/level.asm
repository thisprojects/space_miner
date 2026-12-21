; What each level asks for, and how hard it is, as js/game/level.js.
; Needs constants.asm, structs.asm, tables.asm, bcd.asm and random.asm.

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

        IN_SLOW_RAM
; HL = a stats record, DE = the random generator. Chooses a random amount of each ore type, with
; nothing yet delivered. Changes AF, BC, DE, HL and IX.
level_start:
        PROC
        LOCAL zero, kind, count
        push hl
        pop ix
        ld (ix + STATS_TRIPS), 0
        ld (level_random), de
        ld a, (ix + STATS_DIFFICULTY)
        add a, ORE_REQUIRED_MIN
        ld (level_least), a
        ld bc, STATS_DELIVERED
        add hl, bc
        ld b, ORE_TYPES * 2
        xor a
zero:
        ld (hl), a
        inc hl
        djnz zero
        ld bc, STATS_REQUIRED
        push ix
        pop hl
        add hl, bc
        ld (level_at), hl
        ld c, ORE_TYPES
kind:
        push bc
        ld hl, (level_random)
        call random_next16
        ld a, e
        and ORE_REQUIRED_SPREAD
        ld hl, level_least
        add a, (hl)
        ld b, a
        ld hl, 0
count:
        call bcd_next
        djnz count
        ex de, hl
        ld hl, (level_at)
        ld (hl), e
        inc hl
        ld (hl), d
        inc hl
        ld (level_at), hl
        pop bc
        dec c
        jr nz, kind
        ret
        ENDP
        IN_FAST_RAM

        IN_SLOW_RAM
; HL = a stats record, A = an ore type. One piece delivered, whether or not the level still
; needs it. Changes AF, DE and HL.
level_deliver:
        PROC
        LOCAL add_one
        add a, a
        ld e, a
        ld d, 0
        add hl, de
        ld de, STATS_DELIVERED
        add hl, de
        ld e, (hl)
        inc hl
        ld d, (hl)
        ld a, d
        cp 0x99
        jr nz, add_one
        ld a, e
        cp 0x99
        ret z
add_one:
        push hl
        ex de, hl
        call bcd_next
        ex de, hl
        pop hl
        ld (hl), d
        dec hl
        ld (hl), e
        ret
        ENDP
        IN_FAST_RAM

        IN_SLOW_RAM
; HL = a stats record. Returns carry set if every type has been delivered as much as it asks
; for, and no turret is left where they are part of the level (STATS_GOAL). Decimal digits compare in
; the same order as the numbers. Changes AF, B and IX.
level_complete:
        PROC
        LOCAL next, equal, short, ore
        push hl
        pop ix
        ld a, (ix + STATS_GOAL)
        or a
        jr z, ore
        ld a, (ix + STATS_TURRETS)
        or a
        jr nz, short
ore:
        ld b, ORE_TYPES
next:
        ld a, (ix + STATS_DELIVERED + 1)
        cp (ix + STATS_REQUIRED + 1)
        jr c, short
        jr nz, equal
        ld a, (ix + STATS_DELIVERED)
        cp (ix + STATS_REQUIRED)
        jr c, short
equal:
        inc ix
        inc ix
        djnz next
        scf
        ret
short:
        or a
        ret
        ENDP
        IN_FAST_RAM

        IN_SLOW_RAM
; HL = a stats record, DE = the random generator. On to the next level, a little harder, with
; new requirements. Changes AF, BC, DE, HL and IX.
level_next:
        PROC
        LOCAL last, hardest
        push hl
        ld bc, STATS_LEVEL
        add hl, bc
        ld a, (hl)
        cp 0x99                         ; the panel has two digits
        jr z, last
        add a, 1
        daa
        ld (hl), a
last:
        pop hl
        push hl
        ld bc, STATS_DIFFICULTY
        add hl, bc
        ld a, (zone + ZONE_CEILING)     ; difficulty stops at the zone's ceiling, and the levels go on
        cp (hl)
        jr z, hardest
        jr c, hardest
        inc (hl)
hardest:
        pop hl
        jp level_start
        ENDP
        IN_FAST_RAM

; HL = a stats record. Returns A = the asteroids in each wave: one more every second level.
; Changes AF and DE.
level_wave_size:
        ld de, STATS_DIFFICULTY
        add hl, de
        ld a, (hl)
        srl a
        ld hl, zone + ZONE_WAVE         ; from the zone's least
        add a, (hl)
        cp WAVE_SIZE_MAX
        ret c
        ld a, WAVE_SIZE_MAX
        ret

; HL = a stats record. Returns A = the quarters to add to the speed of new asteroids: one more
; every fourth level. Changes AF and DE.
level_speed_steps:
        ld de, STATS_DIFFICULTY
        add hl, de
        ld a, (hl)
        srl a
        srl a
        cp SPEED_STEPS_MAX
        jr c, zoned
        ld a, SPEED_STEPS_MAX
zoned:
        ld hl, zone + ZONE_SPEED        ; and the zone's own
        add a, (hl)
        ret

level_random:   DEFW 0
level_least:    DEFB 0
level_at:       DEFW 0
level_need:     DEFS 3
level_have:     DEFS 3
level_carried:  DEFS 3
