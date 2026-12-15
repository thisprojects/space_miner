; What harms the ship: flying into asteroids, and its own rocket blasts, as js/game/damage.js.
; Each hit also costs one of each ore aboard.
; Needs constants.asm, structs.asm, tables.asm, collision.asm, asteroid.asm, ship.asm, pool.asm
; and ore.asm (the cargo).

; IX = the ship, HL = the cargo, A = the hull taken off. Changes AF, BC, DE and HL.
damage_harm:
        push hl
        call ship_damage
        pop hl
        jp cargo_lose_one

; IX = the ship, HL = an asteroid. Returns A = the position (0-3) of the quarter the ship is
; touching, or 255. Looks at the centre, then the nose and the two tail corners of the outline.
; IX is kept. Changes AF, BC, DE and HL.
damage_touching:
        PROC
        LOCAL miss, next, negative, placed
        ld (damage_rock), hl
        ld b, (ix + SHIP_X + 1)
        ld c, (ix + SHIP_Y + 1)
        ld (damage_point), bc
        ld de, AST_X + 1
        add hl, de
        ld d, (hl)
        inc hl
        inc hl
        ld e, (hl)                      ; D, E = the asteroid's x, y
        ld h, ASTEROID_RADIUS + SHIP_RADIUS
        call collision_near             ; B, C = the ship
        jr nc, miss
        ld bc, (damage_point)
        call damage_quarter_at
        cp 255
        ret nz
        ld l, (ix + SHIP_ANGLE)         ; 10 bytes of outline for each angle
        ld h, 0
        ld d, h
        ld e, l
        add hl, hl
        ld b, h
        ld c, l                         ; angle * 2
        add hl, hl
        add hl, hl
        add hl, bc                      ; angle * 10
        ld de, SHIP_SHAPE
        add hl, de
        ld (damage_outline), hl
        xor a
        ld (damage_index), a
next:
        ld a, (damage_index)
        ld e, a
        ld d, 0
        ld hl, damage_vertices
        add hl, de
        ld e, (hl)                      ; the offset of the vertex in the outline
        ld hl, (damage_outline)
        add hl, de
        ld a, (ix + SHIP_X + 1)
        add a, (hl)
        ld b, a                         ; the vertex, across
        inc hl
        ld c, (hl)
        ld a, (ix + SHIP_Y + 1)
        bit 7, c
        jr nz, negative
        add a, c
        cp PLAYFIELD_HEIGHT
        jr c, placed
        sub PLAYFIELD_HEIGHT
        jr placed
negative:
        add a, c
        jr c, placed
        add a, PLAYFIELD_HEIGHT
placed:
        ld c, a
        call damage_quarter_at
        cp 255
        ret nz
        ld a, (damage_index)
        inc a
        ld (damage_index), a
        cp 3
        jr nz, next
miss:
        ld a, 255
        ret
        ENDP

; B, C = a point: the position of the quarter of the asteroid in damage_rock there, or 255. IX
; is kept. Changes AF, BC, DE and HL.
damage_quarter_at:
        push ix
        ld ix, (damage_rock)
        call collision_quarter_at
        pop ix
        ret

; IX = the ship, HL = the pool of asteroids, DE = the cargo. Flying into a quarter breaks it off,
; with no ore, and damages the ship. Then nothing can be collided with for SAFE_UPDATES, so one
; crash counts once. Returns carry set if it crashed. Changes AF, BC, DE and HL.
damage_collide_ship:
        PROC
        LOCAL next, skip, none, shift, shifted
        bit 0, (ix + SHIP_FLAGS)        ; FLAG_ACTIVE
        jr z, none
        ld a, (ix + SHIP_SAFE)
        or a
        jr nz, none
        ld (damage_cargo), de
        ld (damage_pool), hl
        ld b, MAX_ASTEROIDS
next:
        push bc
        push hl
        bit 0, (hl)
        jr z, skip
        call damage_touching
        cp 255
        jr z, skip
        ld b, a                         ; break off that quarter
        inc b
        ld a, 1
shift:
        dec b
        jr z, shifted
        add a, a
        jr shift
shifted:
        pop hl
        pop bc
        push ix                         ; the ship, while IX is the asteroid
        push hl
        pop ix
        ld hl, (damage_pool)
        call asteroid_damage
        pop ix
        ld (ix + SHIP_SAFE), SAFE_UPDATES
        ld hl, (damage_cargo)
        ld a, COLLISION_DAMAGE
        call damage_harm
        scf
        ret
skip:
        pop hl
        ld de, AST_SIZE
        add hl, de
        pop bc
        djnz next
none:
        or a
        ret
        ENDP

; IX = the ship, HL = the pool of rockets, DE = the cargo. Damages the ship once for each rocket
; that has just gone off near it. Call it after rocket_update_all. Changes AF, BC, DE and HL.
damage_blast_ship:
        PROC
        LOCAL next, skip
        ld (damage_cargo), de
        ld b, MAX_ROCKETS
next:
        bit 0, (ix + SHIP_FLAGS)
        ret z
        ld a, (hl)
        and FLAG_ACTIVE | FLAG_EXPLODED
        cp FLAG_ACTIVE | FLAG_EXPLODED
        jr nz, skip
        push bc
        push hl
        inc hl
        ld b, (hl)
        inc hl
        ld c, (hl)                      ; the blast
        ld d, (ix + SHIP_X + 1)
        ld e, (ix + SHIP_Y + 1)
        call collision_in_blast
        jr nc, spared
        ld hl, (damage_cargo)
        ld a, BLAST_DAMAGE
        call damage_harm
spared:
        pop hl
        pop bc
skip:
        ld de, ROCKET_SIZE
        add hl, de
        djnz next
        ret
        ENDP

damage_vertices:    DEFB 2 * 0, 2 * 1, 2 * 3      ; the nose and the two tail corners
damage_rock:        DEFW 0
damage_point:       DEFW 0
damage_outline:     DEFW 0
damage_index:       DEFB 0
damage_cargo:       DEFW 0
damage_pool:        DEFW 0
