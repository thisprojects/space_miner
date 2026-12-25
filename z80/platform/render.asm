; Draws game objects from their records, as js/platform/render.js. Each draws its lines into
; the drawing screen and notes one box for erasing.
; Needs constants.asm, structs.asm, tables.asm, screen.asm and line.asm.

; IX = a ship record. Changes AF, BC, DE and HL.
render_ship:
        ld a, (ix + SHIP_ANGLE)         ; 18 bytes of outline for each angle
        add a, a
        ld l, a
        ld h, 0                         ; HL = angle * 2
        ld d, h
        ld e, l
        add hl, hl
        add hl, hl
        add hl, hl
        add hl, de                      ; angle * 18
        ld de, SHIP_SHAPE
        add hl, de
        ld e, (ix + SHIP_X + 1)         ; whole pixels
        ld d, (ix + SHIP_Y + 1)
        ld (render_centre), de
        ld b, SHIP_SHAPE_VERTICES
        call line_shape
        ld de, (render_centre)
        ld a, SHIP_RADIUS
        call screen_add_box
        jp render_flash

FLASH_BIT           EQU 4       ; after a collision the ship flashes red, 4 updates on, 4 off
FLASH_REACH         EQU 10      ; the ship's outline is never further than this from its centre

; IX = the ship. Until it can be hit again after a collision: colours red every colour cell it
; may be in, for 4 updates in each 8. Changes AF, BC, DE and HL.
render_flash:
        ld a, (ix + SHIP_SAFE)
        or a
        ret z
        ld b, a
        ld a, SAFE_UPDATES
        sub b
        and FLASH_BIT
        ret nz
        ld a, RED
        ld b, FLASH_REACH
; IX = an object whose x and y are whole bytes at offsets 1 and 3 (the ship, an asteroid), A = an
; ink, B = how far from its centre it is drawn. Colours every colour cell it may be in. Changes AF,
; BC, DE and HL.
render_tint_cells:
        PROC
        LOCAL column, row, on_screen, row_ok
        ld (render_ink), a
        ld a, b
        ld (render_reach), a
        ld a, (ix + SHIP_X + 1)
        call render_flash_span
        ld a, b
        ld (render_flash_left), a
        ld a, c
        ld (render_flash_columns), a
        ld a, (ix + SHIP_Y + 1)
        call render_flash_span          ; below the top comes round to the bottom
        ld a, b
        jr nc, row_ok
        add a, PLAYFIELD_HEIGHT
row_ok:
        ld b, a                         ; B = the top of this row of cells, C = how many rows
row:
        push bc
        ld a, (render_flash_left)
        ld e, a
        ld a, (render_flash_columns)
        ld c, a
column:
        push bc
        ld a, b
        cp PLAYFIELD_HEIGHT
        jr c, on_screen
        sub PLAYFIELD_HEIGHT
on_screen:
        ld d, a
        ld a, (render_ink)
        push de
        call screen_tint_cell
        pop de
        ld a, e
        add a, 8
        ld e, a
        pop bc
        dec c
        jr nz, column
        pop bc
        ld a, b
        add a, 8
        ld b, a
        dec c
        jr nz, row
        ret
        ENDP

; A = a coordinate of the ship's centre. Returns B = the start of the first 8-pixel cell that may
; hold the outline, C = how many cells in a row it may reach, and the carry set if the start went
; below 0. Changes AF, BC and D.
render_flash_span:
        ld hl, render_reach
        sub (hl)
        push af
        ld d, a
        and 7
        add a, (hl)
        add a, (hl)
        rrca
        rrca
        rrca
        and 31
        inc a
        ld c, a
        ld a, d
        and 0xF8
        ld b, a
        pop af
        ret

render_size:           DEFB 0              ; the blast size, for the target's ring
render_ink:             DEFB 0
render_reach:           DEFB 0
render_flash_left:      DEFB 0
render_flash_columns:   DEFB 0

; IX = an asteroid record. The jagged edge of each quarter present, and a straight cut edge
; from the centre wherever the neighbouring quarter is missing. Changes AF, BC, DE and HL.
render_asteroid:
        PROC
        LOCAL next, previous_there, next_quarter
        ld e, (ix + AST_X + 1)
        ld d, (ix + AST_Y + 1)
        ld (render_centre), de
        ld a, (ix + AST_ANGLE)
        ld (render_angle), a
        ld a, (ix + AST_OUTLINES)
        ld (render_outlines), a
        ; The 4 bit mask twice over, so that rotating it brings each neighbour round: with
        ; the current quarter in bit 0, the next is in bit 1 and the previous in bit 7.
        ld a, (ix + AST_MASK)
        ld b, a
        rlca
        rlca
        rlca
        rlca
        or b
        ld (render_ring), a
        ld a, 4
        ld (render_left), a
next:
        ld a, (render_ring)
        bit 0, a
        jr z, next_quarter

        ld a, (render_outlines)         ; entry = outline * 32 + angle, in the low 2 bits
        rrca
        rrca
        rrca
        and 0x60
        ld l, a
        ld a, (render_angle)
        or l
        ld l, a
        ld h, 0
        ld d, h
        ld e, l
        add hl, hl
        add hl, de
        add hl, hl                      ; entry * 6 bytes: 3 vertices of 2
        ld de, ASTEROID_SHAPE
        add hl, de
        ld (render_vertex), hl
        ld de, (render_centre)
        ld b, ASTEROID_VERTICES
        call line_shape

        ld a, (render_ring)
        bit 7, a
        jr nz, previous_there
        ld hl, (render_vertex)          ; to the first vertex
        call render_cut
previous_there:
        ld a, (render_ring)
        bit 1, a
        jr nz, next_quarter
        ld hl, (render_vertex)          ; to the last vertex
        ld de, ASTEROID_VERTICES * 2 - 2  ; a leading bracket would mean "read memory"
        add hl, de
        call render_cut

next_quarter:
        ld hl, render_ring
        rrc (hl)
        ld hl, render_outlines
        rrc (hl)
        rrc (hl)
        ld a, (render_angle)
        add a, ANGLE_STEPS / 4
        and ANGLE_STEPS - 1
        ld (render_angle), a
        ld hl, render_left
        dec (hl)
        jp nz, next

        ld de, (render_centre)
        ld a, ASTEROID_RADIUS
        call screen_add_box
        bit 1, (ix + AST_FLAGS)         ; FLAG_TOUGH: its lines are bright blue
        ret z
        ld a, BLUE | BRIGHT
        ld b, ASTEROID_RADIUS
        jp render_tint_cells
        ENDP

; A line from the centre to the vertex at HL.
render_cut:
        ld c, (hl)
        inc hl
        ld b, (hl)
        ld de, (render_centre)
        jp line_draw

; IX = the laser record, A = the blast size. While the laser is on: the blast radius as a yellow
; ring of dots, then the mark as a red cross. Changes AF, BC, DE and HL.
render_target:
        ld (render_size), a
        bit 0, (ix + LASER_FLAGS)       ; FLAG_LASER_ON
        ret z
        ld e, (ix + LASER_X)
        ld d, (ix + LASER_Y)
        ld (render_centre), de
        ld a, (render_size)
        add a, 2                        ; every second dot of the ring the blast of this size ends in
        rlca
        rlca
        rlca
        rlca
        rlca                            ; 32 bytes of ring for each
        ld e, a
        ld d, 0
        ld hl, BLAST_RINGS
        add hl, de
        ld b, TARGET_RING_DOTS
        PROC
        LOCAL dot
dot:
        push bc
        ld b, 1
        call render_yellow_dots
        pop bc
        inc hl
        inc hl                          ; and past the dot between
        djnz dot
        ENDP
        jr render_cross

; IX = the laser record. As render_target, but only the cross: used while an explosion ring is
; showing, which takes the place of the yellow one and saves its drawing time.
render_target_cross:
        bit 0, (ix + LASER_FLAGS)
        ret z
        ld e, (ix + LASER_X)
        ld d, (ix + LASER_Y)
        ld (render_centre), de
render_cross:                           ; last, so that a shared cell is red
        PROC
        LOCAL dots, colour, one
        ld de, (render_centre)
        ld a, e
        sub CROSS_REACH
        cp 248                          ; the 2 bytes would pass the right edge
        jr nc, dots
        ld e, a                         ; E = the left edge
        ld a, d
        sub CROSS_REACH
        cp PLAYFIELD_HEIGHT - 2 * CROSS_REACH
        jr nc, dots                     ; it crosses the top or bottom
        ld d, a
        ld a, e                         ; 14 bytes of bitmap for each shift
        and 7
        add a, a
        ld c, a
        add a, a
        add a, a
        add a, a
        sub c
        ld c, a
        ld b, 0
        ld hl, CROSS_SPRITE
        add hl, bc
        ld b, 2 * CROSS_REACH + 1
        call render_sprite
        ld de, (render_centre)
        ld a, CROSS_REACH
        call screen_add_box             ; erased with one small box
        jr colour
dots:
        ld hl, target_cross
        ld b, CROSS_POINTS
        call render_dots
colour:                                 ; the ends of the arms are in every cell it touches
        ld hl, target_ends
        ld b, 4
one:
        push bc
        call render_point
        push hl
        ld a, RED
        call screen_tint_cell
        pop hl
        pop bc
        djnz one
        ret
        ENDP

; IX = an explosion record: the ring for its age.
render_explosion:
        ld e, (ix + EXPLOSION_X)
        ld d, (ix + EXPLOSION_Y)
        ld (render_centre), de
        ld a, (ix + EXPLOSION_AGE)      ; 32 bytes of ring for each age
        add a, a
        add a, a
        add a, a
        add a, a
        add a, a
        ld e, a
        ld d, 0
        ld hl, BLAST_RINGS
        add hl, de
        ld b, BLAST_RING_DOTS
        jp render_dots

; IX = a rocket record: a 2x2 block of dots.
render_rocket:
        ld e, (ix + ROCKET_X)
        ld d, (ix + ROCKET_Y)
        ld (render_centre), de
        ld hl, rocket_block
        ld b, 4
        jp render_dots

; IX = an enemy rocket record: two dots, the head and one behind it (the high byte of its velocity
; back), and the head's cell red. Just gone off, a plus of five dots. Changes AF, BC, DE and HL.
render_enemy_rocket:
        PROC
        LOCAL flash, dots
        ld e, (ix + ENEMY_ROCKET_X + 1)
        ld d, (ix + ENEMY_ROCKET_Y + 1)
        ld (render_centre), de
        bit 2, (ix + ENEMY_ROCKET_FLAGS) ; FLAG_EXPLODED
        jr nz, flash
        ld a, (ix + ENEMY_ROCKET_DX + 1)
        neg
        ld (enemy_dots + 2), a
        ld a, (ix + ENEMY_ROCKET_DY + 1)
        neg
        ld (enemy_dots + 3), a
        ld hl, enemy_dots
        ld b, 2
        jr dots
flash:
        ld hl, enemy_flash
        ld b, 5
dots:
        call render_dots
        ld hl, enemy_dots               ; the head, for its cell
        call render_point
        ld a, RED
        jp screen_tint_cell
        ENDP

; IX = a turret record, on the turret grid (turret.asm): its diamond from a bitmap, one box, the barrel's dot, and every cell it is in red.
; Changes AF, BC, DE, HL and IX is kept.
render_turret:
        PROC
        LOCAL plain
        ld e, (ix + TURRET_X)
        ld d, (ix + TURRET_Y)
        ld (render_centre), de
        ld a, e
        sub TURRET_RADIUS
        ld e, a                         ; a byte boundary
        ld a, d
        sub TURRET_RADIUS
        ld d, a
        ld hl, TURRET_SPRITE
        bit 1, (ix + TURRET_FLAGS)      ; TURRET_ARMOURED
        jr z, plain
        ld hl, TURRET_ARMOUR_SPRITE
plain:
        ld b, 2 * TURRET_RADIUS + 1
        call render_sprite
        ld de, (render_centre)
        ld a, TURRET_RADIUS
        call screen_add_box
        ld a, (ix + TURRET_BARREL)
        add a, a
        ld e, a
        ld d, 0
        ld hl, TURRET_BARREL_AT
        add hl, de
        ld b, 1
        call render_dots
        ld a, (ix + TURRET_X)           ; render_tint_cells takes x and y where a ship has them
        ld (turret_place_at + SHIP_X + 1), a
        ld a, (ix + TURRET_Y)
        ld (turret_place_at + SHIP_Y + 1), a
        push ix
        ld ix, turret_place_at
        ld a, RED
        ld b, TURRET_RADIUS
        call render_tint_cells          ; every cell within the radius, once
        pop ix
        ret
        ENDP

turret_place_at:    DEFS SHIP_Y + 2     ; a ship's record as far as its y

; IX = an ore record: its type's bitmap, ready shifted (ORE_SPRITE), erased with one small
; box. The same pixels as the dots of ORE_SHAPE, which are drawn one by one only where it
; crosses an edge. Changes AF, BC, DE and HL.
render_ore:
        PROC
        LOCAL dots, next, box
        ld e, (ix + ORE_X + 1)
        ld d, (ix + ORE_Y + 1)
        ld (render_centre), de
        ld a, e
        sub ORE_RADIUS
        cp 248                          ; the 2 bytes would pass the right edge
        jr nc, dots
        ld e, a                         ; E = the left edge
        ld a, d
        sub ORE_RADIUS
        cp PLAYFIELD_HEIGHT - 2 * ORE_RADIUS
        jr nc, dots                     ; it crosses the top or bottom
        ld d, a
        ld a, (ix + ORE_TYPE)           ; 10 bytes for each of 8 shifts of each type
        add a, a
        add a, a
        add a, a
        ld c, a
        ld a, e
        and 7
        add a, c
        ld l, a
        ld h, 0
        add hl, hl
        ld c, l
        ld b, h
        add hl, hl
        add hl, hl
        add hl, bc                      ; 10 times
        ld bc, ORE_SPRITE
        add hl, bc
        ld b, 2 * ORE_RADIUS + 1
        call render_sprite
        jr box
dots:
        ld a, (ix + ORE_TYPE)           ; 16 bytes of dots for each type
        add a, a
        add a, a
        add a, a
        add a, a
        ld e, a
        ld d, 0
        ld hl, ORE_SHAPE
        add hl, de
        ld b, ORE_DOTS
next:
        push bc
        call render_point
        push hl
        call screen_plot
        pop hl
        pop bc
        djnz next
box:
        ld de, (render_centre)
        ld a, ORE_RADIUS
        jp screen_add_box
        ENDP

; OR B rows of 2 bytes at HL into the drawing screen, the first row's left byte holding x = E,
; y = D. The rows must all be in the playfield, and x below 248. Changes AF, BC, DE and HL.
render_sprite:
        PROC
        LOCAL row, next
        push bc
        push hl
        call screen_locate              ; HL = the byte
        ex de, hl                       ; DE = the byte
        pop hl
        pop bc
row:
        ld a, (de)
        or (hl)
        ld (de), a
        inc hl
        inc e                           ; cannot leave the row: x is below 248
        ld a, (de)
        or (hl)
        ld (de), a
        inc hl
        dec e
        inc d                           ; one pixel row down
        ld a, d
        and 7
        jr nz, next
        ld a, e                         ; on to the next character row
        add a, 32
        ld e, a
        jr c, next                      ; which is in the next third
        ld a, d
        sub 8
        ld d, a
next:
        djnz row
        ret
        ENDP

; Plot B dots from the table of x, y offsets at HL, around the centre.
render_dots:
        PROC
        LOCAL next
next:
        push bc
        call render_point
        push hl
        call screen_plot_dot
        pop hl
        pop bc
        djnz next
        ret
        ENDP

; The same in yellow, with the cell of each coloured too.
render_yellow_dots:
        PROC
        LOCAL next
next:
        push bc
        call render_point
        push hl
        call screen_plot_yellow
        pop hl
        pop bc
        djnz next
        ret
        ENDP

; E, D = the centre plus the offset at HL, which moves on. x wraps as a byte and y at the
; playfield edges. Changes AF.
render_point:
        PROC
        LOCAL up, wrapped, done
        ld de, (render_centre)
        ld a, (hl)
        add a, e
        ld e, a
        inc hl
        ld a, (hl)
        inc hl
        or a
        jp m, up
        add a, d
        jr c, wrapped
        cp PLAYFIELD_HEIGHT
        jr c, done
wrapped:
        sub PLAYFIELD_HEIGHT
        jr done
up:
        add a, d
        jr c, done
        add a, PLAYFIELD_HEIGHT
done:
        ld d, a
        ret
        ENDP

CROSS_REACH     EQU 3                   ; pixels of each arm
CROSS_POINTS    EQU 4 * CROSS_REACH
target_cross:                           ; 3 pixels on each arm
        DEFB -1, 0, 1, 0, 0, -1, 0, 1, -2, 0, 2, 0, 0, -2, 0, 2
target_ends:                            ; the last of each arm
        DEFB -3, 0, 3, 0, 0, -3, 0, 3
rocket_block:
        DEFB 0, 0, 1, 0, 0, 1, 1, 1
enemy_dots:                             ; the head, then the dot behind it, made as it is drawn
        DEFB 0, 0, 0, 0
enemy_flash:
        DEFB 0, 0, -1, 0, 1, 0, 0, -1, 0, 1

render_centre:      DEFW 0              ; x, y
render_vertex:      DEFW 0              ; this quarter's first vertex in ASTEROID_SHAPE
render_angle:       DEFB 0              ; this quarter's angle
render_outlines:    DEFB 0              ; this quarter's outline in bits 0-1
render_ring:        DEFB 0              ; this quarter in bit 0 of the doubled mask
render_left:        DEFB 0              ; quarters still to do

; IX = the debris record. Each piece as a short streak: where it is now and where it was.
render_debris:
        PROC
        LOCAL one
        bit 0, (ix + DEBRIS_FLAGS)
        ret z
        ld e, (ix + DEBRIS_X)
        ld d, (ix + DEBRIS_Y)
        ld (render_centre), de
        ld a, (ix + DEBRIS_AGE)
        or a
        jr z, one
        dec a
        call render_debris_frame        ; the frame before
        ld a, (ix + DEBRIS_AGE)
one:
        ; falls into the frame for this age

; A = a frame of the debris table: its DEBRIS_DOTS dots, around render_centre.
render_debris_frame:
        ld l, a
        ld h, 0
        add hl, hl
        add hl, hl
        add hl, hl
        add hl, hl                      ; 16 bytes of dots for each frame
        ld de, DEBRIS
        add hl, de
        ld b, DEBRIS_DOTS
        jp render_dots
        ENDP

        IN_SLOW_RAM
; The screens that are only words. They do not move, so each buffer needs drawing once.
; Changes AF, BC and HL.
render_title:
        ld hl, title_name
        ld bc, 6 * 256 + 10             ; row 6, column 10
        call text_draw
        ld hl, title_new
        ld bc, 10 * 256 + 10
        call text_draw
        ld hl, title_password
        ld bc, 12 * 256 + 10
        jp text_draw

; A = 1 if a password is held: then two choices, CONTINUE and TITLE, otherwise the one line. Changes AF, BC, DE and HL.
render_game_over:
        PROC
        LOCAL held
        push af
        ld hl, over_name
        ld bc, 8 * 256 + 11
        call text_draw
        pop af
        or a
        jr nz, held
        ld hl, title_press
        ld bc, 12 * 256 + 10
        jp text_draw
held:
        ld hl, over_continue
        ld bc, 12 * 256 + 10
        call text_draw
        ld hl, over_title
        ld bc, 14 * 256 + 10
        jp text_draw
        ENDP

; The arrow on the game over screen's two choices, when a password is held, drawn every update. Changes AF, BC, DE and HL.
render_over_cursor:
        PROC
        LOCAL first, second
        ld a, (held + HELD_FLAG)
        or a
        ret z
        ld a, (state + STATE_CURSOR)
        ld e, a
        or a
        ld a, ' '
        jr nz, first
        ld a, '>'
first:
        ld bc, 12 * 256 + 8
        call text_char
        ld a, e
        cp OVER_TITLE
        ld a, ' '
        jr nz, second
        ld a, '>'
second:
        ld bc, 14 * 256 + 8
        jp text_char
        ENDP

; HL = the visit record (whether the bonus was paid, then what was paid as 6 digits), A = bit 0 set
; if the level is complete, bit 1 if BUILD is locked, bits 4-7 the turrets left to say (or 0), D and E = the credits a press of fuel and of repair costs. The words
; on the mothership screen that stay put; the arrow is drawn by render_menu_cursor. Changes AF,
; BC, DE and HL.
render_mothership:
        PROC
        LOCAL more, said, no_bonus, turrets, unlocked
        ld (render_visit), hl
        ld (render_complete), a
        ld a, d
        ld (render_prices), a
        ld a, e
        ld (render_prices + 1), a
        ld hl, words_mothership
        ld bc, 1 * 256 + 11
        call text_draw
        ld hl, words_paid
        ld bc, 3 * 256 + 10
        call text_draw
        ld hl, (render_visit)
        inc hl
        ld a, 6
        ld bc, 3 * 256 + 15
        call text_number
        ld a, (render_complete)
        cp 16
        jr nc, turrets
        ld hl, words_more
        rrca
        jr nc, more
        ld hl, words_done
more:
        ld bc, 4 * 256 + 9
        call text_draw
        jr said
turrets:
        ld hl, words_turrets
        ld bc, 4 * 256 + 9
        call text_draw
        ld a, (render_complete)
        rrca
        rrca
        rrca
        rrca
        and 0x0F
        ld l, a
        ld h, 0
        ld a, 1
        ld bc, 4 * 256 + 22
        call text_number
said:
        ld hl, (render_visit)
        ld a, (hl)
        or a
        jr z, no_bonus
        ld hl, words_bonus
        ld bc, 5 * 256 + 11
        call text_draw
no_bonus:
        ld hl, words_fuel
        ld bc, 6 * 256 + 10
        call text_draw
        ld hl, words_repair
        ld bc, 8 * 256 + 10
        call text_draw
        ld hl, words_launch
        ld bc, 10 * 256 + 10
        call text_draw
        ld hl, words_build_line
        ld bc, 12 * 256 + 10
        call text_draw
        ld hl, words_travel
        ld bc, 14 * 256 + 10
        call text_draw
        ld hl, words_ships
        ld bc, 16 * 256 + 10
        call text_draw
        ld hl, words_code
        ld bc, 18 * 256 + 10
        call text_draw
        ld a, (render_complete)
        bit 1, a
        jr z, unlocked
        ld hl, words_locked
        ld bc, 12 * 256 + 17
        call text_draw
        ld hl, words_locked_why
        ld bc, 13 * 256 + 10
        call text_draw
unlocked:
        ld hl, render_prices
        ld b, 6
        call render_price
        ld hl, render_prices + 1
        ld b, 8
        call render_price
        ld hl, words_keys
        ld bc, 19 * 256 + 4
        jp text_draw
        ENDP

; HL = the credits one press costs, one digit, B = the row. Changes AF, C, E and HL.
render_price:
        ld c, 23
        ld a, 1
        call text_number
        ld hl, words_credit
        jp text_draw

; A = the line chosen (0-6): an arrow beside it and a blank beside the others.
render_menu_cursor:
        PROC
        LOCAL next, blank
        ld e, a
        ld d, 0                         ; D = the line being drawn
        ld b, 6                         ; its row
next:
        ld a, e
        cp d
        ld a, ' '
        jr nz, blank
        ld a, '>'
blank:
        ld c, 8
        call text_char
        inc d
        inc b
        inc b
        ld a, d
        cp 7
        jr nz, next
        ret
        ENDP

render_prices:          DEFS 2
words_build_line:       DEFB "BUILD", 0
words_turrets:          DEFB "TURRETS LEFT", 0
words_locked:           DEFB "LOCKED", 0
words_locked_why:       DEFB "WIN A TURRET LEVEL", 0
words_travel:           DEFB "TRAVEL", 0
words_ships:            DEFB "SHIPS", 0
words_credit:           DEFB "CR", 0
render_visit:           DEFW 0
render_complete:        DEFB 0
words_mothership:        DEFB "MOTHERSHIP", 0
words_paid:        DEFB "PAID", 0
words_done:        DEFB "LEVEL COMPLETE", 0
words_more:        DEFB "MORE ORE NEEDED", 0
words_bonus:  DEFB "BONUS PAID", 0
words_fuel:        DEFB "BUY FUEL", 0
words_repair:      DEFB "REPAIR HULL", 0
words_launch:      DEFB "LAUNCH", 0
words_keys:        DEFB "W S CHOOSE  SPACE SELECT", 0
title_name:     DEFB "SPACE MINER", 0
title_press:    DEFB "PRESS SPACE", 0
title_new:      DEFB "NEW GAME", 0
title_password: DEFB "PASSWORD", 0
words_code:     DEFB "CODE", 0
over_name:      DEFB "GAME OVER", 0
over_continue:  DEFB "CONTINUE", 0
over_title:     DEFB "TITLE", 0
        IN_FAST_RAM
