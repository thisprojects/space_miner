; A new group of asteroids comes in from the edges each time the screen is clear, as
; js/game/waves.js.
; Needs constants.asm, structs.asm, tables.asm, pool.asm, random.asm, motion.asm, collision.asm,
; asteroid.asm, level.asm and tough.asm, and the program defines `tough` and `zone`.

; DE = a signed speed, A = steps. Returns DE with a quarter of the speed added for each step.
; Changes AF, B, C and HL.
waves_faster:
        PROC
        LOCAL next
        or a
        ret z
        ld c, a
        push de
        ld b, 2
        call motion_shift_down          ; DE = the quarter
        pop hl
next:
        add hl, de
        dec c
        jr nz, next
        ex de, hl
        ret
        ENDP

; HL = the pool of asteroids, DE = the random generator, IX = the ship, A = the speed steps.
; One asteroid centred on the left (also the right) or top (also the bottom) edge, and not too
; near the ship. IX is kept. Changes AF, BC, DE and HL.
waves_enter:
        PROC
        LOCAL top, place, away, drift, drift2, finish, clear, soft
        ld (waves_pool), hl
        ld (waves_random), de
        ld (waves_steps), a
        push ix
        ex de, hl
        call random_next16              ; E = the position along the edge, bit 0 of D = which edge
        ld a, d
        and 1
        ld (waves_side), a
        jr z, top
        ld a, e                         ; down the left edge
        cp PLAYFIELD_HEIGHT
        jr c, drift
        sub PLAYFIELD_HEIGHT
drift:
        ld c, a
        ld b, 0
        jr place
top:
        ld b, e                         ; along the top edge
        ld c, 0
place:
        ld d, b
        ld e, c
        ld b, (ix + SHIP_X + 1)
        ld c, (ix + SHIP_Y + 1)
        ld h, WAVE_SAFE_DISTANCE
        call collision_near
        ld b, d                         ; the place again
        ld c, e
        jr nc, clear
        ld a, (waves_side)              ; too near the ship: go half way round, along the same edge
        or a
        jr z, away
        ld a, c
        add a, PLAYFIELD_HEIGHT / 2
        cp PLAYFIELD_HEIGHT
        jr c, drift2
        sub PLAYFIELD_HEIGHT
drift2:
        ld c, a
        jr clear
away:
        ld a, b
        add a, 128
        ld b, a
clear:
        ld hl, (waves_pool)
        ld de, (waves_random)
        call asteroid_spawn
        jr c, finish
        ld a, (waves_hard)              ; a tough wave: every asteroid of it is
        or a
        jr z, soft
        set 1, (ix + AST_FLAGS)         ; FLAG_TOUGH
soft:
        ld e, (ix + AST_DX)
        ld d, (ix + AST_DX + 1)
        ld a, (waves_steps)
        call waves_faster
        ld (ix + AST_DX), e
        ld (ix + AST_DX + 1), d
        ld e, (ix + AST_DY)
        ld d, (ix + AST_DY + 1)
        ld a, (waves_steps)
        call waves_faster
        ld (ix + AST_DY), e
        ld (ix + AST_DY + 1), d
finish:
        pop ix
        ret
        ENDP

; HL = the pool of asteroids, DE = the random generator, BC = the stats, IX = the ship. A wave of
; the size and speed the level calls for. Changes AF, BC, DE and HL.
waves_spawn:
        PROC
        LOCAL next, soft, whole
        ld a, (tough + TOUGH_ARMED)     ; with the tough wave armed or out, all of this wave is tough
        ld (waves_hard), a
        ld (waves_pool_all), hl
        ld (waves_random_all), de
        ld (waves_stats), bc
        ld h, b
        ld l, c
        call level_wave_size
        ld d, a
        ld a, (zone + ZONE_TURRETS)     ; two turrets and their rockets are enough for a smaller wave
        cp MAX_TURRETS
        jr nz, whole
        ld hl, (waves_stats)
        ld bc, STATS_TURRETS
        add hl, bc
        ld a, (hl)
        or a
        jr z, whole
        ld a, d
        cp TURRET_WAVE_MOST + 1
        jr c, whole
        ld d, TURRET_WAVE_MOST
whole:
        ld a, d
        ld (waves_left), a
        ld hl, (waves_stats)
        call level_speed_steps
        ld (waves_speed), a
next:
        ld hl, (waves_pool_all)
        ld de, (waves_random_all)
        ld a, (waves_speed)
        call waves_enter
        ld a, (waves_left)
        dec a
        ld (waves_left), a
        jr nz, next
        ld a, (waves_hard)
        or a
        ret z
        ld a, TOUGH_OUT                 ; and the tough wave is out
        ld (tough + TOUGH_ARMED), a
        ret
        ENDP

; HL = the state, DE = the pool of asteroids, BC = the stats, IX = the ship, IY = the random
; generator. Sends the next wave once there has been no asteroid for WAVE_DELAY updates.
; Changes AF, BC, DE and HL.
waves_update:
        PROC
        LOCAL clear, wait
        ld (waves_state), hl
        ld (waves_pool_u), de
        ld (waves_stats_u), bc
        ld (waves_random_u), iy
        ex de, hl
        ld b, MAX_ASTEROIDS
        ld c, AST_SIZE
        call pool_active_count
        ld hl, (waves_state)
        ld de, STATE_WAVE
        add hl, de
        or a
        jr z, clear
        ld (hl), 0
        ret
clear:
        ld a, (hl)
        inc a
        ld b, a
        ld a, (zone + ZONE_DELAY)       ; the zone's wait
        ld c, a
        ld a, b
        cp c
        jr c, wait
        ld (hl), 0
        ld a, (tough + TOUGH_ARMED)     ; a tough wave was cleared: normal asteroids again
        cp TOUGH_OUT
        call z, tough_restart
        ld hl, (waves_pool_u)
        ld de, (waves_random_u)
        ld bc, (waves_stats_u)
        jp waves_spawn
wait:
        ld (hl), a
        ret
        ENDP

waves_hard:         DEFB 0              ; not 0 while a tough wave is being sent
waves_pool:         DEFW 0
waves_random:       DEFW 0
waves_steps:        DEFB 0
waves_side:         DEFB 0
waves_pool_all:     DEFW 0
waves_random_all:   DEFW 0
waves_stats:        DEFW 0
waves_left:         DEFB 0
waves_speed:        DEFB 0
waves_state:        DEFW 0
waves_pool_u:       DEFW 0
waves_stats_u:      DEFW 0
waves_random_u:     DEFW 0
