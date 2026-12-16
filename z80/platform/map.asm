; The buildings' graphics, as js/platform/map.js. The zone map itself is not yet ported.
; Needs constants.asm, screen.asm and text.asm.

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

ZONE_OUTLINES:
        DEFB 0x18, 0x24, 0x24, 0x42, 0x42, 0x81, 0x99, 0xE7     ; a ship
        DEFB 0x08, 0x14, 0x08, 0x7E, 0x81, 0x81, 0x81, 0x7E     ; a tank under a flame
        DEFB 0x03, 0x03, 0x13, 0x2B, 0x4B, 0x85, 0x81, 0xFF     ; a works with a chimney
ZONE_ICONS:
        DEFB 0x18, 0x3C, 0x3C, 0x7E, 0x7E, 0xFF, 0xFF, 0xE7
        DEFB 0x08, 0x1C, 0x08, 0x7E, 0xFF, 0xFF, 0xFF, 0x7E
        DEFB 0x03, 0x03, 0x13, 0x33, 0x73, 0xFF, 0xFF, 0xFF
BUILDING_INKS:                          ; cyan, yellow and magenta, all bright
        DEFB 0x45, 0x46, 0x43
        IN_FAST_RAM
