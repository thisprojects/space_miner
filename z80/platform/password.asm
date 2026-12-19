; The password's screens, as js/platform/password.js: the code page (the building screen's page 3), the title's
; two lines and the typing of a code. Needs constants.asm, structs.asm, screen.asm, text.asm, password.asm
; (game) and build-tables.asm (PASSWORD_LETTERS).

        IN_HIGH_RAM

PASS_COLUMN         EQU 7               ; the first letter

; B = the row. Draws the 16 letters of `password` from PASS_COLUMN, in groups of four. Changes AF, C, DE and HL.
password_letters:
        PROC
        LOCAL next, no_gap
        ld hl, password + PASS_TEXT
        ld c, PASS_COLUMN
next:
        push hl
        ld a, (hl)
        and 31
        ld l, a
        ld h, 0
        ld de, PASSWORD_LETTERS
        add hl, de
        ld a, (hl)
        pop hl
        call text_char
        inc hl
        inc c
        ld a, (password_drawn)
        inc a
        ld (password_drawn), a
        and 3
        jr nz, no_gap
        inc c
no_gap:
        ld a, (password_drawn)
        cp PASS_LETTERS
        jr nz, next
        xor a
        ld (password_drawn), a
        ret
        ENDP

; The building screen's page 3: the words and the code, which does not change while it shows. The panel is
; covered, as by the other building pages. Changes AF, BC, DE and HL.
password_code_page:
        call screen_clear_panel
        ld hl, words_code_title
        ld bc, 1 * 256 + 14
        call text_draw
        ld b, 8
        call password_letters
        ld hl, words_code_1
        ld bc, 12 * 256 + 4
        call text_draw
        ld hl, words_code_2
        ld bc, 13 * 256 + 4
        call text_draw
        ld hl, words_code_3
        ld bc, 14 * 256 + 4
        call text_draw
        ld hl, words_code_4
        ld bc, 16 * 256 + 4
        call text_draw
        ld hl, words_code_back
        ld bc, 22 * 256 + 4
        jp text_draw

; The words of the typing screen. Changes AF, BC and HL.
password_entry_words:
        ld hl, words_enter
        ld bc, 4 * 256 + 9
        call text_draw
        ld hl, words_enter_keys
        ld bc, 17 * 256 + 4
        call text_draw
        ld hl, words_enter_keys_2
        ld bc, 19 * 256 + 4
        jp text_draw

; What changes on the title, drawn every update: the arrow beside NEW GAME or PASSWORD, or the letters being
; typed, the mark under the one changing, and BAD CODE. Changes AF, BC, DE and HL.
password_title_values:
        PROC
        LOCAL mark, blank, no_gap, arrows, other, second, entry
        ld a, (state + STATE_CURSOR)
        cp TITLE_ENTRY
        jr z, entry
        ld e, a
        or a                            ; 0 is NEW GAME
        ld a, ' '
        jr nz, other
        ld a, '>'
other:
        ld bc, 10 * 256 + 8
        call text_char
        ld a, e
        cp TITLE_PASSWORD
        ld a, ' '
        jr nz, second
        ld a, '>'
second:
        ld bc, 12 * 256 + 8
        jp text_char
entry:
        ld b, 10
        call password_letters
        ld b, 11
        ld c, PASS_COLUMN
        ld d, 0
        ld a, (password + PASS_POS)
        ld e, a
mark:
        ld a, e
        cp d
        ld a, ' '
        jr nz, blank
        ld a, '-'
blank:
        call text_char
        inc c
        inc d
        ld a, d
        and 3
        jr nz, no_gap
        inc c
no_gap:
        ld a, d
        cp PASS_LETTERS
        jr nz, mark
        ld hl, words_blank
        ld a, (password + PASS_BAD)
        or a
        jr z, arrows
        ld hl, words_bad_code
arrows:
        ld bc, 14 * 256 + 11
        jp text_draw
        ENDP

words_code_title:   DEFB "CODE", 0
words_code_1:       DEFB "WRITE IT DOWN. ENTER IT", 0
words_code_2:       DEFB "ON THE TITLE SCREEN TO", 0
words_code_3:       DEFB "COME BACK TO THIS POINT.", 0
words_code_4:       DEFB "ORE AND FUEL ARE NOT KEPT.", 0
words_code_back:    DEFB "SPACE BACK", 0
words_enter:        DEFB "ENTER PASSWORD", 0
words_enter_keys:   DEFB "W S LETTER  A D MOVE", 0
words_enter_keys_2: DEFB "SPACE TRY  M BACK", 0
words_bad_code:     DEFB "BAD CODE", 0
words_blank:        DEFB "        ", 0
password_drawn:     DEFB 0              ; letters drawn so far
        IN_FAST_RAM
