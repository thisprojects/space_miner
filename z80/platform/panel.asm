; The status panel, as js/platform/panel.js: 4 rows below the playfield, never erased. A
; field is redrawn only when its value differs from what that screen last showed.
; Needs constants.asm, structs.asm, tables.asm, screen.asm, text.asm and game/level.asm, and the
; program defines `tough`.

PANEL_ROW       EQU PLAYFIELD_HEIGHT / 8
BAR_CELLS       EQU 10
PANEL_FIELDS    EQU 9
CYAN            EQU 5
GREEN           EQU 4
LAMP_CELLS      EQU 15                  ; a bar's label, the gap and the bar

; How a field's value is read and drawn
PANEL_NUMBER    EQU 0                   ; 2 digits, from a byte
PANEL_BAR       EQU 1
PANEL_NEEDED    EQU 2                   ; an ore type still to be collected
PANEL_CREDITS   EQU 3                   ; 6 digits, from 3 bytes
PANEL_DOCKING   EQU 4                   ; "DOCK" and the seconds left, or nothing

        IN_SLOW_RAM
; Draws the colours and labels into both screens and forgets the values. Call once.
; Changes AF, BC, DE, HL and IX.
panel_reset:
        PROC
        LOCAL buffer
        ld a, 2
buffer:
        push af
        call panel_frame
        call screen_swap
        pop af
        dec a
        jr nz, buffer
        ret
        ENDP

; The same for the drawing screen alone, as after a screen that covered the panel. Changes AF,
; BC, DE, HL and IX.
panel_frame:
        PROC
        LOCAL colour, cell, label, icon
        ld ix, panel_colours            ; column, panel row, width, attribute
        ld a, 5
colour:
        push af
        ld c, (ix + 0)
        ld d, (ix + 2)
cell:
        ld b, (ix + 1)
        ld a, (ix + 3)
        push bc
        push de
        call screen_panel_colour
        pop de
        pop bc
        inc c
        dec d
        jr nz, cell
        ld bc, 4
        add ix, bc
        pop af
        dec a
        jr nz, colour

        ld hl, panel_labels             ; column, row, text, 0
        ld a, 4
label:
        push af
        ld c, (hl)
        inc hl
        ld b, (hl)
        inc hl
        call text_draw
        inc hl                          ; past the 0
        pop af
        dec a
        jr nz, label

        ld e, 0                         ; ore type
        ld c, 2                         ; column
icon:
        ld b, PANEL_ROW + 2
        call panel_icon
        ld a, c
        add a, 8
        ld c, a
        inc e
        ld a, e
        cp ORE_TYPES
        jr nz, icon

        call panel_shown                ; no value is all ones
        ld d, h
        ld e, l
        inc de
        ld bc, PANEL_FIELDS * 3 - 1
        ld (hl), 0xFF
        ldir
        call panel_red                  ; no bar is red
        ld (hl), 0
        ret
        ENDP
        IN_FAST_RAM

; HL = a stats record, DE = a cargo record, C = the bars to show red (FLASH_*). Redraws what
; has changed in the drawing screen and returns A = how many fields that was. Changes AF, BC,
; DE, HL and IX.
panel_update:
        PROC
        LOCAL field, byte, needed, fetched, compare, redraw, bar, docking, blank, after, number
        ld (panel_stats), hl
        ld (panel_cargo), de
        ld a, c
        ld (panel_flash), a
        call panel_shown
        ld (panel_entry), hl
        ld ix, panel_fields             ; column, row, kind, offset
        ld a, PANEL_FIELDS
        ld (panel_left), a
        xor a
        ld (panel_count), a
field:
        ld hl, 0
        ld (panel_value + 1), hl
        ld a, (ix + 2)
        cp PANEL_NEEDED
        jr z, needed
        ld c, (ix + 3)
        ld b, 0
        ld hl, (panel_stats)
        add hl, bc
        cp PANEL_CREDITS
        jr nz, byte
        ld de, panel_value
        ld bc, 3
        ldir
        jr fetched
byte:
        ld a, (hl)
        ld (panel_value), a
        ld a, (ix + 2)
        cp PANEL_DOCKING
        jr nz, fetched
        ld a, (tough + TOUGH_ARMED)     ; TOUGH shows in its place when not docking
        or a
        jr z, fetched
        ld a, 1
        ld (panel_value + 1), a
        jr fetched
needed:
        ld a, (ix + 3)                  ; the offset is the ore type
        ld hl, (panel_stats)
        ld de, (panel_cargo)
        call level_still_needed
        ld (panel_value), hl
fetched:
        ld hl, (panel_entry)
        ld de, panel_value
        ld b, 3
compare:
        ld a, (de)
        cp (hl)
        jr nz, redraw
        inc hl
        inc de
        djnz compare
        jr after                        ; no change
redraw:
        ld hl, panel_value
        ld de, (panel_entry)
        ld bc, 3
        ldir
        ld hl, panel_count
        inc (hl)
        ld c, (ix + 0)
        ld b, (ix + 1)
        ld a, (ix + 2)
        cp PANEL_BAR
        jr z, bar
        cp PANEL_DOCKING
        jr z, docking
        cp PANEL_CREDITS
        ld a, 6
        jr z, number
        ld a, 2
number:
        ld hl, panel_value
        call text_number
        jr after
bar:
        ld a, (panel_value)
        call panel_bar
        jr after
docking:
        ld a, (panel_value)
        or a
        ld hl, panel_dock
        jr nz, blank
        ld hl, panel_blank
        ld a, (panel_value + 1)
        or a
        jr z, blank
        ld hl, panel_tough
blank:
        call text_draw                  ; C moves past it
        ld a, (panel_value)
        or a
        jr z, after
        ld hl, panel_value
        ld a, 1
        call text_number
after:
        ld hl, (panel_entry)
        ld bc, 3
        add hl, bc
        ld (panel_entry), hl
        ld bc, 4
        add ix, bc
        ld hl, panel_left
        dec (hl)
        jp nz, field
        call panel_lamps
        ld a, (panel_count)
        ret
        ENDP

; A bar and its label go red while warning. They are not fields: one check covers both, so an
; update with nothing to flash costs next to nothing. Recolours them if (panel_flash) is not
; what the drawing screen shows, and counts that as one field. Changes AF, BC, DE and HL.
panel_lamps:
        PROC
        LOCAL fuel, hull, paint
        call panel_red
        ld a, (panel_flash)
        cp (hl)
        ret z
        ld (hl), a
        ld hl, panel_count
        inc (hl)
        and FLASH_FUEL
        ld a, CYAN
        jr z, fuel
        ld a, 2                         ; red ink
fuel:
        ld c, 1
        call panel_lamp
        ld a, (panel_flash)
        and FLASH_HULL
        ld a, GREEN
        jr z, hull
        ld a, 2
hull:
        ld c, 17
        ; falls through

; Colour LAMP_CELLS cells of the bars' row with ink A, from column C. Changes AF, BC, DE, HL.
panel_lamp:
        ld d, LAMP_CELLS
paint:
        push af
        push bc
        push de
        ld b, 1                         ; the row, counted from the panel's top
        call screen_panel_colour
        pop de
        pop bc
        pop af
        inc c
        dec d
        jr nz, paint
        ret
        ENDP

; HL = which bars the drawing screen shows red. Changes AF.
panel_red:
        ld hl, panel_red_40
        ld a, (screen_base)
        rla
        ret nc
        inc hl                          ; panel_red_C0
        ret

; A bar of BAR_CELLS cells at column C, row B, filled from the left to A pixels, 5 high.
panel_bar:
        PROC
        LOCAL cell, shift, part, empty, write, line
        ld e, a                         ; pixels still to fill
        ld d, BAR_CELLS
cell:
        ld a, e
        cp 8
        jr c, part
        sub 8
        ld e, a
        ld a, 0xFF
        jr write
part:
        or a
        jr z, empty
        ld e, a
        xor a
shift:
        scf                             ; one more pixel from the left
        rra
        dec e
        jr nz, shift
        jr write
empty:
        xor a
write:
        push de
        ld d, a
        call panel_address
        ld e, 5
line:
        inc h                           ; pixel rows 1 to 5
        ld (hl), d
        dec e
        jr nz, line
        pop de
        inc c
        dec d
        jr nz, cell
        ret
        ENDP

        IN_SLOW_RAM
; The dots of ore type E in the cell at column C, row B. Keeps BC and DE.
panel_icon:
        PROC
        LOCAL next, shift
        push bc
        push de
        call panel_address
        ex de, hl                       ; DE = the cell
        pop hl
        push hl
        ld a, l                         ; 16 bytes of dots for each type
        add a, a
        add a, a
        add a, a
        add a, a
        ld c, a
        ld b, 0
        ld hl, ORE_SHAPE
        add hl, bc
        ld b, ORE_DOTS
next:
        ld a, (hl)                      ; dx: the bit is 3 + dx from the left
        inc hl
        add a, 3
        ld c, 0x80
shift:
        srl c
        dec a
        jr nz, shift
        ld a, (hl)                      ; dy: the pixel row is 3 + dy
        inc hl
        add a, 3
        add a, d
        push de
        ld d, a
        ld a, (de)
        or c
        ld (de), a
        pop de
        djnz next
        pop de
        pop bc
        ret
        ENDP
        IN_FAST_RAM

; HL = the top byte of the cell at column C, row B in the drawing screen. Changes AF.
panel_address:
        ld a, b
        and 0x18
        ld h, a
        ld a, (screen_base)
        or h
        ld h, a
        ld a, b
        and 7
        rrca
        rrca
        rrca
        or c
        ld l, a
        ret

; HL = what the drawing screen shows: 3 bytes for each field. Changes AF.
panel_shown:
        ld hl, panel_shown_40
        ld a, (screen_base)
        rla
        ret nc
        ld hl, panel_shown_C0
        ret

panel_fields:                           ; column, row, kind, offset
        DEFB 9, PANEL_ROW, PANEL_CREDITS, STATS_CREDITS
        DEFB 16, PANEL_ROW, PANEL_DOCKING, STATS_COUNTDOWN
        DEFB 29, PANEL_ROW, PANEL_NUMBER, STATS_LEVEL
        DEFB 6, PANEL_ROW + 1, PANEL_BAR, STATS_FUEL
        DEFB 22, PANEL_ROW + 1, PANEL_BAR, STATS_HULL
        DEFB 4, PANEL_ROW + 2, PANEL_NEEDED, 0
        DEFB 12, PANEL_ROW + 2, PANEL_NEEDED, 1
        DEFB 20, PANEL_ROW + 2, PANEL_NEEDED, 2
        DEFB 28, PANEL_ROW + 2, PANEL_NEEDED, 3
        IN_SLOW_RAM
panel_colours:                          ; column, panel row, width, attribute
        DEFB 0, 0, 16, YELLOW
        DEFB 16, 0, 16, WHITE
        DEFB 0, 1, 16, CYAN
        DEFB 16, 1, 16, GREEN
        DEFB 0, 2, 32, WHITE + BRIGHT
panel_labels:
        DEFB 1, PANEL_ROW, "CREDITS", 0
        DEFB 23, PANEL_ROW, "LEVEL", 0
        DEFB 1, PANEL_ROW + 1, "FUEL", 0
        DEFB 17, PANEL_ROW + 1, "HULL", 0
        IN_FAST_RAM
panel_dock:     DEFB "DOCK ", 0
panel_tough:    DEFB "TOUGH ", 0
panel_blank:    DEFB "      ", 0

panel_stats:    DEFW 0
panel_cargo:    DEFW 0
panel_entry:    DEFW 0                  ; this field's place in the shown values
panel_value:    DEFS 3
panel_left:     DEFB 0
panel_count:    DEFB 0
panel_flash:    DEFB 0
panel_red_40:   DEFB 0
panel_red_C0:   DEFB 0
; What each screen's panel shows: panel_reset fills them.
panel_shown_40: DEFS PANEL_FIELDS * 3
panel_shown_C0: DEFS PANEL_FIELDS * 3
