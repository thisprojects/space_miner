; What harms the ship: flying into asteroids, and its own rocket blasts, as js/game/damage.js.
; Each hit also costs one of each ore aboard.
; Needs constants.asm, structs.asm, tables.asm, collision.asm, asteroid.asm, ship.asm, pool.asm
; and ore.asm (the cargo), and the program defines `fleet` (shiptype.asm).

PLOUGH_SKIP         EQU 2               ; in FLEET_PLOUGHED: the next ploughed quarter drops no ore

; IX = the ship, HL = the cargo, A = the hull taken off. Changes AF, BC, DE and HL.
damage_harm:
        push hl
        call ship_damage
        pop hl
        jp cargo_lose_one

; IX = the ship, HL = an asteroid. Carry set if it is near enough for the ship to touch it, and
; the asteroid and the ship's place are kept for damage_touching. IX is kept. Changes AF, BC, DE
; and HL.
damage_near:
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
        jp collision_near               ; B, C = the ship

; IX = the ship, B = how many points of its outline to test, DE = their offsets (2 bytes for each
; vertex). Returns A = the position (0-3) of the quarter of the asteroid kept by damage_near that
; the centre of the ship is in, or failing that one of those points, or 255. IX is kept. Changes
; AF, BC, DE and HL.
damage_touching:
        push bc
        push de
        ld bc, (damage_point)
        call damage_quarter_at
        pop de
        pop bc
        cp 255
        ret nz
; As damage_touching, without the centre.
damage_points:
        PROC
        LOCAL next, negative, placed, miss
        ld a, b
        ld (damage_count), a
        ld (damage_list), de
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
        ld hl, (damage_list)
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
        ld hl, damage_count
        cp (hl)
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

; A = a position (0-3). Returns A = the mask with that quarter's bit. Changes B.
damage_mask:
        PROC
        LOCAL shift, shifted
        ld b, a
        inc b
        ld a, 1
shift:
        dec b
        ret z
        add a, a
        jr shift
        ENDP

; IX = the ship, A = the position of the quarter of the asteroid in damage_rock that a front corner
; of the plough is in. Breaks it off for nothing, and drops a piece of ore from it on every other
; one, the first included (a tough asteroid's always drop one). Sets FLEET_PLOUGHED. IX is kept.
; Changes AF, BC, DE and HL.
damage_plough_quarter:
        PROC
        LOCAL drop, no_drop, soft, kept
        call damage_mask
        push ix                         ; the ship, while IX is the asteroid
        ld ix, (damage_rock)
        ld c, a
        ld a, (ix + AST_FLAGS)
        and FLAG_TOUGH
        ld (damage_hard), a
        ld a, c
        ld hl, (damage_pool)
        call asteroid_break
        ld (damage_removed), a
        ld a, (fleet + FLEET_PLOUGHED)
        and PLOUGH_SKIP
        ld c, a                         ; C = the ore of this one is skipped
        ld a, (damage_hard)
        or a
        jr nz, drop
        ld a, c
        or a
        jr nz, no_drop
drop:
        ld a, (damage_removed)
        ld hl, (damage_ore)
        ld de, (damage_random)
        push bc
        call ore_release                ; IX is the asteroid
        pop bc
no_drop:
        ld a, (damage_hard)
        or a
        jr nz, kept
        ld a, c
        xor PLOUGH_SKIP                 ; the next one is the other way
        ld c, a
kept:
        ld a, c
        or 1                            ; a quarter was ploughed, for the sound
        ld (fleet + FLEET_PLOUGHED), a
        pop ix
        ret
        ENDP

; IX = the ship, HL = the pool of asteroids, DE = the cargo, BC = the pool of ore, IY = the random
; generator. Flying into a quarter breaks it off, with no ore, and damages the ship. Then nothing
; can be collided with for SAFE_UPDATES, so one crash counts once. Returns carry set if it
; crashed. A ship with a plough breaks a quarter with its front corners alone for nothing: no
; damage and no pause, and it can do so while the pause runs. Changes AF, BC, DE, HL and IY.
damage_collide_ship:
        PROC
        LOCAL next, skip, none, ready, body, hull, front, rammed, searched
        ld (damage_cargo), de
        ld (damage_pool), hl
        ld (damage_ore), bc
        ld (damage_random), iy
        ld a, (fleet + FLEET_PLOUGHED)
        and PLOUGH_SKIP                 ; the sound's flag is for one update
        ld (fleet + FLEET_PLOUGHED), a
        ld a, (fleet + FLEET_PLOUGH)
        ld (damage_plough), a
        bit 0, (ix + SHIP_FLAGS)        ; FLAG_ACTIVE
        jr z, none
        ld a, (ix + SHIP_SAFE)
        ld (damage_safe), a
        or a
        jr z, ready
        ld a, (damage_plough)           ; during the pause only a plough does anything
        or a
        jr z, none
ready:
        ld hl, (damage_pool)
        ld b, MAX_ASTEROIDS
next:
        push bc
        push hl
        bit 0, (hl)
        jr z, skip
        call damage_near
        jr nc, skip
        ld a, (damage_safe)
        or a
        jr nz, front                    ; no body can be hit in the pause
        ld a, (damage_plough)
        or a
        ld de, damage_hull
        ld b, 3
        jr z, body
        ld de, damage_plough_body
        ld b, 2
body:
        call damage_touching
        cp 255
        jr z, front
        call damage_mask                ; break off that quarter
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
front:
        ld a, (damage_plough)
        or a
        jr z, skip
        ld de, damage_plough_front
        ld b, 2
        call damage_points
        cp 255
        jr z, skip
        call damage_plough_quarter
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

; IX = the ship, HL = the pool of rockets, DE = the cargo, A = the blast size. Damages the ship
; once for each rocket that has just gone off near it. Call it after rocket_update_all. Changes
; AF, BC, DE and HL.
damage_blast_ship:
        PROC
        LOCAL next, skip
        ld (damage_size), a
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
        ld a, (damage_size)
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

damage_hull:        DEFB 2 * 0, 2 * 1, 2 * 3      ; the nose and the two tail corners
damage_plough_body: DEFB 2 * 2, 2 * 3             ; a plough ship's tail corners
damage_plough_front: DEFB 2 * 0, 2 * 1            ; and its plough, the front corners
damage_rock:        DEFW 0
damage_point:       DEFW 0
damage_outline:     DEFW 0
damage_index:       DEFB 0
damage_cargo:       DEFW 0
damage_size:        DEFB 0              ; the blast size
damage_pool:        DEFW 0
damage_ore:         DEFW 0              ; the pool of ore and the random generator, for the plough's ore
damage_random:      DEFW 0
damage_list:        DEFW 0              ; the outline points being tested, and how many
damage_count:       DEFB 0
damage_safe:        DEFB 0              ; the ship's pause, and whether it has a plough, kept for the update
damage_plough:      DEFB 0
damage_hard:        DEFB 0              ; the quarter being ploughed is tough
damage_removed:     DEFB 0
