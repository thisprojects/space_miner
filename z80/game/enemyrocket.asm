; A turret's rocket, as js/game/enemyrocket.js: it steers towards the ship, turning one step every
; ENEMY_TURN_EVERY updates, and ends on the ship or on an asteroid quarter, in a flash.
; Needs constants.asm, structs.asm, tables.asm, pool.asm, motion.asm, collision.asm, asteroid.asm
; and damage.asm (and ship.asm and the cargo, which that needs).

; B, C = x, y; D, E = x2, y2. Returns A = the angle (0-31) from the first point to the second, the
; shorter way round the playfield: the signs of the two distances and a comparison of their sizes
; by shifts (enemyrocket_steps). Changes AF, BC, DE and HL.
enemyrocket_aim:
        PROC
        LOCAL right, up, level, across, join, flipped, done
        ld a, d
        sub b                           ; dx, a signed byte
        ld h, 0                         ; H: bit 0 = to the left, bit 1 = downwards
        jp p, right
        inc h
        neg
right:
        ld d, a                         ; D = |dx|
        ld b, c
        ld c, e
        call collision_down             ; A = dy
        or a
        jp m, up
        jr z, level
        set 1, h
        jr level
up:
        neg
level:
        ld e, a                         ; E = |dy|
        cp d
        jr c, across                    ; nearer the horizontal than the vertical
        ld b, d
        ld c, e
        call enemyrocket_steps
        jr join
across:
        ld b, e
        ld c, d
        call enemyrocket_steps
        ld b, a
        ld a, ANGLE_STEPS / 4
        sub b
join:
        bit 1, h
        jr z, flipped
        ld b, a
        ld a, ANGLE_STEPS / 2
        sub b
flipped:
        bit 0, h
        jr z, done
        ld b, a
        ld a, ANGLE_STEPS
        sub b
done:
        and ANGLE_STEPS - 1
        ret
        ENDP

; B = the shorter side, C = the longer. Returns A = how many of 4 thresholds the shorter passes:
; 1/8, 5/16, 1/2 and 13/16 of the longer, each made from shifts. Changes AF, DE and L.
enemyrocket_steps:
        ld a, c
        srl a
        ld d, a                         ; D = a half
        srl a
        ld e, a                         ; E = a quarter
        srl a
        ld l, a                         ; L = an eighth
        srl a                           ; A = a sixteenth
        add a, e
        ld e, a                         ; E = a quarter and a sixteenth
        add a, d                        ; A = the longer's 13/16
        cp b
        ld a, 4
        ret c
        ld a, d
        cp b
        ld a, 3
        ret c
        ld a, e
        cp b
        ld a, 2
        ret c
        ld a, l
        cp b
        ld a, 1
        ret c
        xor a
        ret

; IX = a rocket, A = an angle (0-31). Sets the angle and the velocity for it: 3 times SIN_TABLE.
; Changes AF, DE and HL.
enemyrocket_head:
        ld (ix + ENEMY_ROCKET_ANGLE), a
        call enemyrocket_three_sines
        ld (ix + ENEMY_ROCKET_DX), l
        ld (ix + ENEMY_ROCKET_DX + 1), h
        ld a, (ix + ENEMY_ROCKET_ANGLE)
        add a, ANGLE_STEPS - ANGLE_STEPS / 4    ; minus the cosine: down is more y
        and ANGLE_STEPS - 1
        call enemyrocket_three_sines
        ld (ix + ENEMY_ROCKET_DY), l
        ld (ix + ENEMY_ROCKET_DY + 1), h
        ret

; A = an angle. Returns HL = 3 times its sine, as a signed 16-bit number. Changes AF and DE.
enemyrocket_three_sines:
        ld e, a
        ld d, 0
        ld hl, SIN_TABLE
        add hl, de
        ld e, (hl)
        ld a, e
        rla
        sbc a, a
        ld d, a                         ; DE = the sine, signed
        ld h, d
        ld l, e
        add hl, hl
        add hl, de
        ret

; HL = the ship. Returns D, E = its x, y in pixels. Changes HL.
enemyrocket_ship_point:
        ld de, SHIP_X + 1
        add hl, de
        ld d, (hl)
        inc hl
        inc hl
        ld e, (hl)
        ret

; IX = a rocket. Once every ENEMY_TURN_EVERY updates, one step towards the ship. Changes AF, BC, DE
; and HL.
enemyrocket_steer:
        PROC
        LOCAL back, turn
        dec (ix + ENEMY_ROCKET_WAIT)
        ret nz
        ld (ix + ENEMY_ROCKET_WAIT), ENEMY_TURN_EVERY
        ld hl, (enemyrocket_ship)
        call enemyrocket_ship_point
        ld b, (ix + ENEMY_ROCKET_X + 1)
        ld c, (ix + ENEMY_ROCKET_Y + 1)
        call enemyrocket_aim
        sub (ix + ENEMY_ROCKET_ANGLE)
        and ANGLE_STEPS - 1
        ret z
        cp ANGLE_STEPS / 2
        ld a, (ix + ENEMY_ROCKET_ANGLE)
        jr nc, back
        inc a
        jr turn
back:
        dec a
turn:
        and ANGLE_STEPS - 1
        jr enemyrocket_head
        ENDP

; IX = a rocket. Returns carry set if it is on the ship, which must be active. Changes AF, BC, DE
; and HL.
enemyrocket_hits_ship:
        ld hl, (enemyrocket_ship)
        bit 0, (hl)
        jr nz, active
        or a
        ret
active:
        call enemyrocket_ship_point
        ld b, (ix + ENEMY_ROCKET_X + 1)
        ld c, (ix + ENEMY_ROCKET_Y + 1)
        ld h, ENEMY_ROCKET_RADIUS
        jp collision_near

; IX = a rocket. If it is on a quarter of an asteroid, breaks that quarter off (a tough one stays
; whole) and returns carry set. IX is kept. Changes AF, BC, DE and HL.
enemyrocket_break:
        PROC
        LOCAL next, miss, skip
        push ix
        ld b, (ix + ENEMY_ROCKET_X + 1)
        ld c, (ix + ENEMY_ROCKET_Y + 1)
        ld (enemyrocket_point), bc
        ld hl, (enemyrocket_rocks)
        ld b, MAX_ASTEROIDS
next:
        bit 0, (hl)
        jr z, skip
        push bc
        push hl
        push hl
        pop ix
        ld bc, (enemyrocket_point)
        ld d, (ix + AST_X + 1)
        ld e, (ix + AST_Y + 1)
        ld h, ASTEROID_RADIUS
        call collision_near
        jr nc, miss
        ld bc, (enemyrocket_point)
        call collision_quarter_at
        cp 255
        jr z, miss
        call damage_mask
        ld hl, (enemyrocket_rocks)
        call asteroid_damage
        pop hl
        pop bc
        pop ix
        scf
        ret
miss:
        pop hl
        pop bc
skip:
        ld de, AST_SIZE
        add hl, de
        djnz next
        pop ix
        or a
        ret
        ENDP

; HL = the pool of enemy rockets, B, C = x, y of a turret, DE = the ship. A rocket there, heading for
; the ship. Returns carry set if both are in flight; otherwise IX = the rocket. Changes AF, BC, DE,
; HL and IX.
enemyrocket_launch:
        ld (enemyrocket_point), bc
        ld (enemyrocket_ship), de
        ld b, MAX_ENEMY_ROCKETS
        ld c, ENEMY_ROCKET_SIZE
        call pool_allocate
        ret c
        push hl
        pop ix
        ld bc, (enemyrocket_point)
        ld (ix + ENEMY_ROCKET_X + 1), b ; the fractions are 0
        ld (ix + ENEMY_ROCKET_Y + 1), c
        ld hl, (enemyrocket_ship)
        call enemyrocket_ship_point
        call enemyrocket_aim
        call enemyrocket_head
        ld (ix + ENEMY_ROCKET_LEFT), ENEMY_ROCKET_LIFE
        ld (ix + ENEMY_ROCKET_WAIT), ENEMY_TURN_EVERY
        or a
        ret

; HL = the pool of enemy rockets, IX = the ship, DE = the pool of asteroids, BC = the cargo. Ends
; the flashes of the last update, then steers and moves the rest. One that reaches the ship takes
; ENEMY_ROCKET_DAMAGE from its hull and one of each ore. Changes AF, BC, DE, HL and IX.
enemyrocket_update_all:
        PROC
        LOCAL next, rocks, exploded, free, done
        ld (enemyrocket_ship), ix
        ld (enemyrocket_rocks), de
        ld (enemyrocket_cargo), bc
        ld b, MAX_ENEMY_ROCKETS
next:
        push bc
        push hl
        push hl
        pop ix
        bit 0, (ix + ENEMY_ROCKET_FLAGS)
        jr z, done
        bit 2, (ix + ENEMY_ROCKET_FLAGS) ; FLAG_EXPLODED
        jr nz, free
        dec (ix + ENEMY_ROCKET_LEFT)
        jr z, free
        call enemyrocket_steer
        push ix
        pop hl
        call motion_move
        call enemyrocket_hits_ship
        jr nc, rocks
        push ix
        ld ix, (enemyrocket_ship)
        ld hl, (enemyrocket_cargo)
        ld a, ENEMY_ROCKET_DAMAGE
        call damage_harm
        pop ix
        jr exploded
rocks:
        call enemyrocket_break
        jr nc, done
exploded:
        set 2, (ix + ENEMY_ROCKET_FLAGS)
        jr done
free:
        ld (ix + ENEMY_ROCKET_FLAGS), 0
done:
        pop hl
        pop bc
        ld de, ENEMY_ROCKET_SIZE
        add hl, de
        djnz next
        ret
        ENDP

enemyrocket_ship:   DEFW 0              ; the ship, the asteroids' pool and the cargo, for the update
enemyrocket_rocks:  DEFW 0
enemyrocket_cargo:  DEFW 0
enemyrocket_point:  DEFW 0              ; x, y of the rocket being tested
