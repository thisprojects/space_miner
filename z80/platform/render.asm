; Draws game objects from their records, as js/platform/render.js. Each draws its lines into
; the drawing screen and notes one box for erasing.
; Needs constants.asm, structs.asm, tables.asm, screen.asm and line.asm.

; IX = a ship record. Changes AF, BC, DE and HL.
render_ship:
        ld a, (ix + SHIP_ANGLE)         ; 10 bytes of outline for each angle
        add a, a
        ld l, a
        ld h, 0                         ; HL = angle * 2
        ld d, h
        ld e, l
        add hl, hl
        add hl, hl
        add hl, de                      ; angle * 10
        ld de, SHIP_SHAPE
        add hl, de
        ld e, (ix + SHIP_X + 1)         ; whole pixels
        ld d, (ix + SHIP_Y + 1)
        ld (render_centre), de
        ld b, SHIP_SHAPE_VERTICES
        call line_shape
        ld de, (render_centre)
        ld a, SHIP_RADIUS
        jp screen_add_box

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
        jp screen_add_box
        ENDP

; A line from the centre to the vertex at HL.
render_cut:
        ld c, (hl)
        inc hl
        ld b, (hl)
        ld de, (render_centre)
        jp line_draw

render_centre:      DEFW 0              ; x, y
render_vertex:      DEFW 0              ; this quarter's first vertex in ASTEROID_SHAPE
render_angle:       DEFB 0              ; this quarter's angle
render_outlines:    DEFB 0              ; this quarter's outline in bits 0-1
render_ring:        DEFB 0              ; this quarter in bit 0 of the doubled mask
render_left:        DEFB 0              ; quarters still to do
