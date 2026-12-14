; Space Miner for the ZX Spectrum 128. Build with: node tools/build-spectrum.js
;
; So far: fly the ship (W, A and D) among the stars. A letter shows for each game key held,
; to check the keyboard: W S A D, + for Space, L R M.

        INCLUDE "game/constants.asm"
        INCLUDE "game/structs.asm"
        INCLUDE "game/input.asm"

CODE_START      EQU 0x8000              ; bank 2, not contended
STACK_TOP       EQU 0xC000              ; grows down, below the paged area

        ORG CODE_START

start:
        di
        ld sp, STACK_TOP
        call screen_init
        call input_init
        ld ix, ship
        call ship_reset

; One update: read, update, erase, draw, swap.
frame:
        ld hl, input
        call input_read
        ld hl, FUEL_MAX                 ; never runs out until the panel can show it
        ld (ship + SHIP_FUEL), hl
        ld ix, ship
        ld hl, input
        xor a                           ; no laser yet
        call ship_update
        call screen_erase
        call draw_stars                 ; again, as erasing may clear them
        call show_keys                  ; before the ship, as text replaces what was there
        ld ix, ship
        call render_ship
        call screen_swap                ; waits for the end of the update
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

draw_stars:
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
        ret

ship:           DEFS SHIP_SIZE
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
        INCLUDE "game/ship.asm"
        INCLUDE "game/bcd.asm"
        INCLUDE "game/tables.asm"

        END start
