; The two Spectrum screens: bank 5 at 0x4000 and bank 7, kept paged in at 0xC000.
; One is shown while the other is drawn into. Needs game/constants.asm.

PAGE_PORT       EQU 0x7FFD
SHOW_BANK_5     EQU 0x17                ; bank 7 at 0xC000, 48K ROM, screen 5 shown
SHOW_SCREEN_7   EQU 0x08                ; add this bit to show bank 7
BOTH_BASES      EQU 0x80                ; flips a screen base between the two
PANEL_OFFSET    EQU 0x1800 + PLAYFIELD_HEIGHT * 4   ; first panel attribute
FRAMES_PER_UPDATE EQU 2

; Erase lists: one for each screen. A list is a count, an overflow flag and then the boxes,
; each a byte column, a top row, a width in bytes and a height in rows.
MAX_BOXES       EQU 48
BOX_LIST_SIZE   EQU 2 + MAX_BOXES * 4

; Single dots are erased by remembering the byte each one went in, and coloured cells are
; made white again the same way. A list is a count and then screen addresses.
MAX_DOTS        EQU 128
MAX_TINTS       EQU 48
DOT_LIST_SIZE   EQU 1 + MAX_DOTS * 2
TINT_LIST_SIZE  EQU 1 + MAX_TINTS * 2

; Inks, on black paper
RED             EQU 2
YELLOW          EQU 6
WHITE           EQU 7

; Interrupt mode 2: whatever the bus holds, the vector read from the table is 0xBBBB.
IM2_TABLE       EQU 0xBD00              ; 257 bytes
IM2_BYTE        EQU 0xBB
IM2_JUMP        EQU 0xBBBB

; Move one row down, wrapping from row 159 to row 0. A screen address is
; base + %ttlll rrrccccc: third, pixel line within the character, character row, column.
STEP_DOWN       MACRO
        LOCAL done
        inc h
        ld a, h
        and 7
        jr nz, done                     ; still in the same character row
        ld a, l
        add a, 32
        ld l, a
        jr c, done                      ; into the next third
        ld a, h
        sub 8
        ld h, a
        ld a, l                         ; row 160 is character row 4 of the last third
        and 0xE0
        cp 0x80
        jr nz, done
        ld a, h
        and 0x18
        cp 0x10
        jr nz, done
        ld a, h
        and 0xE0
        ld h, a
        ld a, l
        and 31
        ld l, a
done:
        ENDM

        IN_SLOW_RAM
; Show screen 5, draw into screen 7, clear both and start the frame interrupt.
screen_init:
        PROC
        LOCAL row, base, clear
        di
        ld a, SHOW_BANK_5
        ld (screen_port), a
        ld bc, PAGE_PORT
        out (c), a
        ld a, 0xC0
        ld (screen_base), a
        xor a
        out (0xFE), a                   ; black border

        ld a, 0x40
base:
        ld h, a
        ld l, 0
        ld d, a
        ld e, 1
        ld bc, 0x1800
        ld (hl), l
        ldir                            ; bitmap
        ld bc, 0x02FF
        ld (hl), 0x07                   ; white on black
        ldir                            ; attributes
        cp 0xC0
        jr z, clear
        ld a, 0xC0
        jr base
clear:
        ld hl, screen_rows              ; where each playfield row starts
        ld d, 0                         ; y
row:
        ld a, d                         ; low byte: bits 3-5 of y, times 4
        and 0x38
        add a, a
        add a, a
        ld (hl), a
        inc hl
        ld a, d                         ; high byte: bits 6-7 of y, and bits 0-2
        and 0xC0
        rrca
        rrca
        rrca
        ld e, a
        ld a, d
        and 7
        or e
        ld (hl), a
        inc hl
        inc d
        ld a, d
        cp PLAYFIELD_HEIGHT
        jr nz, row

        ld hl, IM2_TABLE
        ld de, IM2_TABLE + 1
        ld bc, 256
        ld (hl), IM2_BYTE
        ldir
        ld a, 0xC3                      ; JP screen_isr
        ld (IM2_JUMP), a
        ld hl, screen_isr
        ld (IM2_JUMP + 1), hl
        ld a, IM2_TABLE / 256
        ld i, a
        im 2
        xor a
        ld (screen_ticks), a
        ld (screen_swapped), a
        ld hl, 0
        ld (box_list_40), hl            ; count and overflow flag
        ld (box_list_C0), hl
        xor a
        ld (dot_list_40), a
        ld (dot_list_C0), a
        ld (tint_list_40), a
        ld (tint_list_C0), a
        ei
        ret
        ENDP
        IN_FAST_RAM

        IN_SLOW_RAM
; Clear the panel's rows of the drawing screen, white on black, for a screen that fills them or
; before the panel is drawn again. They are the last four character rows. Changes AF, BC, DE, HL.
screen_clear_panel:
        PROC
        LOCAL line, clear, white
        ld a, (screen_base)
        add a, 0x10                     ; the last third
        ld h, a
        ld c, 8                         ; pixel rows of a character
line:
        ld l, 0x80                      ; character row 4 of the third
        ld b, 0x80                      ; to the end of the 256 bytes
        xor a
clear:
        ld (hl), a
        inc l
        djnz clear
        inc h
        dec c
        jr nz, line
        ld a, (screen_base)
        add a, 0x1A                     ; attributes of row 20: 0x5A80
        ld h, a
        ld l, 0x80
        ld b, 0x80
white:
        ld (hl), WHITE
        inc l
        djnz white
        ret
        ENDP
        IN_FAST_RAM

screen_isr:
        push af
        ld a, (screen_ticks)
        inc a
        ld (screen_ticks), a
        pop af
        ei
        reti

; Wait for the end of the update, then show what was drawn. An update lasts two frames. A
; late one waits for the next frame, so a half drawn screen is never shown.
screen_swap:
        PROC
        LOCAL wait
wait:
        halt
        ld a, (screen_swapped)
        ld b, a
        ld a, (screen_ticks)
        sub b
        cp FRAMES_PER_UPDATE
        jr c, wait
        ld a, (screen_ticks)
        ld (screen_swapped), a
        ld a, (screen_port)
        xor SHOW_SCREEN_7
        ld (screen_port), a
        ld bc, PAGE_PORT
        out (c), a                      ; just after the interrupt, so above the picture
        ld a, (screen_base)
        xor BOTH_BASES
        ld (screen_base), a
        ret
        ENDP

; Set the point at x = E, y = D in the drawing screen. Rows outside the playfield are
; ignored. Changes AF, BC and HL.
screen_plot:
        ld a, d
        cp PLAYFIELD_HEIGHT
        ret nc
        call screen_locate
        ld a, (hl)
        or c
        ld (hl), a
        ret

; Find the point at x = E, y = D (0-159) in the drawing screen: HL = its byte, C = its bit.
; Changes AF and B.
screen_locate:
        ld l, d
        ld h, 0
        add hl, hl
        ld bc, screen_rows
        add hl, bc
        ld a, e
        rrca
        rrca
        rrca
        and 31
        add a, (hl)                     ; cannot carry: the row byte is a multiple of 32
        ld c, a
        inc hl
        ld a, (screen_base)
        or (hl)
        ld b, a
        push bc                         ; the screen byte
        ld a, e
        and 7
        ld hl, screen_masks
        add a, l
        ld l, a
        adc a, h
        sub l
        ld h, a
        ld c, (hl)
        pop hl
        ret

; Colour a panel cell of the drawing screen: column C (0-31), row B (0-3), attribute A.
screen_panel_colour:
        ld e, a
        ld a, c
        cp 32
        ret nc
        ld a, b
        cp 4
        ret nc
        rrca                            ; row * 32
        rrca
        rrca
        or c
        ld l, a
        ld h, 0
        ld bc, PANEL_OFFSET
        add hl, bc
        ld a, (screen_base)
        add a, h
        ld h, a
        ld (hl), e
        ret

; HL = the erase list of the drawing screen. Changes AF.
box_list:
        ld hl, box_list_40
        ld a, (screen_base)
        rla
        ret nc
        ld hl, box_list_C0
        ret

; Note an object drawn into the drawing screen: every pixel within A (0-79) of the centre
; x = E, y = D (0-159). Changes AF, BC, DE and HL.
screen_add_box:
        PROC
        LOCAL room, top_done
        ld c, a                         ; radius
        call box_list
        ld a, (hl)
        cp MAX_BOXES
        jr c, room
        inc hl
        ld (hl), 1                      ; overflowed: the next erase clears everything
        ret
room:
        inc (hl)
        inc hl
        inc hl
        add a, a                        ; 4 bytes for each box before this one
        add a, a
        add a, l
        ld l, a
        adc a, h
        sub l
        ld h, a
        ld a, e
        sub c
        ld e, a                         ; left, wrapped as a byte
        rrca
        rrca
        rrca
        and 31
        ld (hl), a                      ; byte column
        inc hl
        ld a, d
        sub c
        jr nc, top_done
        add a, PLAYFIELD_HEIGHT
top_done:
        ld (hl), a                      ; top row
        inc hl
        ld a, c
        add a, a
        ld c, a                         ; size - 1
        ld a, e
        and 7
        add a, c
        rrca
        rrca
        rrca
        and 31
        inc a
        ld (hl), a                      ; width in bytes
        inc hl
        inc c
        ld (hl), c                      ; height in rows
        ret
        ENDP

; Draw a dot at x = E, y = D (0-159) that the next erase removes, without a box.
; Changes AF, BC, DE and HL.
screen_plot_dot:
        PROC
        LOCAL room
        call screen_locate
        ld a, (hl)
        or c
        ld (hl), a
        ex de, hl                       ; DE = the byte
        call dot_list
        ld a, (hl)
        cp MAX_DOTS
        jr c, room
        call box_list                   ; full: the next erase clears everything
        inc hl
        ld (hl), 1
        ret
room:
        inc (hl)
        jp list_store
        ENDP

; A dot at x = E, y = D (0-159), as screen_plot_dot, with its cell coloured yellow. The cell
; is worked out from the byte the dot went in, so is not found twice: the target's ring is
; drawn in every update while aiming. Changes AF, BC, DE and HL.
screen_plot_yellow:
        call screen_plot_dot            ; leaves DE = the byte
        call tint_list
        ld a, (hl)
        cp MAX_TINTS
        ret nc                          ; full: left white
        ld a, d                         ; 0x40 or 0xC0, the third in bits 3-4, the pixel row
        rrca                            ; the attribute: base + 0x1800 + third * 256, and the
        rrca                            ; same low byte
        rrca
        and 3
        or 0x18
        ld b, a
        ld a, d
        and 0xC0
        or b
        ld d, a                         ; DE = the attribute
        ld a, YELLOW
        ld (de), a
        ld a, (hl)
        inc (hl)
        jp list_store

; Colour the ink of the cell holding x = E, y = D (0-159) with A, until the next erase.
; Changes AF, BC, DE and HL.
screen_tint_cell:
        ld c, a                         ; ink
        call tint_list
        ld a, (hl)
        cp MAX_TINTS
        ret nc                          ; full: left white
        ld a, d                         ; attribute address: base + 0x1800 + row * 32 + column
        add a, a
        add a, a
        and 0xE0
        ld b, a
        ld a, e
        rrca
        rrca
        rrca
        and 31
        or b
        ld e, a
        ld a, d
        rlca
        rlca
        and 3
        or 0x18
        ld d, a
        ld a, (screen_base)
        or d
        ld d, a                         ; DE = the attribute
        ld a, c
        ld (de), a
        ld a, (hl)
        inc (hl)

; Put DE in the list at HL as entry A, counting from 0.
list_store:
        add a, a
        inc hl
        add a, l
        ld l, a
        adc a, h
        sub l
        ld h, a
        ld (hl), e
        inc hl
        ld (hl), d
        ret

; HL = the dot or tint list of the drawing screen. Changes AF.
dot_list:
        ld hl, dot_list_40
        ld a, (screen_base)
        rla
        ret nc
        ld hl, dot_list_C0
        ret

tint_list:
        ld hl, tint_list_40
        ld a, (screen_base)
        rla
        ret nc
        ld hl, tint_list_C0
        ret

; Clear the whole playfield of the drawing screen, as when changing screens. Changes AF, BC, DE
; and HL.
screen_clear_playfield:
        call box_list
        inc hl
        ld (hl), 1                      ; the overflow flag: clear everything
        ; and on into screen_erase

; Clear what was last drawn into the drawing screen. Call before drawing anything.
; Changes AF, BC, DE and HL.
screen_erase:
        call erase_boxes
        call dot_list
        ld c, 0
        call restore_list
        call tint_list
        ld c, WHITE

; Write C to every address in the list at HL, and empty the list.
restore_list:
        PROC
        LOCAL next
        ld a, (hl)
        or a
        ret z
        ld (hl), 0
        inc hl
        ld b, a
next:
        ld e, (hl)
        inc hl
        ld d, (hl)
        inc hl
        ld a, c
        ld (de), a
        djnz next
        ret
        ENDP

erase_boxes:
        PROC
        LOCAL next, done, everything
        call box_list
        ld a, (hl)                      ; count
        ld (hl), 0
        inc hl
        ld b, a
        ld a, (hl)                      ; overflow flag
        ld (hl), 0
        inc hl
        or a
        jr nz, everything
        ld a, b
        or a
        ret z
next:
        push af                         ; boxes left
        ld e, (hl)                      ; column
        inc hl
        ld d, (hl)                      ; top
        inc hl
        ld c, (hl)                      ; width
        inc hl
        ld b, (hl)                      ; height
        inc hl
        push hl
        call clear_box
        pop hl
        pop af
        dec a
        jr nz, next
done:
        ret
everything:
        ld de, 0
        ld bc, PLAYFIELD_HEIGHT * 256 + 32
        jp clear_box
        ENDP

; Clear C bytes by B rows from byte column E, row D. Columns and rows wrap.
clear_box:
        PROC
        LOCAL whole
        ld a, e
        add a, c
        cp 33
        jr c, whole
        sub 32                          ; A = bytes past the right edge
        push de
        push bc
        ld c, a
        ld e, 0
        call whole                      ; the part that wrapped to the left edge
        pop bc
        pop de
        ld a, 32
        sub e
        ld c, a
whole:
        ld a, c                         ; enter the run 2 bytes of code per byte cleared
        add a, a
        neg
        ld c, a
        ld a, clear_run_end & 0xFF
        add a, c
        ld (clear_jump + 1), a
        ld a, clear_run_end / 256
        adc a, 0xFF
        ld (clear_jump + 2), a
        push bc                         ; B = rows
        ld a, e
        add a, a
        add a, a
        add a, a
        ld e, a                         ; x of the column
        call screen_locate
        pop bc
        ld c, l                         ; where each row starts
        ld e, 0
        jp clear_jump
        ENDP

clear_jump:
        jp 0                            ; written by clear_box
        REPT 32
        ld (hl), e
        inc l
        ENDM
clear_run_end:
        ld l, c
        STEP_DOWN
        ld c, l                         ; the new row may have a new low byte
        djnz clear_jump
        ret

screen_masks:
        DEFB 0x80, 0x40, 0x20, 0x10, 0x08, 0x04, 0x02, 0x01

screen_port:    DEFB 0                  ; last value written to PAGE_PORT
screen_base:    DEFB 0                  ; high byte of the drawing screen: 0x40 or 0xC0
screen_ticks:   DEFB 0                  ; frames since start, wraps
screen_swapped: DEFB 0                  ; screen_ticks at the last swap
box_list_40:    DEFS BOX_LIST_SIZE      ; for the screen at 0x4000
box_list_C0:    DEFS BOX_LIST_SIZE      ; for the screen at 0xC000
dot_list_40:    DEFS DOT_LIST_SIZE
dot_list_C0:    DEFS DOT_LIST_SIZE
tint_list_C0:   DEFS TINT_LIST_SIZE

; Fast memory around the interrupt jump, which nothing else uses: 0xBB00 to 0xBBBA, and 0xBBBE
; up to the interrupt table. What goes there starts empty, so it needs no place in the tape.
TOP_FREE        EQU 0xBB00
screen_rows     EQU IM2_JUMP + 3        ; PLAYFIELD_HEIGHT * 2 bytes, built by screen_init
tint_list_40    EQU TOP_FREE            ; TINT_LIST_SIZE bytes
TOP_PANEL       EQU TOP_FREE + TINT_LIST_SIZE   ; what each screen's panel shows

