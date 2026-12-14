; Space Miner for the ZX Spectrum 128. Build with: node tools/build-spectrum.js
;
; For now this is a test pattern: stars, four coloured stripes in the panel and a dot
; crossing the screen, to show that switching screens does not flicker. A letter shows for
; each game key held, to check the keyboard: W S A D, + for Space, L R M.

        INCLUDE "game/constants.asm"
        INCLUDE "game/structs.asm"
        INCLUDE "game/input.asm"

CODE_START      EQU 0x8000              ; bank 2, not contended
STACK_TOP       EQU 0xC000              ; grows down, below the paged area
DOT_Y           EQU 80

        ORG CODE_START

start:
        di
        ld sp, STACK_TOP
        call screen_init
        call input_init
        call draw_pattern               ; into both screens
        call screen_swap
        call draw_pattern

frame:
        ld hl, (screen_rows + DOT_Y * 2)    ; clear the dot's row
        ld a, (screen_base)
        or h
        ld h, a
        ld b, 32
clear_row:
        ld (hl), 0
        inc hl
        djnz clear_row
        ld a, (dot_x)
        inc a
        ld (dot_x), a
        ld e, a
        ld d, DOT_Y
        call screen_plot
        call show_keys
        call screen_swap
        jr frame

show_keys:
        ld hl, input
        call input_read
        ld a, (input + INPUT_HELD)
        ld d, a                         ; the actions, lowest bit first
        ld hl, key_letters
        ld bc, 2 * 256 + 12             ; row 2, column 12
next_key:
        ld a, ' '
        rr d
        jr nc, key_up
        ld a, (hl)
key_up:
        call text_char
        inc hl
        inc c
        ld a, c
        cp 12 + 8
        jr nz, next_key
        ret

input:          DEFS INPUT_SIZE
key_letters:    DEFB "WSAD+LRM"         ; in the order of the action bits

draw_pattern:
        ld hl, stars
        ld b, STAR_COUNT
next_star:
        ld e, (hl)
        inc hl
        ld d, (hl)
        inc hl
        push bc
        push hl
        call screen_plot
        pop hl
        pop bc
        djnz next_star

        ld hl, stripes
        ld b, 0                         ; panel row
next_stripe:
        ld c, 0                         ; column
next_cell:
        ld a, (hl)
        push bc
        push hl
        call screen_panel_colour
        pop hl
        pop bc
        inc c
        ld a, c
        cp 32
        jr nz, next_cell
        inc hl
        inc b
        ld a, b
        cp 4
        jr nz, next_stripe
        ret

dot_x:  DEFB 0
stripes:
        DEFB 2 * 8, 4 * 8, 5 * 8, 6 * 8 ; red, green, cyan, yellow paper
stars:                                  ; x, y
        DEFB 12, 6, 200, 14, 90, 30, 150, 50, 30, 100, 230, 120, 110, 140, 60, 155
STAR_COUNT      EQU 8

        INCLUDE "platform/screen.asm"
        INCLUDE "platform/line.asm"
        INCLUDE "platform/render.asm"
        INCLUDE "platform/input.asm"
        INCLUDE "platform/text.asm"
        INCLUDE "platform/font.asm"
        INCLUDE "platform/panel.asm"
        INCLUDE "game/level.asm"
        INCLUDE "game/pool.asm"
        INCLUDE "game/random.asm"
        INCLUDE "game/motion.asm"
        INCLUDE "game/bcd.asm"
        INCLUDE "game/tables.asm"

        END start
