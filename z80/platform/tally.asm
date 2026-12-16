; The ore countdown screen, as js/platform/tally.js: all 24 rows, so the status panel is hidden
; while it shows.
; Needs constants.asm, structs.asm, tables.asm, screen.asm, text.asm, panel.asm and the record
; `tally`.

TALLY_ORE_ROW   EQU 7                   ; the first type's, the others every second row below
TALLY_ICON_AT   EQU 7                   ; columns
TALLY_COUNT_AT  EQU 11
TALLY_PAID_AT   EQU 19
TALLY_NUMBERS   EQU 10

        IN_SLOW_RAM

; What stays put, into the drawing screen, whose playfield is already clear. Changes AF, BC,
; DE and HL.
tally_enter:
        PROC
        LOCAL icon
        call screen_clear_panel
        ld hl, words_delivered
        ld bc, 3 * 256 + 9
        call text_draw
        ld hl, words_ore                ; over the counts and the credits, to their right edges
        ld bc, 5 * 256 + 12
        call text_draw
        ld hl, words_credits
        ld bc, 5 * 256 + 18
        call text_draw
        ld e, 0                         ; ore type
        ld bc, TALLY_ORE_ROW * 256 + TALLY_ICON_AT
icon:
        call panel_icon                 ; keeps BC and DE
        inc b
        inc b
        inc e
        ld a, e
        cp ORE_TYPES
        jr nz, icon
        ld hl, words_counted
        ld bc, 16 * 256 + TALLY_ICON_AT
        call text_draw
        ld hl, words_total
        ld bc, 18 * 256 + TALLY_ICON_AT
        call text_draw
        ld hl, words_space
        ld bc, 22 * 256 + 13
        jp text_draw
        ENDP

; The counts and credits, drawn every update. Changes AF, BC, DE, HL and IX.
tally_numbers:
        PROC
        LOCAL next
        ld ix, tally_fields
        ld d, TALLY_NUMBERS
next:
        ld a, (ix + 2)
        ld hl, tally
        add a, l
        ld l, a
        adc a, h
        sub l
        ld h, a
        ld c, (ix + 0)
        ld b, (ix + 1)
        ld a, (ix + 3)
        call text_number                ; keeps D
        ld bc, 4
        add ix, bc
        dec d
        jr nz, next
        ret
        ENDP

; The panel again, in a drawing screen that showed the countdown. Changes AF, BC, DE, HL, IX.
tally_leave:
        call screen_clear_panel
        jp panel_frame

tally_fields:                           ; column, row, offset in the tally, digits
        DEFB TALLY_COUNT_AT, TALLY_ORE_ROW, TALLY_COUNTS, 4
        DEFB TALLY_PAID_AT, TALLY_ORE_ROW, TALLY_CREDITS, 6
        DEFB TALLY_COUNT_AT, TALLY_ORE_ROW + 2, TALLY_COUNTS + 2, 4
        DEFB TALLY_PAID_AT, TALLY_ORE_ROW + 2, TALLY_CREDITS + 3, 6
        DEFB TALLY_COUNT_AT, TALLY_ORE_ROW + 4, TALLY_COUNTS + 4, 4
        DEFB TALLY_PAID_AT, TALLY_ORE_ROW + 4, TALLY_CREDITS + 6, 6
        DEFB TALLY_COUNT_AT, TALLY_ORE_ROW + 6, TALLY_COUNTS + 6, 4
        DEFB TALLY_PAID_AT, TALLY_ORE_ROW + 6, TALLY_CREDITS + 9, 6
        DEFB TALLY_PAID_AT, 16, TALLY_BONUS, 6
        DEFB TALLY_PAID_AT, 18, TALLY_TOTAL, 6
words_delivered:        DEFB "ORE DELIVERED", 0
words_ore:              DEFB "ORE", 0
words_credits:          DEFB "CREDITS", 0
words_counted:          DEFB "BONUS", 0
words_total:            DEFB "TOTAL", 0
words_space:            DEFB "SPACE", 0

        IN_FAST_RAM
