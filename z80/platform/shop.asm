; The ships page of the building screen, as js/platform/shop.js: each ship's outline, name and what it
; says (FLYING, OWNED, its price when on sale, or LATER), the credits, and the rocket the ship at the
; arrow would fire. Needs constants.asm, structs.asm, screen.asm, line.asm, text.asm, build.asm (for
; words_back), readout.asm, shop.asm (the game's), and SHIP_OUTLINES (ship-tables.asm).

        IN_SLOW_RAM

SHOP_NAME_COLUMN    EQU 7
SHOP_STATUS_COLUMN  EQU 18
SHOP_OUTLINE_X      EQU 40              ; where each outline is centred
SHOP_READOUT_ROW    EQU 17              ; under the ships, with a clear row above BACK

; What stays put, into the drawing screen, whose playfield is already clear. Changes AF, BC, DE, HL.
shop_enter:
        PROC
        LOCAL ship, more, there
        call screen_clear_panel         ; the page fills all 24 rows
        ld hl, words_ships
        ld bc, 1 * 256 + 13
        call text_draw
        ld hl, words_shop_credits
        ld bc, 3 * 256 + 9
        call text_draw
        ld hl, words_back
        ld bc, 19 * 256 + SHOP_NAME_COLUMN
        call text_draw
        ld hl, words_shop_keys
        ld bc, 22 * 256 + 4
        call text_draw
        ld e, 0                         ; ship
ship:
        push de
        ld a, e
        call shop_row
        ld a, e
        add a, a
        add a, a
        add a, a                        ; 8 bytes to a name
        ld hl, shop_names
        add a, l
        ld l, a
        adc a, h
        sub l
        ld h, a
        ld c, SHOP_NAME_COLUMN
        call text_draw
        ld a, b
        add a, a
        add a, a
        add a, a
        add a, 4
        ld d, a                         ; the outline's centre: the middle of the name's row
        ld hl, SHIP_OUTLINES            ; pointing up: the first of the 32 angles of this ship
        ld bc, SHIP_OUTLINE_SIZE
        ld a, e
        or a
        jr z, there
more:
        add hl, bc
        dec a
        jr nz, more
there:
        ld e, SHOP_OUTLINE_X
        ld b, SHIP_SHAPE_VERTICES
        call line_shape
        pop de
        inc e
        ld a, e
        cp SHIP_TYPES
        jr nz, ship
        ret
        ENDP

; A = a line of the page (the ships, then BACK). Returns B = its row. Changes AF and HL.
shop_row:
        ld hl, shop_rows
        add a, l
        ld l, a
        adc a, h
        sub l
        ld h, a
        ld b, (hl)
        ret

; The credits, the arrow, what each ship says and the readout: drawn every update. Changes AF, BC,
; DE, HL and IY.
shop_values:
        PROC
        LOCAL readout, arrow, mark, status, price, next
        ld iy, buildings
        ld hl, stats + STATS_CREDITS
        ld bc, 3 * 256 + 17
        ld a, 6
        call text_number
        ld a, (state + STATE_CURSOR)
        cp SHOP_BACK
        jr nz, readout
        ld a, (fleet + FLEET_SHIP)      ; on BACK, the ship flown
readout:
        call shop_readout
        ld e, 0                         ; line
arrow:
        ld a, e
        call shop_row
        ld a, (state + STATE_CURSOR)
        cp e
        ld a, ' '
        jr nz, mark
        ld a, '>'
mark:
        ld c, 2
        call text_char
        inc e
        ld a, e
        cp SHOP_BACK + 1
        jr nz, arrow
        ld e, 0                         ; ship
status:
        push de
        ld a, e
        call shop_status
        cp SHIP_ON_SALE
        jr z, price
        add a, a
        add a, a
        add a, a                        ; 8 bytes to a word
        ld hl, shop_words
        add a, l
        ld l, a
        adc a, h
        sub l
        ld h, a
        push hl
        ld a, e
        call shop_row
        pop hl
        ld c, SHOP_STATUS_COLUMN
        call text_draw
        jr next
price:
        ld a, e
        call shop_price
        pop de
        push de
        push hl
        ld a, e
        call shop_row
        pop hl
        ld c, SHOP_STATUS_COLUMN
        ld a, 4
        call text_number
        ld hl, words_shop_cr
        call text_draw
next:
        pop de
        inc e
        ld a, e
        cp SHIP_TYPES
        jr nz, status
        ret
        ENDP

; A = a ship. Draws the speed, range and blast radius of its rocket, each with what the munitions
; factory has added: `SPD 4+1 RNG 90+10 BLAST 9`. IY = the buildings. Changes AF, BC, DE and HL.
shop_readout:
        PROC
        LOCAL clear
        ld (shop_ship), a
        ld bc, SHOP_READOUT_ROW * 256 + 2
        ld d, 28
clear:
        ld a, ' '
        call text_char
        inc c
        dec d
        jr nz, clear
        ld hl, words_speed
        ld c, 2
        call text_draw
        inc c                           ; the figure is at column 6
        ld a, FIGURE_SPEED
        call shop_figure_of
        inc c
        ld hl, words_range
        call text_draw
        inc c
        ld a, FIGURE_RANGE
        call shop_figure_of
        inc c
        ld hl, words_blast
        call text_draw
        inc c
        ld a, FIGURE_BLAST              ; and on into shop_figure_of
        ENDP

; A = a figure, B = row, C = column. Draws it for the ship in shop_ship, leaving C at its end. A blast
; is shown as a radius in pixels. Changes AF, DE and HL.
shop_figure_of:
        PROC
        LOCAL figures
        push bc
        ld c, a
        ld a, (shop_ship)
        call readout_total              ; A = total, B = the ship's own, C = the figure
        ld d, a
        ld a, c
        cp FIGURE_BLAST
        jr nz, figures
        ld a, b
        call readout_radius
        ld b, a
        ld a, d
        call readout_radius
        ld d, a
figures:
        ld a, d
        sub b
        ld d, a                         ; what was added
        ld a, b                         ; and the ship's own
        pop bc
        ENDP

; A = a figure, D = what was added to it: draws `4+2`, or `4` when nothing was added, at column C,
; row B, leaving C at its end. Changes AF, DE and HL.
shop_figure:
        push de
        call shop_decimal
        pop de
        ld a, d
        or a
        ret z
        ld a, '+'
        call text_char
        inc c
        ld a, d                         ; and on into shop_decimal

; A = a number, drawn in decimal with no leading zeros at column C, row B; leaves C at its end, and
; has no division in it. Changes AF, DE and HL.
shop_decimal:
        ld d, a
        ld h, 0                         ; set once a digit has been drawn
        ld a, 100
        call shop_place
        ld a, 10
        call shop_place
        ld a, d
        add a, '0'
        call text_char
        inc c
        ret

; A = 100 or 10, D = the number left: draws its next digit unless it is a leading zero, takes it off
; D and sets H once one is drawn. Changes AF, E and L.
shop_place:
        PROC
        LOCAL count, counted
        ld e, a
        ld l, 0
count:
        ld a, d
        cp e
        jr c, counted
        sub e
        ld d, a
        inc l
        jr count
counted:
        ld a, l
        or h
        ret z
        ld h, 1
        ld a, l
        add a, '0'
        call text_char
        inc c
        ret
        ENDP

shop_ship:          DEFB 0
shop_rows:          DEFB 6, 9, 12, 15, 19       ; the ships, then BACK
shop_names:         DEFB "SCOUT", 0, 0, 0
                    DEFB "HAULER", 0, 0
                    DEFB "TANK", 0, 0, 0, 0
                    DEFB "FIGHTER", 0
shop_words:         DEFB "FLYING ", 0
                    DEFB "OWNED  ", 0
                    DEFB "       ", 0           ; on sale: the price is shown instead
                    DEFB "LATER  ", 0
words_shop_credits:      DEFB "CREDITS", 0
words_shop_cr:      DEFB " CR", 0
words_speed:        DEFB "SPD", 0
words_range:        DEFB "RNG", 0
words_blast:        DEFB "BLAST", 0
words_shop_keys:    DEFB "W S CHOOSE  SPACE BUY OR FLY", 0
        IN_FAST_RAM
