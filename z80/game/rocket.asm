; Rockets fly in a straight line to the mark and go off at the first thing in the way, as
; js/game/rocket.js. The blast itself comes later: a rocket that has gone off is only marked
; (FLAG_EXPLODED), and freed by the next update.
; Needs constants.asm, structs.asm, pool.asm, collision.asm, tables.asm, asteroid.asm and ore.asm.

; IX = a new rocket, B, C = x, y of the ship, D, E = x, y of the mark. Sets the path to the
; mark, the shorter way round, across an edge if need be. Changes AF, BC, DE and HL.
rocket_aim:
        PROC
        LOCAL right, down, flat, both
        ld (ix + ROCKET_X), b
        ld (ix + ROCKET_Y), c
        ld a, d
        sub b
        ld h, a                         ; H = across, a signed byte
        ld b, c
        ld c, e
        call collision_down
        ld l, a                         ; L = down
        ld a, 1
        bit 7, h
        jr z, right
        ld a, -1
right:
        ld (ix + ROCKET_STEP_X), a
        ld a, 1
        bit 7, l
        jr z, down
        ld a, -1
down:
        ld (ix + ROCKET_STEP_Y), a
        ld a, h
        call collision_abs
        ld b, a                         ; B = how far across
        ld a, l
        call collision_abs
        ld c, a                         ; C = how far down
        ld a, b
        cp c
        jr nc, flat
        set 1, (ix + ROCKET_FLAGS)      ; FLAG_STEEP: down is the longer side
        ld a, b
        ld b, c
        ld c, a
flat:
        ld (ix + ROCKET_MAJOR), b       ; B = the longer side, C = the shorter
        ld (ix + ROCKET_MINOR), c
        ld (ix + ROCKET_LEFT), b
        ld a, b
        srl a
        ld (ix + ROCKET_ERROR), a
        ld (ix + ROCKET_FUEL), ROCKET_RANGE * 2
        ret
        ENDP

; IX = a rocket. One pixel along the path. Returns carry set if it moved, clear if there was
; not enough range left for it. A diagonal step costs half as much again, so the range is about
; the same every way. Changes AF, BC.
rocket_step:
        PROC
        LOCAL straight, fuel_ok, no_carry, move_x, no_x, move_y, y_ok, y_up, y_stored, fail
        ld a, (ix + ROCKET_ERROR)
        sub (ix + ROCKET_MINOR)
        ld c, a
        ld b, 0                         ; B = 1 if both axes move
        jr nc, straight
        inc b
straight:
        ld a, (ix + ROCKET_FUEL)
        sub 2
        jr c, fail
        bit 0, b
        jr z, fuel_ok
        sub 1
        jr c, fail
fuel_ok:
        ld (ix + ROCKET_FUEL), a
        ld a, c
        bit 0, b
        jr z, no_carry
        add a, (ix + ROCKET_MAJOR)
no_carry:
        ld (ix + ROCKET_ERROR), a
        bit 0, b
        jr nz, move_x
        bit 1, (ix + ROCKET_FLAGS)      ; FLAG_STEEP
        jr nz, no_x
move_x:
        ld a, (ix + ROCKET_X)
        add a, (ix + ROCKET_STEP_X)
        ld (ix + ROCKET_X), a
no_x:
        bit 0, b
        jr nz, move_y
        bit 1, (ix + ROCKET_FLAGS)
        jr z, y_ok
move_y:
        ld a, (ix + ROCKET_Y)
        add a, (ix + ROCKET_STEP_Y)
        cp PLAYFIELD_HEIGHT
        jr c, y_stored
        cp 200                          ; it is 255 if it went below 0
        jr nc, y_up
        sub PLAYFIELD_HEIGHT
        jr y_stored
y_up:
        add a, PLAYFIELD_HEIGHT
y_stored:
        ld (ix + ROCKET_Y), a
y_ok:
        dec (ix + ROCKET_LEFT)
        scf
        ret
fail:
        or a
        ret
        ENDP

; HL = a pool, B = how many records (1 or more), C = the size of each, DE = a list. Writes the
; address of each record in use that may be within STRIKE_REACH of rocket_point (B, C = x, y),
; then a zero word: a cheap test, which lets through every record that could be struck. Records
; of asteroids and ore keep their whole pixels at the same offsets. Changes AF, BC, DE, HL.
rocket_gather:
        PROC
        LOCAL next, below, hit, step
        ld (rocket_cursor), de
        ld de, (rocket_point)           ; D = x, E = y
        push ix
        push hl
        pop ix
        ld h, b                         ; H = how many are left
        ld b, 0                         ; BC = the size of a record
next:
        bit 0, (ix + 0)
        jr z, step
        ld a, (ix + MOVE_X + 1)         ; within the reach across, wrapping at 256
        sub d
        add a, STRIKE_REACH
        cp STRIKE_REACH * 2 + 1
        jr nc, step
        ld a, (ix + MOVE_Y + 1)         ; down: near, or so far that it wraps round
        sub e
        jr nc, below
        neg
below:
        cp STRIKE_REACH + 1
        jr c, hit
        cp PLAYFIELD_HEIGHT - STRIKE_REACH
        jr c, step
hit:
        push hl
        ld (rocket_hit), ix
        ld hl, (rocket_cursor)
        ld a, (rocket_hit)
        ld (hl), a
        inc hl
        ld a, (rocket_hit + 1)
        ld (hl), a
        inc hl
        ld (rocket_cursor), hl
        pop hl
step:
        add ix, bc
        dec h
        jr nz, next
        ld hl, (rocket_cursor)
        xor a
        ld (hl), a
        inc hl
        ld (hl), a
        pop ix
        ret
        ENDP

; IX = a rocket. Returns carry set if its pixel is on an ore piece or on a quarter of an
; asteroid, among those that rocket_gather listed. IX is kept. Changes AF, BC, DE and HL.
rocket_strikes:
        PROC
        LOCAL ore_next, ore_hit, rock_next, rock_hit, none
        ld b, (ix + ROCKET_X)
        ld c, (ix + ROCKET_Y)
        ld (rocket_point), bc
        ld hl, rocket_ore_list
ore_next:
        ld e, (hl)
        inc hl
        ld d, (hl)
        inc hl
        ld a, d
        or e
        jr z, ore_done
        push hl
        ex de, hl
        ld de, MOVE_X + 1
        add hl, de
        ld d, (hl)
        inc hl
        inc hl
        ld e, (hl)                      ; D, E = x, y of the piece
        ld bc, (rocket_point)
        ld h, ORE_RADIUS
        call collision_near
        pop hl
        jr nc, ore_next
        scf
        ret
ore_done:
        push ix                         ; the rocket, while IX looks at each asteroid
        ld hl, rocket_ast_list
rock_next:
        ld e, (hl)
        inc hl
        ld d, (hl)
        inc hl
        ld a, d
        or e
        jr z, none
        push hl
        push de
        pop ix
        ld bc, (rocket_point)
        call collision_quarter_at
        pop hl
        inc a                           ; 255 is a miss
        jr z, rock_next
        pop ix
        scf
        ret
none:
        pop ix
        or a
        ret
        ENDP

; IX = a rocket. Up to ROCKET_SPEED pixels along the path, each checked so that nothing is
; jumped over. The rocket goes off at the end of its path, when it runs out of range, or at
; the first thing in the way. Only what is within STRIKE_REACH of where it starts can be struck
; in that time, so that is listed first. Changes AF, BC, DE and HL.
rocket_update:
        PROC
        LOCAL next, boom, gone, clear
        ld b, (ix + ROCKET_X)
        ld c, (ix + ROCKET_Y)
        ld (rocket_point), bc
        ld hl, (rocket_ore)
        ld b, MAX_ORE
        ld c, ORE_SIZE
        ld de, rocket_ore_list
        call rocket_gather
        ld hl, (rocket_asteroids)
        ld b, MAX_ASTEROIDS
        ld c, AST_SIZE
        ld de, rocket_ast_list
        call rocket_gather
        ld hl, (rocket_ore_list)        ; nothing near at all, most of the time
        ld de, (rocket_ast_list)
        ld a, h
        or l
        or d
        or e
        ld (rocket_near), a
        ld b, ROCKET_SPEED
next:
        push bc
        ld a, (ix + ROCKET_LEFT)
        or a
        jr z, boom
        call rocket_step
        jr nc, boom
        ld a, (rocket_near)
        or a
        jr z, clear
        call rocket_strikes
        jr c, boom
clear:
        pop bc
        djnz next
        ld a, (ix + ROCKET_LEFT)
        or a
        ret nz
        jr gone
boom:
        pop bc
gone:
        set 2, (ix + ROCKET_FLAGS)      ; FLAG_EXPLODED
        ret
        ENDP

; HL = the pool of rockets, DE = the pool of asteroids, BC = the pool of ore: a rocket that has
; gone off is freed; any other flies on. Changes AF, BC, DE, HL and IX.
rocket_update_all:
        PROC
        LOCAL next, skip, free
        ld (rocket_asteroids), de
        ld (rocket_ore), bc
        ld b, MAX_ROCKETS
next:
        push bc
        push hl
        bit 0, (hl)
        jr z, skip
        push hl
        pop ix
        bit 2, (ix + ROCKET_FLAGS)      ; FLAG_EXPLODED
        jr nz, free
        call rocket_update
        jr skip
free:
        ld (ix + ROCKET_FLAGS), 0
skip:
        pop hl
        ld de, ROCKET_SIZE
        add hl, de
        pop bc
        djnz next
        ret
        ENDP

; HL = the pool of rockets, IX = the ship, DE = the laser. Fires from the ship at the mark.
; Returns carry set, and changes nothing, if the ship is gone, there is no mark or no free
; rocket; otherwise IX = the new rocket. Changes AF, BC, DE, HL and IX.
rocket_launch:
        PROC
        LOCAL none
        bit 0, (ix + SHIP_FLAGS)        ; FLAG_ACTIVE
        jr z, none
        ld a, (de)
        and FLAG_LASER_MARKED
        jr z, none
        ld b, (ix + SHIP_X + 1)
        ld c, (ix + SHIP_Y + 1)
        ld (rocket_point), bc
        ex de, hl                       ; DE = the pool, HL = the laser
        inc hl
        ld b, (hl)                      ; LASER_X
        inc hl
        ld c, (hl)                      ; LASER_Y
        ld (rocket_mark), bc
        ex de, hl
        ld b, MAX_ROCKETS
        ld c, ROCKET_SIZE
        call pool_allocate
        ret c
        push hl
        pop ix
        ld bc, (rocket_point)
        ld de, (rocket_mark)
        call rocket_aim
        or a
        ret
none:
        scf
        ret
        ENDP

; HL = the pool of rockets, DE = the pool of asteroids, BC = the pool of ore, IX = the random
; generator. For each rocket that has just gone off (call it once after rocket_update_all: an
; exploded rocket lasts one update): destroys the loose ore within its blast, then breaks every
; quarter within reach, releasing ore from each. All the loose ore goes first, so that no blast
; destroys what another has just released. Asteroids are visited in order, including any that a
; split has just made further along. Changes AF, BC, DE, HL and IX.
rocket_blast_all:
        PROC
        LOCAL ore_rocket, ore_skip, next_rocket, next_rock, skip_rock, skip, nothing
        ld (rocket_list), hl
        ld (rocket_asteroids), de
        ld (rocket_ore), bc
        ld (rocket_random), ix
        ld b, MAX_ROCKETS
ore_rocket:
        push bc
        push hl
        ld a, (hl)
        and FLAG_ACTIVE | FLAG_EXPLODED
        cp FLAG_ACTIVE | FLAG_EXPLODED
        jr nz, ore_skip
        inc hl
        ld b, (hl)                      ; ROCKET_X
        inc hl
        ld c, (hl)                      ; ROCKET_Y
        ld hl, (rocket_ore)
        call ore_blast
ore_skip:
        pop hl
        ld de, ROCKET_SIZE
        add hl, de
        pop bc
        djnz ore_rocket
        ld hl, (rocket_list)
        ld b, MAX_ROCKETS
next_rocket:
        push bc
        push hl
        ld a, (hl)
        and FLAG_ACTIVE | FLAG_EXPLODED
        cp FLAG_ACTIVE | FLAG_EXPLODED
        jr nz, skip
        inc hl
        ld b, (hl)                      ; ROCKET_X
        inc hl
        ld c, (hl)                      ; ROCKET_Y
        ld (rocket_point), bc
        ld hl, (rocket_asteroids)
        ld b, MAX_ASTEROIDS
next_rock:
        push bc
        push hl
        bit 0, (hl)
        jr z, skip_rock
        push hl
        pop ix
        ld bc, (rocket_point)
        call collision_quarters_within
        or a
        jr z, skip_rock
        ld hl, (rocket_asteroids)
        call asteroid_damage            ; A = the quarters that were there
        or a
        jr z, skip_rock
        ld hl, (rocket_ore)
        ld de, (rocket_random)
        call ore_release
skip_rock:
        pop hl
        ld de, AST_SIZE
        add hl, de
        pop bc
        djnz next_rock
skip:
        pop hl
        ld de, ROCKET_SIZE
        add hl, de
        pop bc
        djnz next_rocket
        ret
        ENDP

rocket_point:       DEFW 0              ; B, C = x, y kept while other things are checked
rocket_mark:        DEFW 0
rocket_list:        DEFW 0
rocket_random:      DEFW 0
rocket_asteroids:   DEFW 0              ; the pools a rocket can strike
rocket_ore:         DEFW 0
rocket_cursor:      DEFW 0              ; where rocket_gather writes next
rocket_hit:         DEFW 0
rocket_near:        DEFB 0              ; not 0 if anything was listed
rocket_ore_list:    DEFS MAX_ORE * 2 + 2        ; what is near the rocket: addresses, then 0
rocket_ast_list:    DEFS MAX_ASTEROIDS * 2 + 2
