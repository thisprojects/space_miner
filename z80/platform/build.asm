; The building screen, as js/platform/build.js, and what the mothership screen takes from the
; buildings. Needs constants.asm, structs.asm, screen.asm, text.asm, panel.asm, map.asm,
; render.asm, buildings.asm, level.asm and the records main.asm defines.

        IN_SLOW_RAM

BUILD_ROW           EQU 7               ; the first building's, the others every fourth below
BUILD_HEAD_ROW      EQU 3               ; the ore icons
BUILD_STOCK_ROW     EQU 4
BUILD_BACK_ROW      EQU 19
BUILD_ORE_COLUMN    EQU 13              ; the first ore's 4 digits; the numbers of costs are the last 2
BUILD_ORE_CELLS     EQU 5               ; from one ore to the next

; Returns A = what the drawing screen should show: the state, and on the building screen the
; levels too, or on the map its cursor and whether it shows a zone's screen, so that a change draws it
; again. Changes F and C.
build_key:
        PROC
        LOCAL building, not_title
        ld a, (state + STATE_CURRENT)
        cp STATE_MAP
        jr nz, building
        ld a, (buildings + BUILD_CURSOR)
        add a, a
        add a, a
        add a, a
        add a, a
        or STATE_MAP
        ld c, a
        ld a, (buildings + BUILD_PAGE)
        cp PAGE_ZONE
        ld a, c
        ret nz
        or 0x80                         ; a zone's screen is another picture
        ret
building:
        cp STATE_TITLE
        jr nz, not_title
        ld a, (state + STATE_CURSOR)
        cp TITLE_ENTRY
        ld a, STATE_TITLE
        ret nz
        or 0x80                         ; typing a password has other words
        ret
not_title:
        cp STATE_BUILD
        ret nz
        ld a, (buildings + BUILD_NOTICE)
        or a
        ld a, 0xA0 | STATE_BUILD        ; the notice replaces the table: more than the levels (9 at most) make
        ret nz
        ld a, (buildings + BUILD_PAGE)
        cp PAGE_WIN
        ld a, 0xB0 | STATE_BUILD        ; and so does the victory page
        ret z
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
        PROC
        LOCAL said, lock
        ld iy, buildings
        ld a, BUILD_SHIPYARD
        call buildings_paid_points
        push af
        ld a, BUILD_REFINERY
        call buildings_paid_points
        push af
        ld hl, stats
        call level_complete
        ld c, 1
        jr c, said                      ; A for render_mothership: bit 0 the level is complete,
        ld c, 0
        ld a, (stats + STATS_GOAL)
        or a
        jr z, said
        ld a, (stats + STATS_TURRETS)   ; bits 4-7 the turrets still to be destroyed
        add a, a
        add a, a
        add a, a
        add a, a
        ld c, a
said:
        ld hl, buildings
        ld a, (buildings + BUILD_ZONE)
        push bc
        call buildings_locked
        pop bc
        jr z, lock
        set 1, c                        ; and bit 1 BUILD is locked
lock:
        pop de                          ; D = what fuel costs
        pop hl
        ld e, h                         ; E = what a repair costs
        ld a, c
        ld hl, visit
        jp render_mothership
        ENDP

; What a zone completed opens, in place of the table: the zone, and the next on the spine. A = the
; notice (the zone + 1). Changes AF, BC, DE, HL.
build_notice:
        PROC
        LOCAL last, keys
        dec a
        ld (build_done), a
        call build_zone_ink
        ld hl, words_zone_complete
        ld b, 7
        ld d, 0
        call build_centred
        ld a, (build_done)
        call map_zone_name
        ld b, 10
        ld de, 0
        call build_centred
        ld a, (build_done)
        ld e, a
        ld d, 0
        ld hl, ZONE_NEXT
        add hl, de
        ld a, (hl)
        cp NO_ZONE
        jr z, last
        ld (build_done), a              ; now the zone that opens
        call build_zone_ink
        ld a, (build_done)
        push de
        call map_zone_name
        pop de
        ld b, 13
        ld d, 12                        ; and the words after its name
        call build_centred
        ld hl, words_now_open
        jp keys_after
last:
        ld hl, words_every
        ld b, 13
        ld de, 0
        call build_centred
        jr keys
keys_after:
        call text_draw
keys:
        ld hl, words_notice_keys
        ld bc, 22 * 256 + 10
        jp text_draw
        ENDP

; A = a zone. Returns E = its colour. Changes AF, D and HL.
build_zone_ink:
        ld e, a
        ld d, 0
        ld hl, ZONE_INKS
        add hl, de
        ld e, (hl)
        ret

; HL = a text, B = its row, D = how many more cells follow it (another text), E = a colour, or 0 for
; none. Draws it centred over its own cells and D more, and colours them all. Returns C = the column
; after it. Keeps B. Changes AF, DE and HL.
build_centred:
        PROC
        LOCAL count, counted, cells, none
        ld a, e
        ld (build_ink), a
        push hl
        ld c, 0
count:
        ld a, (hl)
        or a
        jr z, counted
        inc hl
        inc c
        jr count
counted:
        ld a, c
        add a, d
        ld (build_count), a             ; the cells it covers
        ld e, a
        ld a, 32
        sub e
        srl a
        ld (build_col), a
        ld c, a
        pop hl
        call text_draw
        push bc
        ld a, (build_ink)
        or a
        jr z, none
        ld a, (build_col)
        add a, a
        add a, a
        add a, a
        ld e, a
        ld a, b
        add a, a
        add a, a
        add a, a
        ld d, a
        ld a, (build_count)
        ld c, a
cells:
        push bc
        push de
        ld a, (build_ink)
        call screen_tint_cell
        pop de
        ld a, e
        add a, 8
        ld e, a
        pop bc
        dec c
        jr nz, cells
none:
        pop bc
        ret
        ENDP

; What stays put until something is built, into the drawing screen, whose playfield is already
; clear. Changes AF, BC, DE, HL and IY.
build_enter:
        PROC
        LOCAL building, icon, colour
        ld a, (buildings + BUILD_PAGE)
        cp PAGE_CODE
        jp z, password_code_page
        cp PAGE_WIN
        jp z, victory_draw
        or a
        jp nz, shop_enter               ; the ships page
        ld iy, buildings
        call screen_clear_panel         ; the screen fills all 24 rows
        ld a, (iy + BUILD_NOTICE)
        or a
        jp nz, build_notice
        ld hl, words_build
        ld bc, 1 * 256 + 10
        call text_draw
        ld a, (iy + BUILD_ZONE)
        call map_zone_name
        ld bc, 1 * 256 + 17
        call text_draw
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
        inc b                           ; a blank row between each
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
        ld bc, BUILD_STOCK_ROW * 256 + 4
        call text_draw
        ld e, 0                         ; ore type
        ld bc, BUILD_HEAD_ROW * 256 + BUILD_ORE_COLUMN + 2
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
        ld bc, 22 * 256 + 4
        call text_draw
        ld e, 0                         ; ore type
colour:
        push de
        ld d, 0
        ld hl, build_inks
        add hl, de
        ld a, (hl)
        ld (build_ink), a
        pop de
        ld a, e                         ; its column: 5 cells to an ore
        add a, a
        add a, a
        add a, e
        add a, BUILD_ORE_COLUMN
        ld c, a
        inc c
        inc c
        ld b, BUILD_HEAD_ROW
        ld d, 1
        call build_tint                 ; the icon
        dec c
        dec c
        ld b, BUILD_STOCK_ROW
        ld d, 4
        call build_tint                 ; the stock
        inc c
        inc c
        ld b, BUILD_ROW + 2
        ld d, 2
        call build_tint                 ; and the cost of each building
        ld b, BUILD_ROW + 6
        call build_tint
        ld b, BUILD_ROW + 10
        call build_tint
        ld a, e
        inc a
        ld e, a
        cp ORE_TYPES
        jr nz, colour
        ret
        ENDP

; C = column, B = row, D = how many cells along: colours them in build_ink. Keeps BC and E.
; Changes AF, D and HL.
build_tint:
        PROC
        LOCAL cell
        push bc
        push de
        ld a, d
        ld (build_count), a
cell:
        ld a, c
        add a, a
        add a, a
        add a, a
        ld e, a                         ; the cell's top left, in pixels
        ld a, b
        add a, a
        add a, a
        add a, a
        ld d, a
        ld a, (build_ink)
        push bc
        call screen_tint_cell
        pop bc
        inc c
        ld hl, build_count
        dec (hl)
        jr nz, cell
        pop de
        pop bc
        ret
        ENDP

; The arrow, levels, costs and stock, which building changes: drawn every update.
; Changes AF, BC, DE, HL and IY.
build_values:
        PROC
        LOCAL line, blank, building, complete, cost, next, stock
        ld a, (buildings + BUILD_PAGE)
        cp PAGE_CODE
        ret z                           ; the code does not change while it shows
        cp PAGE_WIN
        ret z                           ; nor does the victory page
        or a
        jp nz, shop_values              ; the ships page
        ld a, (buildings + BUILD_NOTICE)
        or a
        ret nz                          ; the notice has nothing that changes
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
        inc b                           ; the costs, 2 rows under its name
        inc b
        pop de
        push de
        ld a, e
        call buildings_next
        jr nc, complete
        ld (build_costs_at), hl
        ld hl, words_cost
        ld c, 6
        call text_draw
        ld e, 0                         ; ore type
        ld c, BUILD_ORE_COLUMN + 2
cost:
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
        add a, BUILD_ORE_CELLS - 2
        ld c, a
        inc e
        ld a, e
        cp ORE_TYPES
        jr nz, cost
        jr next
complete:
        ld hl, words_complete
        ld c, 6
        call text_draw
next:
        pop de
        inc b
        inc b
        inc e
        ld a, e
        cp BUILDINGS
        jr nz, building
        call build_next
        push iy
        pop hl
        ld de, BUILD_STOCK
        add hl, de
        ld bc, BUILD_STOCK_ROW * 256 + BUILD_ORE_COLUMN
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

; Under the munitions factory's name: what its next level adds to the rocket of every ship, or NONE,
; or nothing when the factory is finished here. Changes AF, BC, DE and HL.
build_next:
        PROC
        LOCAL blank, figure, show
        ld bc, 256 * (BUILD_ROW + 9) + 6
        ld d, 20
blank:
        ld a, ' '
        call text_char
        inc c
        dec d
        jr nz, blank
        ld c, 6
        ld a, BUILD_FACTORY
        call buildings_level_at
        ld a, (hl)
        cp BUILDING_LEVELS
        ret nc
        ld e, FIGURE_SPEED              ; speed, then range, then blast
figure:
        push de
        ld a, e
        call readout_next
        pop de
        or a
        jr nz, show
        inc e
        ld a, e
        cp FIGURE_BLAST + 1
        jr nz, figure
        ld hl, words_next_none
        jp text_draw
show:
        push de
        push af
        ld hl, words_next
        call text_draw
        pop af
        call shop_decimal
        pop de
        ld d, 0
        ld hl, build_notches
        add hl, de
        add hl, de
        ld a, (hl)
        inc hl
        ld h, (hl)
        ld l, a
        jp text_draw
        ENDP

build_ink:          DEFB 0
build_col:          DEFB 0
build_done:         DEFB 0              ; the zone a notice is about
build_count:        DEFB 0
build_inks:         DEFB RED + BRIGHT, GREEN + BRIGHT, CYAN + BRIGHT, YELLOW + BRIGHT
build_costs_at:     DEFW 0
build_names:        DEFW name_shipyard, name_refinery, name_factory
name_shipyard:      DEFB "SHIPYARD", 0
name_refinery:      DEFB "FUEL REFINERY", 0
name_factory:       DEFB "MUNITIONS", 0
words_build:        DEFB "BUILD", 0
words_back:         DEFB "BACK", 0
words_stock:        DEFB "IN STOCK", 0
words_cost:         DEFB "COST", 0
words_level:        DEFB "LEVEL", 0
words_next:         DEFB "NEXT +", 0
words_next_none:    DEFB "NEXT NONE", 0
build_notches:      DEFW notch_speed, notch_range, notch_blast
notch_speed:        DEFB " SPEED", 0
notch_range:        DEFB " RANGE", 0
notch_blast:        DEFB " BLAST", 0
words_zone_complete: DEFB "ZONE COMPLETE", 0
words_now_open:     DEFB " IS NOW OPEN", 0
words_every:        DEFB "EVERY ZONE IS COMPLETE", 0
words_notice_keys:  DEFB "SPACE GO ON", 0
words_complete:     DEFB "COMPLETE", 0
words_build_keys:   DEFB "W S CHOOSE  SPACE BUILD", 0
        IN_FAST_RAM
