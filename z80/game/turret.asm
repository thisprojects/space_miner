; A turret, as js/game/turret.js. It runs in bank 0 (z80/banks/bank0.asm), so it never draws and
; never touches 0xC000 and above outside the bank. Needs constants.asm, structs.asm, pool.asm,
; random.asm, collision.asm, damage.asm, explosion.asm and enemyrocket.asm (for the aim and the
; launch, in the same bank).

; HL = the pool of turrets, B, C = x, y. A whole turret there, which first fires after a full
; interval. It is moved onto the grid its bitmap is drawn on: x = 6 + 8n, up to 246, and y from 6 to
; PLAYFIELD_HEIGHT - 7. Returns carry set if there are two. Changes AF, BC, DE and HL.
turret_place:
        PROC
        LOCAL column_ok, top_ok, row_ok
        ld a, b
        and 0xF8
        or TURRET_RADIUS
        cp 256 - 16 + TURRET_RADIUS + 1
        jr c, column_ok
        sub 8
column_ok:
        ld b, a
        ld a, c
        cp TURRET_RADIUS
        jr nc, top_ok
        ld a, TURRET_RADIUS
top_ok:
        cp PLAYFIELD_HEIGHT - TURRET_RADIUS
        jr c, row_ok
        ld a, PLAYFIELD_HEIGHT - 1 - TURRET_RADIUS
row_ok:
        ld c, a
        push bc
        ld b, MAX_TURRETS
        ld c, TURRET_SIZE
        call pool_allocate
        pop bc
        ret c
        inc hl
        ld (hl), b                      ; TURRET_X
        inc hl
        ld (hl), c
        inc hl
        ld (hl), TURRET_HIT_POINTS
        inc hl
        ld (hl), TURRET_INTERVAL        ; TURRET_TIMER
        or a
        ret
        ENDP

; HL = the pool of turrets, IX = the ship, DE = the pool of enemy rockets, BC = the random
; generator. Turns each barrel to the ship, and fires when its time is up. With the ship out of
; range, or both rockets in flight, a turret waits at nothing. Changes AF, BC, DE, HL and IX.
turret_update_all:
        PROC
        LOCAL next, ready, done
        bit 0, (ix + SHIP_FLAGS)
        ret z
        ld (turret_ship), ix
        ld (turret_shots), de
        ld (turret_random), bc
        ld b, MAX_TURRETS
next:
        push bc
        push hl
        bit 0, (hl)
        jr z, done
        push hl
        pop ix
        ld hl, (turret_ship)
        call enemyrocket_ship_point
        ld b, (ix + TURRET_X)
        ld c, (ix + TURRET_Y)
        call enemyrocket_aim
        rrca                            ; the angle / 8: the quarter of the circle
        rrca
        rrca
        and 3
        ld (ix + TURRET_BARREL), a
        ld a, (ix + TURRET_TIMER)
        or a
        jr z, ready
        dec (ix + TURRET_TIMER)
        jr done
ready:
        ld hl, (turret_ship)
        call enemyrocket_ship_point
        ld b, (ix + TURRET_X)
        ld c, (ix + TURRET_Y)
        ld h, TURRET_RANGE
        call collision_near
        jr nc, done
        push ix
        ld b, (ix + TURRET_X)
        ld c, (ix + TURRET_Y)
        ld hl, (turret_shots)
        ld de, (turret_ship)
        call enemyrocket_launch
        pop ix
        jr c, done                      ; both in flight
        ld hl, (turret_random)
        call random_next16
        ld a, e
        and TURRET_JITTER
        add a, TURRET_INTERVAL
        ld (ix + TURRET_TIMER), a
done:
        pop hl
        ld de, TURRET_SIZE
        add hl, de
        pop bc
        djnz next
        ret
        ENDP

; HL = the pool of turrets, DE = the pool of the player's rockets, BC = the pool of explosions,
; A = the blast size. One hit for each rocket that has just gone off on a turret or with it in the
; blast. A turret with none left is gone, in a ring. Changes AF, BC, DE, HL and IX.
turret_blast_all:
        PROC
        LOCAL next_rocket, next, hit, skip, rocket_done
        ld (turret_size), a
        ld (turret_rings), bc
        ld (turret_pool), hl
        ex de, hl                       ; HL = the rockets
        ld b, MAX_ROCKETS
next_rocket:
        push bc
        push hl
        ld a, (hl)
        and FLAG_ACTIVE | FLAG_EXPLODED
        cp FLAG_ACTIVE | FLAG_EXPLODED
        jr nz, rocket_done
        inc hl
        ld b, (hl)                      ; ROCKET_X
        inc hl
        ld c, (hl)                      ; ROCKET_Y
        ld (turret_point), bc
        ld hl, (turret_pool)
        ld b, MAX_TURRETS
next:
        push bc
        push hl
        bit 0, (hl)
        jr z, skip
        push hl
        pop ix
        ld bc, (turret_point)
        ld d, (ix + TURRET_X)
        ld e, (ix + TURRET_Y)
        ld h, TURRET_RADIUS
        call collision_near
        jr c, hit
        ld bc, (turret_point)
        ld d, (ix + TURRET_X)
        ld e, (ix + TURRET_Y)
        ld a, (turret_size)
        call collision_in_blast
        jr nc, skip
hit:
        dec (ix + TURRET_HITS)
        jr nz, skip
        ld hl, (turret_rings)
        ld b, (ix + TURRET_X)
        ld c, (ix + TURRET_Y)
        call explosion_at
        ld (ix + TURRET_FLAGS), 0
skip:
        pop hl
        ld de, TURRET_SIZE
        add hl, de
        pop bc
        djnz next
rocket_done:
        pop hl
        ld de, ROCKET_SIZE
        add hl, de
        pop bc
        djnz next_rocket
        ret
        ENDP

; HL = the pool of turrets, IX = the ship, DE = the cargo. Flying into a turret hurts as a
; crash into an asteroid does. Returns carry set if it did. IX is kept. Changes AF, BC, DE and HL.
turret_collide_all:
        PROC
        LOCAL next, skip, crash, none
        bit 0, (ix + SHIP_FLAGS)
        jr z, none
        ld a, (ix + SHIP_SAFE)
        or a
        jr nz, none
        ld (turret_cargo), de
        ld b, MAX_TURRETS
next:
        bit 0, (hl)
        jr z, skip
        push hl
        push bc
        inc hl
        ld d, (hl)                      ; TURRET_X
        inc hl
        ld e, (hl)
        ld b, (ix + SHIP_X + 1)
        ld c, (ix + SHIP_Y + 1)
        ld h, TURRET_CRASH_RADIUS
        call collision_near
        pop bc
        pop hl
        jr c, crash
skip:
        ld de, TURRET_SIZE
        add hl, de
        djnz next
none:
        or a
        ret
crash:
        ld (ix + SHIP_SAFE), SAFE_UPDATES
        ld hl, (turret_cargo)
        ld a, COLLISION_DAMAGE
        call damage_harm
        scf
        ret
        ENDP

turret_ship:        DEFW 0
turret_shots:       DEFW 0              ; the enemy rockets' pool
turret_random:      DEFW 0
turret_cargo:       DEFW 0
turret_pool:        DEFW 0
turret_rings:       DEFW 0              ; the explosions' pool
turret_point:       DEFW 0              ; x, y of the rocket gone off
turret_size:        DEFB 0              ; the blast size
