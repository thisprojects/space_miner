; A turret, as js/game/turret.js. It runs in bank 0 (z80/banks/bank0.asm), so it never draws and
; never touches 0xC000 and above outside the bank. Needs constants.asm, structs.asm, pool.asm,
; random.asm, collision.asm, damage.asm, explosion.asm, turret-tables.asm and enemyrocket.asm (for the
; aim and the launch, in the same bank).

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
        inc hl
        inc hl
        ld (hl), TURRET_RANGE           ; TURRET_SIGHT
        inc hl
        ld (hl), TURRET_INTERVAL        ; TURRET_PERIOD
        dec hl
        dec hl
        dec hl                          ; back to TURRET_TIMER, for an arrival to write over
        or a
        ret
        ENDP

; The turrets of a zone arrive, as arriveTurrets in turret.js. HL = the pool, IX = the zone record,
; DE = the random generator, A = the zone number, B = how many (1 or 2). They take different places of
; the zone's four, with its hits, range and time between shots. Changes AF, BC, DE and HL.
turret_arrive_all:
        PROC
        LOCAL next, placed, plain
        ld (turret_pool), hl
        ld h, FLAG_ACTIVE
        cp TURRET_ARMOURED_ZONE
        jr c, plain
        ld h, FLAG_ACTIVE | TURRET_ARMOURED
plain:
        push af
        ld a, h
        ld (turret_flags), a
        pop af
        add a, a
        add a, a
        add a, a
        ld c, a                         ; the zone's places: 8 bytes each
        push bc
        ex de, hl
        call random_next16
        pop bc
        ld a, e
        and 3
        ld (turret_pick), a
        ld a, e
        rrca
        rrca
        and 1
        inc a                           ; 1 or 2 round the four, so the second is another place
        ld (turret_step), a
next:
        push bc
        ld a, (turret_pick)
        add a, a
        add a, c
        ld e, a
        ld d, 0
        ld hl, ZONE_TURRET_PLACES
        add hl, de
        ld b, (hl)
        inc hl
        ld c, (hl)
        ld hl, (turret_pool)
        call turret_place
        jr c, placed                    ; no room
        ld a, (ix + ZONE_TURRET_EVERY)
        ld (hl), a                      ; TURRET_TIMER
        dec hl
        ld a, (ix + ZONE_TURRET_HITS)
        ld (hl), a
        inc hl
        inc hl
        inc hl
        ld a, (ix + ZONE_TURRET_RANGE)
        ld (hl), a                      ; TURRET_SIGHT
        inc hl
        ld a, (ix + ZONE_TURRET_EVERY)
        ld (hl), a                      ; TURRET_PERIOD
        ld de, TURRET_FLAGS - TURRET_PERIOD
        add hl, de
        ld a, (turret_flags)
        ld (hl), a
placed:
        ld a, (turret_step)
        ld hl, turret_pick
        add a, (hl)
        and 3
        ld (hl), a
        pop bc
        djnz next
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
        ld h, (ix + TURRET_SIGHT)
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
        add a, (ix + TURRET_PERIOD)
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
; blast. A turret with none left is gone, in a ring. Returns in A how many were. Changes AF, BC, DE,
; HL and IX.
turret_blast_all:
        PROC
        LOCAL next_rocket, next, hit, skip, rocket_done, wounded
        ld (turret_size), a
        ld (turret_rings), bc
        ld (turret_pool), hl
        xor a
        ld (turret_gone), a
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
        bit 1, (ix + TURRET_FLAGS)      ; TURRET_ARMOURED
        jr z, wounded
        ld a, (turret_size)
        cp TURRET_PIERCE
        jr nc, wounded
        ld a, 1
        ld (tough + TOUGH_PLINK), a     ; it only sounds, as a tough asteroid does
        jr skip
wounded:
        dec (ix + TURRET_HITS)
        jr nz, skip
        ld hl, (turret_rings)
        ld b, (ix + TURRET_X)
        ld c, (ix + TURRET_Y)
        call explosion_at
        ld (ix + TURRET_FLAGS), 0
        ld hl, turret_gone
        inc (hl)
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
        ld a, (turret_gone)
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
turret_gone:        DEFB 0              ; turrets destroyed by this update's blasts
turret_flags:       DEFB 0              ; an arrival: what a new turret's flags are
turret_pick:        DEFB 0              ; an arrival: the place taken, 0 to 3
turret_step:        DEFB 0              ; and how far round to the next
