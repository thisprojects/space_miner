; The choices on the mothership screen: W and S move between them and Space picks one, as
; js/game/menu.js.
; Needs constants.asm, structs.asm, input.asm and mothership.asm.

        IN_SLOW_RAM

MENU_FUEL           EQU 0
MENU_REPAIR         EQU 1
MENU_LAUNCH         EQU 2

; HL = the state, DE = the input, BC = the stats, IX = the ship. One update of the menu. Returns
; carry set when launch is picked. Changes AF, BC, DE and HL.
menu_update:
        PROC
        LOCAL not_up, not_down, stay, fuel, repair, launch
        ld (menu_cursor_at), hl
        ld (menu_stats), bc
        ld hl, INPUT_PRESSED
        add hl, de
        ld c, (hl)                      ; what was pressed
        ld hl, (menu_cursor_at)
        ld de, STATE_CURSOR
        add hl, de
        ld (menu_cursor_at), hl
        ld a, (hl)
        bit 0, c                        ; ACTION_UP
        jr z, not_up
        cp MENU_FUEL
        jr z, not_up
        dec a
not_up:
        bit 1, c                        ; ACTION_DOWN
        jr z, not_down
        cp MENU_LAUNCH
        jr z, not_down
        inc a
not_down:
        ld (hl), a
        bit 4, c                        ; ACTION_FIRE
        jr z, stay
        cp MENU_FUEL
        jr z, fuel
        cp MENU_REPAIR
        jr z, repair
        scf                             ; launch
        ret
fuel:
        ld hl, (menu_stats)
        call mothership_buy_fuel
        or a
        ret
repair:
        ld hl, (menu_stats)
        call mothership_buy_repair
stay:
        or a
        ret
        ENDP

menu_cursor_at: DEFW 0
menu_stats:     DEFW 0
        IN_FAST_RAM
