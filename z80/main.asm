; Space Miner for the ZX Spectrum 128. Build with: node tools/build-spectrum.js
;
; For now this only shows that the program loads and runs: a black screen with four
; coloured stripes in the panel, as in the browser test pattern.

        INCLUDE "game/constants.asm"

CODE_START      EQU 0x8000              ; bank 2, not contended
STACK_TOP       EQU 0xC000              ; grows down, below the paged area

SCREEN_BITMAP   EQU 0x4000
BITMAP_BYTES    EQU 6144
SCREEN_ATTRS    EQU 0x5800
ATTR_BYTES      EQU 768
PANEL_ATTRS     EQU SCREEN_ATTRS + PLAYFIELD_HEIGHT * 4   ; 32 bytes per 8 rows

WHITE_ON_BLACK  EQU 0x07

        ORG CODE_START

start:
        di
        ld sp, STACK_TOP
        xor a
        out (0xFE), a                   ; black border

        ld hl, SCREEN_BITMAP            ; clear the bitmap
        ld de, SCREEN_BITMAP + 1
        ld bc, BITMAP_BYTES - 1
        ld (hl), 0
        ldir

        ld hl, SCREEN_ATTRS             ; white on black everywhere
        ld de, SCREEN_ATTRS + 1
        ld bc, ATTR_BYTES - 1
        ld (hl), WHITE_ON_BLACK
        ldir

        ld hl, PANEL_ATTRS              ; four rows of coloured paper
        ld de, stripes
        ld c, 4
stripe_row:
        ld a, (de)
        inc de
        ld b, 32
stripe_cell:
        ld (hl), a
        inc hl
        djnz stripe_cell
        dec c
        jr nz, stripe_row

        im 1
        ei
wait:
        halt
        jr wait

stripes:
        DEFB 2 * 8, 4 * 8, 5 * 8, 6 * 8 ; red, green, cyan, yellow paper

        INCLUDE "game/tables.asm"

        END start
