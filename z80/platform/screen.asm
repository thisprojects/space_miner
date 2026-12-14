; The two Spectrum screens: bank 5 at 0x4000 and bank 7, kept paged in at 0xC000.
; One is shown while the other is drawn into. Needs game/constants.asm.

PAGE_PORT       EQU 0x7FFD
SHOW_BANK_5     EQU 0x17                ; bank 7 at 0xC000, 48K ROM, screen 5 shown
SHOW_SCREEN_7   EQU 0x08                ; add this bit to show bank 7
BOTH_BASES      EQU 0x80                ; flips a screen base between the two
PANEL_OFFSET    EQU 0x1800 + PLAYFIELD_HEIGHT * 4   ; first panel attribute
FRAMES_PER_UPDATE EQU 2

; Interrupt mode 2: whatever the bus holds, the vector read from the table is 0xBBBB.
IM2_TABLE       EQU 0xBD00              ; 257 bytes
IM2_BYTE        EQU 0xBB
IM2_JUMP        EQU 0xBBBB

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
        ei
        ret
        ENDP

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

screen_masks:
        DEFB 0x80, 0x40, 0x20, 0x10, 0x08, 0x04, 0x02, 0x01

screen_port:    DEFB 0                  ; last value written to PAGE_PORT
screen_base:    DEFB 0                  ; high byte of the drawing screen: 0x40 or 0xC0
screen_ticks:   DEFB 0                  ; frames since start, wraps
screen_swapped: DEFB 0                  ; screen_ticks at the last swap
screen_rows:    DEFS PLAYFIELD_HEIGHT * 2
