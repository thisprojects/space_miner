; Asteroid records: spawning, drifting and slow rotation, as js/game/asteroid.js. Breaking
; them up is not ported yet.
; Needs constants.asm, structs.asm, tables.asm, pool.asm, random.asm and motion.asm.

ALL_QUARTERS    EQU 0x0f

; A whole asteroid at x = B, y = C in pixels, drifting in a random direction. HL = the pool
; (MAX_ASTEROIDS records), DE = the random generator. Returns carry set, and uses no random
; numbers, if the pool is full; otherwise IX = the new record. Changes AF, BC, DE, HL and IX.
asteroid_spawn:
        PROC
        LOCAL anticlockwise, turning
        ld (asteroid_place), bc
        ld (asteroid_random), de
        ld b, MAX_ASTEROIDS
        ld c, AST_SIZE
        call pool_allocate
        ret c
        push hl
        pop ix
        ld hl, (asteroid_random)
        call random_next16
        ld (asteroid_motion), de
        call random_next16
        ld a, e
        ld (ix + AST_OUTLINES), a       ; the look

        ld bc, (asteroid_place)
        ld (ix + AST_X + 1), b          ; whole pixels, with no fraction
        ld (ix + AST_Y + 1), c
        ld a, (asteroid_motion)
        and ANGLE_STEPS - 1             ; the heading
        ld hl, SIN_TABLE                ; speed is the sine table value: up to half a pixel
        ld e, a
        ld d, 0
        add hl, de
        ld c, (hl)
        call asteroid_extend            ; BC = the signed byte
        ld (ix + AST_DX), c
        ld (ix + AST_DX + 1), b
        ld a, e
        add a, ANGLE_STEPS / 4
        and ANGLE_STEPS - 1
        ld e, a
        ld hl, SIN_TABLE
        add hl, de
        ld c, (hl)
        call asteroid_extend
        ld (ix + AST_DY), c
        ld (ix + AST_DY + 1), b

        ld de, (asteroid_motion)
        ld a, e                         ; the angle is bits 5-9
        rlca
        rlca
        rlca
        and 7
        ld c, a
        ld a, d
        and 3
        rlca
        rlca
        rlca
        or c
        ld (ix + AST_ANGLE), a
        ld a, 1                         ; the spin goes round the other way if bit 15 is set
        bit 7, d
        jr z, anticlockwise
        ld a, ANGLE_STEPS - 1
anticlockwise:
        ld (ix + AST_SPIN_STEP), a
        ld a, d
        rrca
        rrca
        and 3
        add a, ASTEROID_SPIN_MIN
        ld (ix + AST_SPIN_PERIOD), a
        ld (ix + AST_SPIN_TIMER), a
        ld (ix + AST_MASK), ALL_QUARTERS
        or a
        ret
        ENDP

; BC = the signed byte in C, as 16 bits. Changes AF.
asteroid_extend:
        ld a, c
        rla
        sbc a, a
        ld b, a
        ret

; One update of the asteroid at IX: drift, and turn when it is time. Changes AF, BC, DE, HL.
asteroid_update:
        PROC
        LOCAL turn
        push ix
        pop hl
        call motion_move
        ld a, (ix + AST_SPIN_TIMER)
        dec a
        jr z, turn
        ld (ix + AST_SPIN_TIMER), a
        ret
turn:
        ld a, (ix + AST_SPIN_PERIOD)
        ld (ix + AST_SPIN_TIMER), a
        ld a, (ix + AST_ANGLE)
        add a, (ix + AST_SPIN_STEP)
        and ANGLE_STEPS - 1
        ld (ix + AST_ANGLE), a
        ret
        ENDP

; HL = the pool of asteroids: updates each one in use. Changes AF, BC, DE, HL and IX.
asteroid_update_all:
        PROC
        LOCAL next, skip
        ld b, MAX_ASTEROIDS
        ld de, AST_SIZE
next:
        bit 0, (hl)                     ; FLAG_ACTIVE
        jr z, skip
        push hl
        push de
        push bc
        push hl
        pop ix
        call asteroid_update
        pop bc
        pop de
        pop hl
skip:
        add hl, de
        djnz next
        ret
        ENDP

asteroid_place:     DEFW 0              ; the arguments, while the record is made: x, y
asteroid_random:    DEFW 0
asteroid_motion:    DEFW 0
