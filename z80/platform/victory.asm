; The victory page, as js/platform/victory.js: YOU WIN in the last zone's colour, a picture, the ships owned and the levels
; reached, and a word that play goes on. It fills the screen, panel included, as the building screen's page 4
; (PAGE_WIN). The picture (VICTORY_PICTURE) is in the high block. Needs constants.asm, structs.asm, screen.asm, line.asm,
; text.asm, build.asm (build_centred, build_zone_ink), zonescreen.asm (zonescreen_picture) and map.asm.

        IN_SLOW_RAM

; Into the drawing screen. Changes AF, BC, DE and HL.
victory_draw:
        PROC
        LOCAL find, found, ships, owned, no_ship, levels, no_carry
        call screen_clear_panel
        ld hl, ZONE_NEXT                ; the last zone is the one that opens nothing
        ld b, ZONES
        ld c, 0
find:
        ld a, (hl)
        cp NO_ZONE
        jr z, found
        inc hl
        inc c
        djnz find
found:
        ld a, c
        call build_zone_ink             ; E = its colour
        ld hl, words_win
        ld b, 1
        ld d, 0
        call build_centred
        ld hl, VICTORY_PICTURE
        call zonescreen_picture
        ld hl, words_win_ships
        ld bc, 14 * 256 + 9
        call text_draw
        ld a, (fleet + FLEET_OWNED)     ; how many ships: the bits
        ld b, SHIP_TYPES
        ld c, 0
owned:
        rrca
        jr nc, no_ship
        inc c
no_ship:
        djnz owned
        ld a, '0'
        add a, c
        ld bc, 14 * 256 + 21
        call text_char
        ld hl, words_win_of
        ld bc, 14 * 256 + 22
        call text_draw
        ld hl, words_win_levels
        ld bc, 15 * 256 + 9
        call text_draw
        ld hl, zone + ZONE_LEVEL        ; the levels of the six zones, added as decimal digits
        ld b, ZONES
        ld c, 0                         ; the hundreds
        xor a
levels:
        add a, (hl)
        daa
        jr nc, no_carry
        inc c
no_carry:
        inc hl
        djnz levels
        ld (victory_levels), a
        ld a, c
        ld (victory_levels + 1), a
        ld a, 3
        ld hl, victory_levels
        ld bc, 15 * 256 + 24
        call text_number
        ld hl, words_win_open
        ld b, 17
        ld de, 0
        call build_centred
        ld hl, words_win_mine
        ld b, 18
        ld de, 0
        call build_centred
        ld hl, words_win_go
        ld bc, 22 * 256 + 10
        jp text_draw
        ENDP

words_win:          DEFB "YOU WIN", 0
words_win_ships:    DEFB "SHIPS OWNED", 0
words_win_of:       DEFB "OF 4", 0
words_win_levels:   DEFB "LEVELS REACHED", 0
words_win_open:     DEFB "THE ZONES STAY OPEN.", 0
words_win_mine:     DEFB "KEEP MINING FOR ORE AND CREDITS.", 0
words_win_go:       DEFB "SPACE GO ON", 0
victory_levels:     DEFB 0, 0           ; the levels reached added up: low digits, then the hundreds
        IN_FAST_RAM
