; The zone map's cursor, as js/game/map.js: W, A, S and D move along the lines of two rows of
; three zones. Needs constants.asm, structs.asm and input.asm.

        IN_SLOW_RAM

; DE = the input, IY = the buildings, which hold the cursor. One update. Returns carry set when
; its zone is picked. Changes AF, C and HL.
map_update:
        PROC
        LOCAL not_left, not_right, not_up, not_down
        ld hl, INPUT_PRESSED
        add hl, de
        ld c, (hl)                      ; what was pressed
        ld a, (iy + BUILD_CURSOR)
        bit 2, c                        ; ACTION_LEFT
        jr z, not_left
        or a
        jr z, not_left
        cp MAP_ACROSS
        jr z, not_left
        dec a
not_left:
        bit 3, c                        ; ACTION_RIGHT
        jr z, not_right
        cp MAP_ACROSS - 1
        jr z, not_right
        cp ZONES - 1
        jr z, not_right
        inc a
not_right:
        bit 0, c                        ; ACTION_UP
        jr z, not_up
        cp MAP_ACROSS
        jr c, not_up
        sub MAP_ACROSS
not_up:
        bit 1, c                        ; ACTION_DOWN
        jr z, not_down
        cp MAP_ACROSS
        jr nc, not_down
        add a, MAP_ACROSS
not_down:
        ld (iy + BUILD_CURSOR), a
        ld a, c
        and ACTION_FIRE
        ret z                           ; with no carry
        scf
        ret
        ENDP
        IN_FAST_RAM
