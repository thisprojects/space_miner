; Turns what has just happened into sound effects, as js/game/events.js. It compares the
; game's records with how they were at the last update (the `heard` record) and asks the
; effects player for a sound, so no game code has to know about sound.
; Needs constants.asm, structs.asm, effects.asm, level.asm, and the records that game.asm
; names, with `sound` (the effects record), `heard` and EFFECT_TABLE as well.

; Every record as at the start: nothing has happened yet. Changes AF, BC and HL.
events_reset:
        PROC
        LOCAL clear
        ld hl, heard
        ld b, HEARD_SIZE
        xor a
clear:
        ld (hl), a
        inc hl
        djnz clear
        ret
        ENDP

; One update, after the game's own. Changes AF, BC, DE, HL and IX.
events_update:
        PROC
        LOCAL moved, quiet, no_engine, no_fuel, no_hull, steady_events, no_launch, no_boom
        LOCAL no_hit, no_pickup, no_tick, no_cursor, cursor_moved, menu, no_buy, not_steady
        LOCAL no_complete, finish, still, not_playing
        ld a, (state + STATE_CURRENT)
        ld (ev_now), a
        ld hl, heard + HEARD_STATE
        ld c, 0
        cp (hl)
        jr nz, moved
        inc c
moved:
        ld a, c
        ld (ev_steady), a               ; 1 if the screen is the same as at the last update
        ld hl, rockets
        ld de, ROCKET_SIZE
        ld b, MAX_ROCKETS
        call events_count
        ld (ev_rockets), a
        ld hl, explosions
        ld de, EXPLOSION_SIZE
        ld b, MAX_EXPLOSIONS
        call events_count
        ld (ev_explosions), a
        ld a, (ev_now)
        dec a
        cp 2                            ; PLAYING or RETURNING
        jp nc, not_playing
        ld a, (ship + SHIP_FLAGS)
        and FLAG_ACTIVE | FLAG_THRUSTING
        cp FLAG_ACTIVE | FLAG_THRUSTING
        jr nz, no_engine
        ld a, EFFECT_ENGINE
        call events_ask
no_engine:
        ld a, (ship + SHIP_FLAGS)
        and FLAG_ACTIVE
        jr z, quiet                     ; a wrecked ship has no warnings
        ld a, (stats + STATS_FUEL)
        cp FUEL_LOW_BAR
        jr nc, no_fuel
        ld a, EFFECT_LOW_FUEL
        call events_ask
no_fuel:
        ld a, (ship + SHIP_HULL)
        cp HULL_LOW_BAR
        jr nc, no_hull
        ld a, EFFECT_LOW_HULL
        call events_ask
no_hull:
quiet:
        ld a, (ev_steady)
        or a
        jp z, finish
        ld a, (ev_rockets)
        ld hl, heard + HEARD_ROCKETS
        cp (hl)
        jr z, no_launch
        jr c, no_launch
        ld a, EFFECT_LAUNCH
        call events_ask
no_launch:
        ld a, (ev_explosions)
        ld hl, heard + HEARD_EXPLOSIONS
        cp (hl)
        jr z, no_boom
        jr c, no_boom
        ld a, EFFECT_EXPLOSION
        call events_ask
no_boom:
        ld a, (ship + SHIP_HULL)
        ld hl, heard + HEARD_HULL
        cp (hl)
        jr nc, no_hit                   ; not lower
        ld a, EFFECT_HIT
        call events_ask
        jr no_pickup                    ; a hurt ship loses ore, which is not a pickup
no_hit:
        jr nz, no_pickup                ; the hull went up
        ld hl, cargo
        ld de, heard + HEARD_CARGO
        ld b, CARGO_SIZE
        call events_same
        jr z, no_pickup
        ld a, EFFECT_PICKUP
        call events_ask
no_pickup:
        ld a, (ev_now)
        cp STATE_RETURNING
        jr nz, no_tick
        ld a, (stats + STATS_COUNTDOWN)
        ld hl, heard + HEARD_COUNTDOWN
        cp (hl)
        jr z, no_tick
        ld a, EFFECT_COUNTDOWN
        call events_ask
no_tick:
        ld a, (laser + LASER_FLAGS)
        and FLAG_LASER_ON
        jr z, no_cursor
        ld a, (laser + LASER_X)
        ld hl, heard + HEARD_LASER_X
        cp (hl)
        jr nz, cursor_moved
        ld a, (laser + LASER_Y)
        inc hl
        cp (hl)
        jr z, no_cursor
cursor_moved:
        ld a, EFFECT_CURSOR
        call events_ask
no_cursor:
        jr finish
not_playing:
        ld a, (ev_now)
        cp STATE_MENU
        jr nz, finish
        ld a, (ev_steady)
        or a
        jr z, not_steady
        ld hl, stats + STATS_CREDITS    ; on this screen the credits change only by buying
        ld de, heard + HEARD_CREDITS
        ld b, 3
        call events_same
        jr z, finish
        ld a, EFFECT_BUY
        call events_ask
        jr finish
not_steady:
        ld a, (heard + HEARD_STATE)
        cp STATE_RETURNING
        jr nz, finish
        ld hl, stats
        call level_complete
        jr nc, finish
        ld a, EFFECT_LEVEL_COMPLETE
        call events_ask
finish:
        ld a, (ev_now)
        ld (heard + HEARD_STATE), a
        ld a, (ship + SHIP_HULL)
        ld (heard + HEARD_HULL), a
        ld a, (ev_rockets)
        ld (heard + HEARD_ROCKETS), a
        ld a, (ev_explosions)
        ld (heard + HEARD_EXPLOSIONS), a
        ld a, (stats + STATS_COUNTDOWN)
        ld (heard + HEARD_COUNTDOWN), a
        ld a, (laser + LASER_X)
        ld (heard + HEARD_LASER_X), a
        ld a, (laser + LASER_Y)
        ld (heard + HEARD_LASER_Y), a
        ld hl, stats + STATS_CREDITS
        ld de, heard + HEARD_CREDITS
        ld bc, 3
        ldir
        ld hl, cargo
        ld de, heard + HEARD_CARGO
        ld bc, CARGO_SIZE
        ldir
        ret
        ENDP

; A = an effect number. Asks for it. Changes AF, BC, DE, HL and IX.
events_ask:
        ld hl, sound
        ld de, EFFECT_TABLE
        jp effects_request

; HL = a pool, DE = the size of a record, B = how many records. Returns in A how many are
; in use. Changes AF, BC and HL.
events_count:
        PROC
        LOCAL next, skip
        ld c, 0
next:
        ld a, (hl)
        and FLAG_ACTIVE
        jr z, skip
        inc c
skip:
        add hl, de
        djnz next
        ld a, c
        ret
        ENDP

; HL and DE = two runs of B bytes. Returns zero set if they are the same. Changes AF, B, DE
; and HL.
events_same:
        PROC
        LOCAL next
next:
        ld a, (de)
        cp (hl)
        ret nz
        inc hl
        inc de
        djnz next
        ret                             ; zero is set by the last compare
        ENDP

ev_now:         DEFB 0                  ; scratch for events_update
ev_steady:      DEFB 0
ev_rockets:     DEFB 0
ev_explosions:  DEFB 0
