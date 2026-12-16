; The building screen, as js/platform/build.js, and what the mothership screen takes from the
; buildings. Needs constants.asm, structs.asm, screen.asm, text.asm, panel.asm, map.asm,
; render.asm, buildings.asm, level.asm and the records main.asm defines.

        IN_SLOW_RAM

BUILD_ROW           EQU 4               ; the first building's, the others every third below
BUILD_STOCK_ROW     EQU 16
BUILD_TITLE_ROW     EQU 15              ; over the stock
BUILD_BACK_ROW      EQU 13
BUILD_ORE_COLUMN    EQU 4               ; the first ore's icon; each takes 7 cells
BUILD_ORE_CELLS     EQU 7

; Returns A = what the drawing screen should show: the state, and on the building screen the
; levels too, so that building draws it again. Changes F.
build_key:
        PROC
        LOCAL building
        ld a, (state + STATE_CURRENT)
        cp STATE_BUILD
        ret nz
        push de
        push hl
        push iy
        ld iy, buildings
        xor a
        call buildings_level_at         ; the zone's three levels follow each other
        ld a, (hl)
        inc hl
        add a, (hl)
        inc hl
        add a, (hl)
        add a, a
        add a, a
        add a, a
        add a, a
        or STATE_BUILD
        pop iy
        pop hl
        pop de
        ret
        ENDP

; The words of the mothership screen, with whether the level is done and what a press costs.
; Changes AF, BC, DE, HL and IY.
mothership_screen:
        ld iy, buildings
        ld a, BUILD_SHIPYARD
        call buildings_paid_points
        push af
        ld a, BUILD_REFINERY
        call buildings_paid_points
        push af
        ld hl, stats
        call level_complete
        ld a, 0
        rla                             ; 1 if the level is complete
        ld c, a
        pop de                          ; D = what fuel costs
        pop hl
        ld e, h                         ; E = what a repair costs
        ld a, c
        ld hl, visit
        jp render_mothership

; What stays put until something is built, into the drawing screen, whose playfield is already
; clear. Changes AF, BC, DE, HL and IY.
build_enter:
        PROC
        LOCAL building, icon
        ld iy, buildings
        ld hl, words_build
        ld bc, 1 * 256 + 10
        call text_draw
        ld a, (iy + BUILD_ZONE)
        inc a
        ld (build_digits), a
        ld hl, build_digits
        ld a, 1
        ld bc, 1 * 256 + 22
        call text_number
        ld e, 0                         ; building
        ld bc, BUILD_ROW * 256 + 4
building:
        push de
        ld a, e
        call buildings_level_at
        ld a, (hl)
        pop de
        push de
        call map_building               ; which colouring leaves DE changed
        pop de
        push de
        ld a, e
        add a, a
        ld e, a
        ld d, 0
        ld hl, build_names
        add hl, de
        ld a, (hl)
        inc hl
        ld h, (hl)
        ld l, a
        ld c, 6
        call text_draw
        ld c, 4
        pop de
        inc b
        inc b
        inc b
        inc e
        ld a, e
        cp BUILDINGS
        jr nz, building
        ld hl, words_back
        ld bc, BUILD_BACK_ROW * 256 + 6
        call text_draw
        ld hl, words_stock
        ld bc, BUILD_TITLE_ROW * 256 + 4
        call text_draw
        ld e, 0                         ; ore type
        ld bc, BUILD_STOCK_ROW * 256 + BUILD_ORE_COLUMN
icon:
        call panel_icon                 ; keeps BC and DE
        ld a, c
        add a, BUILD_ORE_CELLS
        ld c, a
        inc e
        ld a, e
        cp ORE_TYPES
        jr nz, icon
        ld hl, words_build_keys
        ld bc, 18 * 256 + 4
        jp text_draw
        ENDP

; The arrow, levels, costs and stock, which building changes: drawn every update.
; Changes AF, BC, DE, HL and IY.
build_values:
        PROC
        LOCAL line, blank, building, complete, cost, next, stock
        ld iy, buildings
        ld a, (state + STATE_CURSOR)
        ld e, a
        ld d, 0                         ; D = the line being drawn
        ld bc, BUILD_ROW * 256 + 2
line:
        ld a, e
        cp d
        ld a, ' '
        jr nz, blank
        ld a, '>'
blank:
        call text_char
        inc b
        inc b
        inc b
        inc d
        ld a, d
        cp BUILD_BACK + 1
        jr nz, line
        ld e, 0                         ; E = the building, B = its row
        ld b, BUILD_ROW
building:
        push de
        ld hl, words_level
        ld c, 21
        call text_draw
        ld a, e
        call buildings_level_at
        ld a, 1
        ld c, 27
        call text_number
        inc b                           ; the row under its name
        pop de
        push de
        ld a, e
        call buildings_next
        jr nc, complete
        ld (build_costs_at), hl
        ld e, 0                         ; ore type
        ld c, BUILD_ORE_COLUMN
cost:
        call panel_icon
        inc c
        ld hl, (build_costs_at)
        ld a, l
        add a, e
        ld l, a
        adc a, h
        sub l
        ld h, a
        ld a, 2
        push de
        call text_number                ; moves C on by 2
        pop de
        ld a, c
        add a, BUILD_ORE_CELLS - 3
        ld c, a
        inc e
        ld a, e
        cp ORE_TYPES
        jr nz, cost
        jr next
complete:
        ld hl, words_complete
        ld c, BUILD_ORE_COLUMN
        call text_draw
next:
        pop de
        inc b
        inc b
        inc e
        ld a, e
        cp BUILDINGS
        jr nz, building
        push iy
        pop hl
        ld de, BUILD_STOCK
        add hl, de
        ld bc, BUILD_STOCK_ROW * 256 + BUILD_ORE_COLUMN + 1
        ld d, ORE_TYPES
stock:
        ld a, 4
        call text_number                ; keeps D and HL
        inc hl
        inc hl
        ld a, c
        add a, BUILD_ORE_CELLS - 4
        ld c, a
        dec d
        jr nz, stock
        ret
        ENDP

build_digits:       DEFB 0
build_costs_at:     DEFW 0
build_names:        DEFW name_shipyard, name_refinery, name_factory
name_shipyard:      DEFB "SHIPYARD", 0
name_refinery:      DEFB "FUEL REFINERY", 0
name_factory:       DEFB "MUNITIONS", 0
words_build:        DEFB "BUILD  ZONE", 0
words_back:         DEFB "BACK", 0
words_stock:        DEFB "ORE IN STOCK", 0
words_level:        DEFB "LEVEL", 0
words_complete:     DEFB "COMPLETE                   ", 0
words_build_keys:   DEFB "W S CHOOSE  SPACE BUILD", 0
        IN_FAST_RAM
