; Loose ore: released from broken quarters, drifting until it is destroyed or times out, as
; js/game/ore.js. Collecting it comes later.
; Needs constants.asm, structs.asm, tables.asm, pool.asm, random.asm, motion.asm and
; collision.asm.

; HL = the pool of ore, DE = the random generator, B, C = x, y in pixels. One piece of a random
; type, drifting slowly. Returns carry set, and uses no random numbers, if the pool is full;
; otherwise IX = the new record. Changes AF, BC, DE, HL and IX.
ore_spawn:
        ld (ore_place), bc
        ld (ore_random), de
        ld b, MAX_ORE
        ld c, ORE_SIZE
        call pool_allocate
        ret c
        push hl
        pop ix
        ld hl, (ore_random)
        call random_next16              ; DE = the bits
        ld a, e
        and ORE_TYPES - 1
        ld (ix + ORE_TYPE), a
        ld bc, (ore_place)
        ld (ix + ORE_X + 1), b          ; whole pixels, with no fraction
        ld (ix + ORE_Y + 1), c
        ld a, e
        rrca
        rrca
        and ANGLE_STEPS - 1             ; the heading is bits 2-6
        ld c, a
        ld b, ORE_DRIFT_SHIFT
        call motion_sine_down
        ld (ix + ORE_DX), e
        ld (ix + ORE_DX + 1), d
        ld a, c
        add a, ANGLE_STEPS / 4
        and ANGLE_STEPS - 1
        ld b, ORE_DRIFT_SHIFT
        call motion_sine_down
        ld (ix + ORE_DY), e
        ld (ix + ORE_DY + 1), d
        ld (ix + ORE_TIMER), ORE_LIFETIME
        or a
        ret

; IX = an asteroid, A = a mask of quarters just broken off it, HL = the pool of ore, DE = the
; random generator. One piece from the middle of each of those quarters. IX is kept. Changes AF,
; BC, DE and HL.
ore_release:
        PROC
        LOCAL next, skip, shift
        ld (ore_pool), hl
        ld (ore_random), de
        ld c, a
        xor a
        ld (ore_position), a
next:
        ld a, (ore_position)
        ld b, a
        inc b
        ld a, c
shift:
        rrca
        djnz shift
        jr nc, skip
        push bc
        ld a, (ore_position)
        call collision_quarter_centre   ; D, E = x, y
        ld b, d
        ld c, e
        ld hl, (ore_pool)
        ld de, (ore_random)
        push ix
        call ore_spawn
        pop ix
        pop bc
skip:
        ld a, (ore_position)
        inc a
        ld (ore_position), a
        cp 4
        jr nz, next
        ret
        ENDP

; HL = the pool of ore. Ages every piece: one that is out of time is freed, the rest drift.
; Changes AF, BC, DE, HL and IX.
ore_update_all:
        PROC
        LOCAL next, skip, free, done
        ld b, MAX_ORE
next:
        bit 0, (hl)
        jr z, skip
        push hl
        push bc
        push hl
        pop ix
        dec (ix + ORE_TIMER)
        jr z, free
        call motion_move
        jr done
free:
        ld (ix + ORE_FLAGS), 0
done:
        pop bc
        pop hl
skip:
        ld de, ORE_SIZE
        add hl, de
        djnz next
        ret
        ENDP

; HL = the pool of ore, B, C = x, y of a blast. Destroys every piece within it. Changes AF, BC,
; DE and HL.
ore_blast:
        PROC
        LOCAL next, skip
        ld (ore_place), bc
        ld b, MAX_ORE
next:
        bit 0, (hl)
        jr z, skip
        push bc
        push hl
        ld de, ORE_X + 1                ; whole pixels
        add hl, de
        ld d, (hl)
        inc hl
        inc hl
        ld e, (hl)                      ; D, E = x, y of the piece
        ld bc, (ore_place)
        call collision_in_blast
        pop hl
        pop bc
        jr nc, skip
        ld (hl), 0                      ; ORE_FLAGS: freed
skip:
        ld de, ORE_SIZE
        add hl, de
        djnz next
        ret
        ENDP

ore_place:          DEFW 0              ; arguments, while a record is made
ore_random:         DEFW 0
ore_pool:           DEFW 0
ore_position:       DEFB 0
