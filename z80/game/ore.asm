; Loose ore: released from broken quarters, drifting until it is destroyed or times out, and
; collected into the cargo, as js/game/ore.js.
; Needs constants.asm, structs.asm, tables.asm, pool.asm, random.asm, motion.asm, collision.asm
; and bcd.asm.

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
        ld hl, zone + ZONE_DRIFT        ; the zone's
        ld b, (hl)
        call motion_sine_down
        ld (ix + ORE_DX), e
        ld (ix + ORE_DX + 1), d
        ld a, c
        add a, ANGLE_STEPS / 4
        and ANGLE_STEPS - 1
        ld hl, zone + ZONE_DRIFT
        ld b, (hl)
        call motion_sine_down
        ld (ix + ORE_DY), e
        ld (ix + ORE_DY + 1), d
        ld a, (zone + ZONE_LIFE)
        ld (ix + ORE_TIMER), a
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

; HL = the pool of ore, B, C = x, y of a blast, A = its size. Destroys every piece within it.
; Changes AF, BC, DE and HL.
ore_blast:
        PROC
        LOCAL next, skip
        ld (ore_size), a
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
        ld a, (ore_size)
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

; HL = a cargo record, A = an ore type (0-3). One more of that type, as decimal digits, stopping
; at 9999. Changes AF, DE and HL.
cargo_add:
        PROC
        LOCAL counted, full
        add a, a
        ld e, a
        ld d, 0
        add hl, de                      ; CARGO_COUNTS is 0
        push hl
        ld e, (hl)
        inc hl
        ld d, (hl)
        ex de, hl                       ; HL = the count
        ld a, h
        cp 0x99
        jr nz, counted
        ld a, l
        cp 0x99
        jr z, full
counted:
        call bcd_next
        ex de, hl
        pop hl
        ld (hl), e
        inc hl
        ld (hl), d
        ret
full:
        pop hl
        ret
        ENDP

; HL = a cargo record. A hit on the ship: one of each type aboard is lost. Changes AF, B, DE
; and HL.
cargo_lose_one:
        PROC
        LOCAL next, none
        ld b, ORE_TYPES
next:
        ld e, (hl)
        inc hl
        ld d, (hl)
        ld a, d
        or e
        jr z, none
        push hl
        ex de, hl
        call bcd_previous
        ex de, hl
        pop hl
        ld (hl), d
        dec hl
        ld (hl), e
        inc hl
none:
        inc hl
        djnz next
        ret
        ENDP

; HL = a cargo record: empties the hold, for a new game or after a delivery. Changes AF, B, HL.
cargo_clear:
        PROC
        LOCAL next
        ld b, CARGO_SIZE
next:
        ld (hl), 0
        inc hl
        djnz next
        ret
        ENDP

; HL = the pool of ore, IX = the ship, DE = the cargo. Picks up every piece the ship is
; touching: one more of its type, and the piece is gone. Changes AF, BC, DE and HL.
ore_collect:
        PROC
        LOCAL next, skip
        bit 0, (ix + SHIP_FLAGS)        ; FLAG_ACTIVE
        ret z
        ld (ore_cargo), de
        ld b, (ix + SHIP_X + 1)
        ld c, (ix + SHIP_Y + 1)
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
        ld a, (fleet + FLEET_REACH)     ; the ship's own reach
        ld h, a
        call collision_near
        pop hl
        pop bc
        jr nc, skip
        push bc
        push hl
        ld de, ORE_TYPE
        add hl, de
        ld a, (hl)
        pop hl
        ld (hl), 0                      ; ORE_FLAGS: gone
        push hl
        ld hl, (ore_cargo)
        call cargo_add
        pop hl
        pop bc
skip:
        ld de, ORE_SIZE
        add hl, de
        djnz next
        ret
        ENDP

ore_place:          DEFW 0              ; arguments, while a record is made
ore_size:           DEFB 0              ; the blast size, for ore_blast
ore_random:         DEFW 0
ore_pool:           DEFW 0
ore_position:       DEFB 0
ore_cargo:          DEFW 0
