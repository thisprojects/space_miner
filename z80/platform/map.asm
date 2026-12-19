; The zone map and the buildings' graphics, as js/platform/map.js. The map is drawn whole: when
; it opens and when the frame moves. Needs constants.asm, structs.asm, screen.asm, line.asm,
; text.asm and the record `buildings`.

        IN_SLOW_RAM

; E = a building, A = its level, C = column, B = row. Draws its outline, or once built it
; filled in and coloured. Keeps BC. Changes AF, DE and HL.
map_building:
        PROC
        LOCAL built, draw
        push bc
        ld d, a                         ; the level
        push de
        ld hl, ZONE_OUTLINES
        or a
        jr z, draw
        ld hl, ZONE_ICONS
draw:
        ld a, e                         ; 8 bytes to a graphic
        add a, a
        add a, a
        add a, a
        ld e, a
        ld d, 0
        add hl, de
        push bc
        call text_glyph
        pop bc
        pop de
        ld a, d
        or a
        jr nz, built
        pop bc
        ret
built:
        ld d, 0
        ld hl, BUILDING_INKS
        add hl, de
        ld a, c                         ; the cell's top left, in pixels
        add a, a
        add a, a
        add a, a
        ld e, a
        ld a, b
        add a, a
        add a, a
        add a, a
        ld d, a
        ld a, (hl)
        call screen_tint_cell
        pop bc
        ret
        ENDP

; E = a building, A = its level, C = column, B = row. Draws its 16x16 icon from the cell at C, B:
; its outline, or once built filled in and coloured. Keeps BC. Changes AF, DE and HL.
map_big_building:
        PROC
        LOCAL built, draw
        push bc
        ld d, a                         ; the level
        push de
        ld hl, BIG_OUTLINES
        or a
        jr z, draw
        ld hl, BIG_ICONS
draw:
        ld a, e                         ; 32 bytes to a graphic: 4 cells
        rrca
        rrca
        rrca
        ld e, a
        ld d, 0
        add hl, de
        push bc
        call text_glyph                 ; top left, and HL moves on to the next cell
        pop bc
        inc c
        push bc
        call text_glyph                 ; top right
        pop bc
        dec c
        inc b
        push bc
        call text_glyph                 ; bottom left
        pop bc
        inc c
        call text_glyph                 ; bottom right
        pop de
        ld a, d
        or a
        jr nz, built
        pop bc
        ret
built:
        pop bc
        push bc
        ld d, 0
        ld hl, BUILDING_INKS
        add hl, de
        ld a, (hl)
        ld (map_ink), a
        ld a, c                         ; the top left cell, in pixels
        add a, a
        add a, a
        add a, a
        ld e, a
        ld a, b
        add a, a
        add a, a
        add a, a
        ld d, a
        ld a, (map_ink)
        push de
        call screen_tint_cell           ; top left
        pop de
        ld a, e
        add a, 8
        ld e, a
        ld a, (map_ink)
        push de
        call screen_tint_cell           ; top right
        pop de
        ld a, d
        add a, 8
        ld d, a
        ld a, (map_ink)
        push de
        call screen_tint_cell           ; bottom right
        pop de
        ld a, e
        sub 8
        ld e, a
        ld a, (map_ink)
        call screen_tint_cell           ; bottom left
        pop bc
        ret
        ENDP

; A = a zone: HL = its name, ended by a zero. Changes AF, DE and HL.
map_zone_name:
        add a, a                        ; 8 bytes to a name
        add a, a
        add a, a
        ld e, a
        ld d, 0
        ld hl, ZONE_NAMES
        add hl, de
        ret

; E = a zone. Returns carry set if it is open. Changes AF and D.
map_is_open:
        PROC
        LOCAL shift
        ld a, (iy + BUILD_OPEN)
        ld d, e
        inc d
shift:
        rrca                            ; the carry ends as the bit of the zone
        dec d
        jr nz, shift
        ret
        ENDP

; C = column, B = row of a zone's name, `map_zone` = the zone: if it is not open, colours the 12 cells
; of its three icons dark blue. Changes AF, BC, DE and HL.
map_tint_closed:
        PROC
        LOCAL next
        ld a, (map_zone)
        ld e, a
        call map_is_open
        ret c
        inc b                           ; the icons start 2 rows below
        inc b
        ld hl, map_closed_columns
        ld d, 6
next:
        push bc
        push hl
        push de
        ld a, c
        add a, (hl)
        ld c, a
        call map_tint_closed_cell
        inc b
        call map_tint_closed_cell
        pop de
        pop hl
        pop bc
        inc hl
        dec d
        jr nz, next
        ret
        ENDP

; C = column, B = row: colours the cell dark blue. Keeps BC. Changes AF, DE.
map_tint_closed_cell:
        push bc
        ld a, c
        add a, a
        add a, a
        add a, a
        ld e, a
        ld a, b
        add a, a
        add a, a
        add a, a
        ld d, a
        ld a, CLOSED_INK
        call screen_tint_cell
        pop bc
        ret

map_closed_columns: DEFB 0, 1, 3, 4, 6, 7       ; the cells of the three icons, 2 wide with a gap between

; A = a zone, C = column, B = row: colours the cells of its name. Changes AF, BC, DE and HL.
map_tint_name:
        PROC
        LOCAL next, open
        ld e, a
        ld d, 0
        ld hl, ZONE_INKS
        add hl, de
        ld a, (hl)
        ld (map_ink), a
        call map_is_open
        jr c, open
        ld a, CLOSED_INK                ; a zone not open yet is all dark blue
        ld (map_ink), a
open:
        ld a, e
        call map_zone_name              ; HL = the name
        ld a, c
        add a, a
        add a, a
        add a, a
        ld e, a                         ; x in pixels
        ld a, b
        add a, a
        add a, a
        add a, a
        ld d, a                         ; y in pixels
next:
        ld a, (hl)
        or a
        ret z
        inc hl
        push hl
        push de
        ld a, (map_ink)
        call screen_tint_cell
        pop de
        ld a, e
        add a, 8
        ld e, a
        pop hl
        jr next
        ENDP

CLOSED_INK         EQU BLUE            ; as the browser's: a zone not open yet is dark blue

MAP_FRAME_WIDTH     EQU 72              ; from the frame's left side to its right
MAP_FRAME_HEIGHT    EQU 56

; Into the drawing screen, whose playfield is already clear. Changes AF, BC, DE, HL and IY.
map_enter:
        PROC
        LOCAL zone, no_arrow, building, unbuilt, part, line
        ld iy, buildings
        call screen_clear_panel         ; the map fills all 24 rows
        ld a, (iy + BUILD_PAGE)
        cp PAGE_ZONE
        jp z, zonescreen_draw           ; a zone's screen in place of the map
        ld hl, words_choose
        ld bc, 1 * 256 + 9
        call text_draw
        ld a, BUILD_LEVELS
        ld (map_level_at), a
        xor a
zone:
        ld (map_zone), a
        add a, a
        ld e, a
        ld d, 0
        ld hl, map_cells
        add hl, de
        ld c, (hl)                      ; the column of its number
        inc hl
        ld b, (hl)                      ; and its row
        ld a, (map_zone)
        push bc
        call map_zone_name
        pop bc
        push bc
        call text_draw                  ; its name
        pop bc
        push bc
        ld a, (map_zone)
        call map_tint_name              ; in its own colour
        pop bc
        push bc
        call map_tint_closed
        pop bc
        ld a, (iy + BUILD_TRAVEL)
        or a
        jr z, no_arrow
        ld a, (map_zone)
        cp (iy + BUILD_ZONE)
        jr nz, no_arrow
        push bc
        ld a, c
        add a, 7                        ; after the longest name
        ld c, a
        ld hl, ZONE_HERE
        call text_glyph
        pop bc
no_arrow:
        inc b                           ; its buildings start 2 rows below
        inc b
        push bc
        ld e, 0                         ; building
        ld d, 3                         ; D counts those not yet at the top
building:
        push de
        push iy
        pop hl
        ld a, (map_level_at)
        ld e, a
        ld d, 0
        add hl, de
        inc a
        ld (map_level_at), a
        pop de
        ld a, (hl)                      ; its level
        push de
        push af
        call map_big_building
        pop af
        pop de
        or a
        jr z, unbuilt
        cp BUILDING_LEVELS
        jr nz, part
        dec d
part:
        inc b                           ; the level is 3 rows down: the icon is 2 tall, then a blank
        inc b
        inc b
        add a, '0'
        call text_char
        dec b
        dec b
        dec b
unbuilt:
        inc c                           ; the next icon, with a cell between
        inc c
        inc c
        inc e
        ld a, e
        cp BUILDINGS
        jr nz, building
        pop bc
        ld a, d
        or a
        jr nz, line
        inc b                           ; complete: DONE where the levels are
        inc b
        inc b
        ld hl, words_done_zone
        call text_draw
line:
        ld a, (map_zone)
        inc a
        cp ZONES
        jp nz, zone
        ld hl, map_lines                ; x, y, dx, dy
        ld a, 7
        call map_draw_lines
        ld a, (iy + BUILD_CURSOR)       ; the frame round the zone the cursor is on
        add a, a
        ld e, a
        ld d, 0
        ld hl, map_cells
        add hl, de
        ld a, (hl)
        add a, a
        add a, a
        add a, a
        sub 4                           ; column * 8 - 4
        ld e, a
        inc hl
        ld a, (hl)
        add a, a
        add a, a
        add a, a
        sub 4
        ld d, a                         ; E, D = the frame's top left
        ld hl, map_frame
        ld (hl), e                      ; top
        inc hl
        ld (hl), d
        ld a, e
        add a, MAP_FRAME_WIDTH
        ld (map_frame + 4), a           ; right
        ld (map_frame + 8), a           ; bottom
        ld a, d
        ld (map_frame + 5), a
        add a, MAP_FRAME_HEIGHT
        ld (map_frame + 9), a
        ld (map_frame + 13), a          ; left
        ld a, e
        ld (map_frame + 12), a
        ld hl, map_frame
        ld a, 4
        call map_draw_lines
        ld hl, words_map_keys
        ld bc, 22 * 256 + 4
        jp text_draw
        ENDP

; A lines from the table at HL: x, y, dx, dy each. Changes AF, BC, DE and HL.
map_draw_lines:
        PROC
        LOCAL next
next:
        push af
        ld e, (hl)
        inc hl
        ld d, (hl)
        inc hl
        ld c, (hl)
        inc hl
        ld b, (hl)
        inc hl
        push hl
        call line_draw
        pop hl
        pop af
        dec a
        jr nz, next
        ret
        ENDP

map_zone:           DEFB 0
map_level_at:       DEFB 0              ; the next level byte in the record
map_ink:            DEFB 0              ; the colour of the building being drawn
map_cells:                              ; column and row of each zone's number
        DEFB 1, 3, 12, 3, 23, 3, 1, 13, 12, 13, 23, 13
map_lines:
        DEFB 79, 48, 10, 0,   167, 48, 10, 0            ; along the top row
        DEFB 79, 128, 10, 0,   167, 128, 10, 0          ; and the bottom
        DEFB 40, 79, 0, 18,   128, 79, 0, 18,   216, 79, 0, 18      ; down
map_frame:                              ; top, right, bottom, left: the places are filled in
        DEFB 0, 0, MAP_FRAME_WIDTH, 0
        DEFB 0, 0, 0, MAP_FRAME_HEIGHT
        DEFB 0, 0, -MAP_FRAME_WIDTH, 0
        DEFB 0, 0, 0, -MAP_FRAME_HEIGHT
ZONE_HERE:                              ; the arrow by the zone the player is in
        DEFB 0x00, 0x10, 0x30, 0x7E, 0x7E, 0x30, 0x10, 0x00
ZONE_NAMES:                             ; 8 bytes each
        DEFB "ALPHA", 0, 0, 0
        DEFB "BETA", 0, 0, 0, 0
        DEFB "GAMMA", 0, 0, 0
        DEFB "DELTA", 0, 0, 0
        DEFB "EPSILON", 0
        DEFB "ZETA", 0, 0, 0, 0
words_choose:       DEFB "CHOOSE A ZONE", 0
words_done_zone:    DEFB "  DONE  ", 0
words_map_keys:     DEFB "W A S D MOVE   SPACE GO", 0
        INCLUDE "platform/icons.asm"
ZONE_OUTLINES:
        DEFB 0x18, 0x24, 0x24, 0x42, 0x42, 0x81, 0x99, 0xE7     ; a ship
        DEFB 0x08, 0x14, 0x08, 0x7E, 0x81, 0x81, 0x81, 0x7E     ; a tank under a flame
        DEFB 0x03, 0x03, 0x13, 0x2B, 0x4B, 0x85, 0x81, 0xFF     ; a works with a chimney
ZONE_ICONS:
        DEFB 0x18, 0x3C, 0x3C, 0x7E, 0x7E, 0xFF, 0xFF, 0xE7
        DEFB 0x08, 0x1C, 0x08, 0x7E, 0xFF, 0xFF, 0xFF, 0x7E
        DEFB 0x03, 0x03, 0x13, 0x33, 0x73, 0xFF, 0xFF, 0xFF
ZONE_INKS:                              ; red, green, cyan, yellow, magenta and white, all bright
        DEFB 0x42, 0x44, 0x45, 0x46, 0x43, 0x47
BUILDING_INKS:                          ; cyan, yellow and magenta, all bright
        DEFB 0x45, 0x46, 0x43
        IN_FAST_RAM
