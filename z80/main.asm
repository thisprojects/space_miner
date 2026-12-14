; Space Miner for the ZX Spectrum 128. Build with: node tools/build-spectrum.js
;
; So far: fly the ship (W, A and D) among the stars, with the status panel below. Thrust
; uses fuel. There is nothing yet to mine or to crash into.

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
        ld hl, stats
        call stats_reset
        call panel_reset                ; colours and labels, into both screens

; One update: read, update, erase, draw, swap.
frame:
        ld hl, input
        call input_read
        ld ix, ship
        ld hl, input
        xor a                           ; no laser yet
        call ship_update
        ld ix, ship
        ld hl, stats
        call game_show_ship
        call screen_erase
        call draw_stars                 ; again, as erasing may clear them
        ld ix, ship
        bit 0, (ix + SHIP_FLAGS)
        call nz, render_ship
        ld hl, stats
        ld de, cargo
        call panel_update
        call screen_swap                ; waits for the end of the update
        jr frame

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
input:          DEFS INPUT_SIZE
stats:          DEFS STATS_SIZE
cargo:          DEFS CARGO_SIZE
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
        INCLUDE "game/stats.asm"
        INCLUDE "game/game.asm"
        INCLUDE "game/bcd.asm"
        INCLUDE "game/tables.asm"

        END start
