; Text in character cells, as js/platform/text.js: 32 columns and 24 rows. A cell is copied,
; not combined with what was there. Draws into the drawing screen.
; Needs platform/screen.asm and platform/font.asm.

TEXT_COLUMNS    EQU 32
TEXT_ROWS       EQU 24
TEXT_UNKNOWN    EQU 63                  ; '?'

; Draw the character with code A at column C, row B. Cells off the screen are ignored.
; Changes AF only.
text_char:
        PROC
        LOCAL unknown, known, done
        push bc
        push de
        push hl
        ld e, a
        ld a, c
        cp TEXT_COLUMNS
        jr nc, done
        ld a, b
        cp TEXT_ROWS
        jr nc, done
        ld a, e
        cp FONT_FIRST
        jr c, unknown
        cp FONT_LAST + 1
        jr c, known
unknown:
        ld a, TEXT_UNKNOWN
known:
        sub FONT_FIRST                  ; 8 bytes for each character
        ld l, a
        ld h, 0
        add hl, hl
        add hl, hl
        add hl, hl
        ld de, FONT
        add hl, de
        call text_glyph
done:
        pop hl
        pop de
        pop bc
        ret
        ENDP

; HL = 8 bytes: copy them into the cell at column C, row B, which is on the screen. Changes AF,
; B, DE and HL.
text_glyph:
        PROC
        LOCAL line
        ld a, b                         ; the cell's top byte: base + third, then row, column
        and 0x18
        ld d, a
        ld a, (screen_base)
        or d
        ld d, a
        ld a, b
        and 7
        rrca
        rrca
        rrca
        or c
        ld e, a
        ld b, 8
line:
        ld a, (hl)
        ld (de), a
        inc hl
        inc d                           ; the next pixel row of the same cell
        djnz line
        ret
        ENDP

; Draw the string at HL, ended by a zero byte, from column C, row B. Changes AF, C and HL.
text_draw:
        ld a, (hl)
        or a
        ret z
        call text_char
        inc hl
        inc c
        jr text_draw

; Draw the last A (1-6) digits of the decimal number at HL, with leading zeros, from column
; C, row B. The number is stored low digits first, two to a byte. Changes AF, C and E.
text_number:
        PROC
        LOCAL next, digit
        dec a                           ; the digit's place, counting from the right
next:
        ld e, a
        push hl
        srl a
        add a, l
        ld l, a
        adc a, h
        sub l
        ld h, a
        ld a, (hl)
        bit 0, e
        jr z, digit
        rrca
        rrca
        rrca
        rrca
digit:
        and 15
        add a, 48                       ; '0'
        call text_char
        pop hl
        inc c
        ld a, e
        dec a
        jp p, next
        ret
        ENDP
