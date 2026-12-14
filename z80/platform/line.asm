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

; Draw from x = E, y = D (0-159) by dx = C, dy = B (each -127 to 127, signed). Both ends are
; drawn and the line wraps at the playfield edges. Changes AF, BC, DE and HL.
line_draw:
        PROC
        LOCAL x_done, y_done, steep, choose, patch, shallow_left, steep_left
        ld a, c
        or a
        ld c, 0                         ; C bit 0: going left
        jp p, x_done
        neg
        ld c, 1
x_done:
        ld (line_width), a
        ld a, b
        or a
        jp p, y_done
        neg
        set 1, c                        ; C bit 1: going up
y_done:
        ld (line_height), a
        ld a, c
        ld (line_way), a
        call screen_locate              ; HL = byte, C = bit
        ld a, (line_width)
        ld d, a
        ld a, (line_height)
        ld e, a
        cp d
        jr z, choose
        jr nc, steep
choose:                                 ; shallow: D = width, E = height
        ld ix, shallow_loops
        jr patch
steep:                                  ; D = height, E = width
        ld a, d
        ld d, e
        ld e, a
        ld ix, steep_loops
patch:
        ld a, (line_way)
        add a, a
        push bc
        ld c, a
        ld b, 0
        add ix, bc
        pop bc
        push hl
        ld l, (ix+0)
        ld h, (ix+1)                    ; HL = the loop for this direction
        push hl
        pop ix
        pop hl
        ld (ix+LINE_SUB), e
        ld (ix+LINE_ADD), d
        ld b, d
        inc b                           ; pixels to draw
        ld e, d
        srl e                           ; error starts at half the longer side
        jp (ix)
        ENDP

LINE_SUB        EQU 5                   ; offsets of the immediates within a loop
LINE_ADD        EQU 9

shallow_loops:                          ; indexed by direction: left in bit 0, up in bit 1
        DEFW line_shallow_right_down, line_shallow_left_down
        DEFW line_shallow_right_up, line_shallow_left_up
steep_loops:
        DEFW line_steep_right_down, line_steep_left_down
        DEFW line_steep_right_up, line_steep_left_up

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
; signed x, y pairs. To close a shape, repeat its first vertex. Changes AF, BC, DE, HL, IX.
line_shape:
        PROC
        LOCAL next, up, wrapped, store
        ld a, b
        dec a
        ret z
        ld (shape_left), a
        ld (shape_centre), de
next:
        ld c, (hl)                      ; this vertex
        inc hl
        ld b, (hl)
        inc hl
        push hl                         ; the next vertex
        ld a, (hl)
        sub c
        ld (shape_delta), a             ; dx
        inc hl
        ld a, (hl)
        sub b
        ld (shape_delta + 1), a         ; dy
        ld de, (shape_centre)
        ld a, e
        add a, c
        ld e, a                         ; x wraps as a byte
        ld a, d
        bit 7, b
        jr nz, up
        add a, b
        jr c, wrapped
        cp PLAYFIELD_HEIGHT
        jr c, store
wrapped:
        sub PLAYFIELD_HEIGHT
        jr store
up:
        add a, b
        jr c, store
        add a, PLAYFIELD_HEIGHT
store:
        ld d, a
        ld bc, (shape_delta)
        call line_draw
        pop hl
        ld a, (shape_left)
        dec a
        ld (shape_left), a
        jr nz, next
        ret
        ENDP

line_width:     DEFB 0
line_height:    DEFB 0
line_way:       DEFB 0
shape_left:     DEFB 0
shape_centre:   DEFW 0
shape_delta:    DEFW 0
