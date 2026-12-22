; Turns what has just happened into sound effects, as js/game/events.js. It compares the
; game's records with how they were at the last update (the `heard` record) and asks the
; effects player for a sound, so no game code has to know about sound.
; Needs constants.asm, structs.asm, effects.asm, level.asm, and the records that game.asm
; names, with `sound` (the effects record), `heard` and EFFECT_TABLE as well.

        IN_SLOW_RAM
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
        IN_FAST_RAM

; What the ship and the asteroids did that has a sound of its own: the Tank's plough breaking a
; quarter, the asteroids turning tough, and a blast over a tough one.
; Changes AF, BC, DE and HL.
events_marks:
        PROC
        LOCAL no_plough, no_alert
        ld a, (fleet + FLEET_PLOUGHED)
        and 1
        jr z, no_plough
        ld a, EFFECT_PLOUGH
        call events_ask
no_plough:
        ld a, (tough + TOUGH_ALERT)
        or a
        jr z, no_alert
        ld a, EFFECT_TOUGH
        call events_ask
no_alert:
        ld a, (tough + TOUGH_PLINK)
        or a
        ret z
        ld a, EFFECT_PLINK
        jp events_ask
        ENDP

; One update, after the game's own. Changes AF, BC, DE, HL and IX.
events_update:
        PROC
        LOCAL moved, no_engine, no_fuel, levels, no_launch, no_shot, no_boom
        LOCAL no_hit, no_pickup, no_tick, laser_off, ask_laser, no_laser, not_steady
        LOCAL finish, not_playing, not_build, mothership, docked, not_menu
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
        ld hl, enemy_rockets
        ld de, ENEMY_ROCKET_SIZE
        ld b, MAX_ENEMY_ROCKETS
        call events_count
        ld (ev_enemy), a
        ld hl, explosions
        ld de, EXPLOSION_SIZE
        ld b, MAX_EXPLOSIONS
        call events_count
        ld (ev_explosions), a
        ld c, 0                         ; C = which of fuel and hull are low
        ld a, (ev_now)
        dec a
        cp 2                            ; PLAYING or RETURNING
        jr nc, levels
        ld a, (ship + SHIP_FLAGS)
        and FLAG_ACTIVE
        jr z, levels                    ; a wrecked ship has no warnings
        ld a, (stats + STATS_FUEL)
        cp FUEL_LOW_BAR
        jr nc, no_fuel
        set 0, c                        ; FLASH_FUEL
no_fuel:
        ld a, (ship + SHIP_HULL)
        cp HULL_LOW_BAR
        jr nc, levels
        set 1, c                        ; FLASH_HULL
levels:
        call events_warn
        ld a, (ev_now)
        dec a
        cp 2
        jp nc, not_playing
        ld a, (ship + SHIP_FLAGS)
        and FLAG_ACTIVE | FLAG_THRUSTING
        cp FLAG_ACTIVE | FLAG_THRUSTING
        jr nz, no_engine
        ld a, EFFECT_ENGINE
        call events_ask
no_engine:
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
        ld a, (ev_enemy)
        ld hl, heard + HEARD_ENEMY_ROCKETS
        cp (hl)
        jr z, no_shot
        jr c, no_shot
        ld a, EFFECT_TURRET_FIRE
        call events_ask
no_shot:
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
        call events_marks
        jr no_pickup                    ; a hurt ship loses ore, which is not a pickup
no_hit:
        push af
        call events_marks
        pop af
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
        ld hl, heard + HEARD_LASER
        cp (hl)
        jr z, no_laser
        or a
        jr z, laser_off
        ld a, EFFECT_LASER_ON
        jr ask_laser
laser_off:
        ld a, EFFECT_LASER_OFF
ask_laser:
        call events_ask
no_laser:
        jp finish
not_playing:
        ld a, (ev_now)
        cp STATE_BUILD
        jr nz, not_build
        ld a, (buildings + BUILD_BUILT)
        or a
        jr z, finish
        ld a, EFFECT_BUY
        call events_ask
        ld a, (buildings + BUILD_BUILT)
        cp 3
        jr z, victory                   ; 3: the building completed the last zone
        cp 2
        jr nz, finish                   ; 2: the building completed its zone
        ld a, EFFECT_FANFARE
        call events_ask
        jr finish
victory:
        ld a, EFFECT_VICTORY
        call events_ask
        jr finish
not_build:
        cp STATE_TALLY
        jr nz, mothership
        ld a, (tally + TALLY_LOT)
        or a
        jr z, finish
        ld a, EFFECT_COIN
        call events_ask
        jr finish
mothership:
        cp STATE_MENU
        jr nz, not_menu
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
        jr z, docked
        cp STATE_TALLY
        jr nz, finish
docked:
        ld hl, stats
        call level_complete
        jr nc, finish
        ld a, EFFECT_LEVEL_COMPLETE
        call events_ask
        jr finish
not_menu:
        cp STATE_MAP
        jr nz, finish
        ld a, (ev_steady)
        or a
        jr z, finish
        ld a, (buildings + BUILD_CURSOR)        ; a ping when the frame moves to another zone
        ld hl, heard + HEARD_CURSOR
        cp (hl)
        jr z, finish
        ld a, EFFECT_PING
        call events_ask
finish:
        ld a, (ev_now)
        ld (heard + HEARD_STATE), a
        ld a, (ship + SHIP_HULL)
        ld (heard + HEARD_HULL), a
        ld a, (ev_rockets)
        ld (heard + HEARD_ROCKETS), a
        ld a, (ev_enemy)
        ld (heard + HEARD_ENEMY_ROCKETS), a
        ld a, (ev_explosions)
        ld (heard + HEARD_EXPLOSIONS), a
        ld a, (stats + STATS_COUNTDOWN)
        ld (heard + HEARD_COUNTDOWN), a
        ld a, (laser + LASER_FLAGS)
        and FLAG_LASER_ON
        ld (heard + HEARD_LASER), a
        ld a, (buildings + BUILD_CURSOR)
        ld (heard + HEARD_CURSOR), a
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

; C = which of fuel and hull are low (FLASH_*). A warning at once, then one every
; WARNING_PERIOD updates while either stays low, and the low bars flash red for WARNING_FLASH
; updates after it. Changes AF, BC, DE, HL and IX.
events_warn:
        PROC
        LOCAL running_low, sound, flash, store
        ld b, 0                         ; B = the bars to show red
        ld a, c
        or a
        jr nz, running_low
        ld (heard + HEARD_WARN_TIMER), a
        jr store
running_low:
        ld a, (heard + HEARD_WARN_TIMER)
        or a
        jr z, sound
        dec a
        ld (heard + HEARD_WARN_TIMER), a
        jr z, sound
        ld a, (heard + HEARD_LOW)
        cpl
        and c                           ; newly low: the second of the two
        jr z, flash
sound:
        ld a, WARNING_PERIOD
        ld (heard + HEARD_WARN_TIMER), a
        push bc
        ld a, EFFECT_WARNING
        call events_ask
        pop bc
flash:
        ld a, (heard + HEARD_WARN_TIMER)
        sub WARNING_PERIOD - WARNING_FLASH
        jr c, store
        jr z, store
        dec a
        and 8                           ; on and off every 8 updates
        jr z, store
        ld b, c
store:
        ld a, b
        ld (heard + HEARD_FLASH), a
        ld a, c
        ld (heard + HEARD_LOW), a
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
ev_enemy:       DEFB 0
ev_explosions:  DEFB 0
