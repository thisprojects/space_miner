; The line routine: the same integer Bresenham as js/platform/line.js, lighting the same
; pixels. It steps the screen address and bit directly, with one loop for each of the eight
; directions. Needs platform/screen.asm.
;
; In every loop: HL = screen byte, C = pixel bit, B = pixels left, E = error term.

; Move one pixel right, wrapping from column 31 to column 0.
STEP_RIGHT      MACRO
        LOCAL done
        rrc c
        jr nc, done
        inc l
        ld a, l
        and 31
        jr nz, done
        ld a, l
        sub 32
        ld l, a
done:
        ENDM

STEP_LEFT       MACRO
        LOCAL done
        rlc c
        jr nc, done
        ld a, l
        dec l
        and 31
        jr nz, done
        ld a, l
        add a, 32
        ld l, a
done:
        ENDM

; Move one row up, wrapping from row 0 to row 159.
STEP_UP         MACRO
        LOCAL done, above
        ld a, h
        dec h
        and 7
        jr nz, done                     ; still in the same character row
        ld a, l
        sub 32
        ld l, a
        jr c, above                     ; into the previous third
        ld a, h
        add a, 8
        ld h, a
        jr done
above:
        ld a, h
        and 0x18
        cp 0x18                         ; above the first third: wrap to row 159
        jr nz, done
        ld a, h
        add a, 0x18
        ld h, a
        ld a, l
        and 0x7F
        ld l, a
done:
        ENDM

; The two error immediates are written by line_draw before the loop runs.
LINE_LOOP       MACRO major, minor
        LOCAL pixel, straight
pixel:
        ld a, (hl)
        or c
        ld (hl), a
        ld a, e
        sub 0                           ; the shorter side
        jr nc, straight
        add a, 0                        ; the longer side
        ld e, a
        minor
        major
        djnz pixel
        ret
straight:
        ld e, a
        major
        djnz pixel
        ret
        ENDM

; Start a line in one direction. C = width, B = height, D = pixel bit.
LINE_ENTRY      MACRO shallow, deep
        LOCAL steep
        ld a, c
        cp b
        jr c, steep
        ld (shallow + LINE_ADD), a      ; the longer side
        ld a, b
        ld (shallow + LINE_SUB), a
        ld e, c
        srl e                           ; error starts at half the longer side
        ld b, c
        inc b                           ; pixels to draw
        ld c, d
        jp shallow
steep:
        ld (deep + LINE_SUB), a
        ld a, b
        ld (deep + LINE_ADD), a
        ld e, b
        srl e
        inc b
        ld c, d
        jp deep
        ENDM

; Draw from x = E, y = D (0-159) by dx = C, dy = B (each -127 to 127, signed). Both ends are
; drawn and the line wraps at the playfield edges. Changes AF, BC, DE and HL.
; Setting up is most of the cost of a short line, so it is written out in full here.
line_draw:
        PROC
        LOCAL left, left_up, right_up
        ld l, d                         ; HL = screen_rows + y * 2
        ld h, 0
        add hl, hl
        ld a, screen_rows & 0xFF
        add a, l
        ld l, a
        ld a, screen_rows / 256
        adc a, h
        ld h, a
        ld a, (hl)                      ; the row's offset from the screen base
        inc hl
        ld h, (hl)
        ld l, a
        ld a, e                         ; add the byte column
        rrca
        rrca
        rrca
        and 31
        or l
        ld l, a
        ld a, (screen_base)
        or h
        ld h, a                         ; HL = the screen byte
        ld a, e
        and 7
        ld de, line_masks               ; 8 bytes that do not cross a page
        add a, e
        ld e, a
        ld a, (de)
        ld d, a                         ; D = the pixel bit
        ld a, c
        or a
        jp m, left
        ld a, b
        or a
        jp m, right_up
        LINE_ENTRY line_shallow_right_down, line_steep_right_down
right_up:
        neg
        ld b, a
        LINE_ENTRY line_shallow_right_up, line_steep_right_up
left:
        neg
        ld c, a
        ld a, b
        or a
        jp m, left_up
        LINE_ENTRY line_shallow_left_down, line_steep_left_down
left_up:
        neg
        ld b, a
        LINE_ENTRY line_shallow_left_up, line_steep_left_up
        ENDP

        IF ($ & 0xFF) > 0xF8            ; keep the masks within one page
        DEFS 0x100 - ($ & 0xFF)
        ENDIF
line_masks:
        DEFB 0x80, 0x40, 0x20, 0x10, 0x08, 0x04, 0x02, 0x01

LINE_SUB        EQU 5                   ; offsets of the immediates within a loop
LINE_ADD        EQU 9

line_shallow_right_down:
        LINE_LOOP STEP_RIGHT, STEP_DOWN

line_shallow_right_up:
        LINE_LOOP STEP_RIGHT, STEP_UP

line_shallow_left_down:
        LINE_LOOP STEP_LEFT, STEP_DOWN

line_shallow_left_up:
        LINE_LOOP STEP_LEFT, STEP_UP

line_steep_right_down:
        LINE_LOOP STEP_DOWN, STEP_RIGHT

line_steep_right_up:
        LINE_LOOP STEP_UP, STEP_RIGHT

line_steep_left_down:
        LINE_LOOP STEP_DOWN, STEP_LEFT

line_steep_left_up:
        LINE_LOOP STEP_UP, STEP_LEFT

; Join B vertices of the table at HL around the centre x = E, y = D (0-159). The table holds
; signed x, y pairs. To close a shape, repeat its first vertex. Changes AF, BC, DE and HL.
; The centre is written into the instructions that add it.
line_shape:
        PROC
        LOCAL next, up, wrapped, store, centre_x, down_y, up_y, left
        ld a, b
        dec a
        ret z
        ld (left + 1), a
        ld a, e
        ld (centre_x + 1), a
        ld a, d
        ld (down_y + 1), a
        ld (up_y + 1), a
next:
        ld e, (hl)                      ; this vertex
        inc hl
        ld d, (hl)
        inc hl
        ld a, (hl)
        sub e
        ld c, a                         ; dx
        inc hl
        ld a, (hl)
        sub d
        ld b, a                         ; dy
        dec hl
        push hl                         ; the next vertex
        ld a, e
centre_x:
        add a, 0                        ; x wraps as a byte
        ld e, a
        ld a, d
        or a
        jp m, up
down_y:
        add a, 0
        jr c, wrapped
        cp PLAYFIELD_HEIGHT
        jr c, store
wrapped:
        sub PLAYFIELD_HEIGHT
        jp store
up:
up_y:
        add a, 0
        jr c, store
        add a, PLAYFIELD_HEIGHT
store:
        ld d, a
        call line_draw
        pop hl
left:
        ld a, 0                         ; lines left to draw
        dec a
        ld (left + 1), a
        jp nz, next
        ret
        ENDP
