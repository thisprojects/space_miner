; The whole game, as js/game/game.js. Only game_show_ship is ported so far.
; Needs structs.asm and ship.asm.

; IX = the ship, HL = the stats: copies what the panel shows of the ship. Changes AF, BC,
; DE and HL.
game_show_ship:
        ld bc, STATS_FUEL
        add hl, bc
        push hl
        call ship_fuel_bar
        pop hl
        ld (hl), a
        inc hl                          ; STATS_HULL follows
        ld a, (ix + SHIP_HULL)
        ld (hl), a
        ret
