; Asteroid records: spawning, drifting, slow rotation, breaking and splitting, as
; js/game/asteroid.js.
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

; IX = an asteroid, A = a quarter position 0-3: adds half the sine and cosine of the direction
; of that quarter's middle to its velocity. Changes AF, BC, DE, HL.
asteroid_push:
        rlca
        rlca
        rlca
        add a, ANGLE_STEPS / 8
        add a, (ix + AST_ANGLE)
        and ANGLE_STEPS - 1
        ld c, a                         ; C = the heading
        call asteroid_half_sine
        ld l, (ix + AST_DX)
        ld h, (ix + AST_DX + 1)
        add hl, de
        ld (ix + AST_DX), l
        ld (ix + AST_DX + 1), h
        ld a, c
        add a, ANGLE_STEPS / 4
        and ANGLE_STEPS - 1
        call asteroid_half_sine
        ld l, (ix + AST_DY)
        ld h, (ix + AST_DY + 1)
        or a
        sbc hl, de                      ; up is the other way
        ld (ix + AST_DY), l
        ld (ix + AST_DY + 1), h
        ret

; A = an angle: returns DE = the sine table value there, shifted down. Keeps C.
asteroid_half_sine:
        ld b, SPLIT_PUSH_SHIFT
        jp motion_sine_down

; IX = an asteroid, HL = the pool. Two quarters touching only at the centre become two
; asteroids, drifting apart. With no free record they stay together. Changes AF, BC, DE, HL;
; IX is kept.
asteroid_separate:
        PROC
        LOCAL pos
        ld a, (ix + AST_MASK)
        ld e, a
        ld d, 0
        push hl
        ld hl, SPLIT_TABLE
        add hl, de
        ld a, (hl)                      ; the quarter that moves
        pop hl
        or a
        ret z
        ld (asteroid_moved), a
        ld b, MAX_ASTEROIDS
        ld c, AST_SIZE
        call pool_allocate
        ret c
        push ix
        push hl                         ; the new record
        ex de, hl
        push ix
        pop hl
        ld bc, AST_SIZE
        ldir
        pop hl
        push hl
        ld bc, AST_MASK
        add hl, bc
        ld a, (asteroid_moved)
        ld (hl), a                      ; it takes the quarter that moved
        xor (ix + AST_MASK)
        ld (ix + AST_MASK), a           ; this keeps the rest
        dec a
        ld a, 1
        jr nz, pos
        xor a                           ; kept is quarter 0, so the other is opposite
pos:
        ld (asteroid_position), a
        call asteroid_push
        pop ix
        ld a, (asteroid_position)
        add a, 2
        call asteroid_push
        pop ix
        ret
        ENDP

; IX = an asteroid, HL = the pool, A = a mask of quarters to break off. Returns A = those that
; were there. An asteroid with nothing left is freed; one in two parts splits in two. Changes
; AF, BC, DE, HL; IX is kept.
asteroid_damage:
        bit 1, (ix + AST_FLAGS)         ; FLAG_TOUGH: only the Tank's plough breaks it
        jr z, asteroid_break
        xor a
        ret
; As asteroid_damage, for the plough, which breaks a tough one too.
asteroid_break:
        PROC
        LOCAL split, done
        ld c, a
        ld a, (ix + AST_MASK)
        and c
        ret z
        ld c, a                         ; C = removed
        xor (ix + AST_MASK)
        ld (ix + AST_MASK), a
        jr nz, split
        ld (ix + AST_FLAGS), 0
        jr done
split:
        push bc
        call asteroid_separate
        pop bc
done:
        ld a, c
        ret
        ENDP

asteroid_place:     DEFW 0              ; the arguments, while the record is made: x, y
asteroid_random:    DEFW 0
asteroid_motion:    DEFW 0
asteroid_moved:    DEFB 0
asteroid_position: DEFB 0
