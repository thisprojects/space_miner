; What is drawn in each update, as the drawing in js/main.js: the screen the game is on, with
; each object in use. Draws into the drawing screen. Needs the records main.asm defines (ship,
; laser, stats, state, visit and the pools) and the platform and game modules it calls.

; Draws the screen the game is on. A screen of words is drawn once for each of the two buffers;
; the playfield is cleared whenever the screen changes.
draw_screen:
        PROC
        LOCAL same, words, covered, uncovered, not_build, starry, over, docked, play, done
        ld a, (screen_base)
        rlca
        and 1                           ; which buffer is being drawn: 0 or 1
        ld e, a
        ld d, 0
        ld hl, drawn_state
        add hl, de
        call build_key                  ; the state, and what else makes it draw again
        cp (hl)
        jr z, same
        ld e, (hl)                      ; E = what this buffer showed
        ld (hl), a
        push de
        call screen_clear_playfield
        pop de
        ld a, e
        and 15                          ; its state
        cp STATE_BUILD
        jr z, covered
        cp STATE_MAP
        jr z, covered
        cp STATE_TALLY
        jr nz, uncovered
covered:
        call tally_leave                ; it covered the panel
uncovered:
        ld a, (state + STATE_CURRENT)
        cp STATE_TALLY
        jr nz, words
        call tally_enter
        jr same
words:
        ld a, (state + STATE_CURRENT)
        cp STATE_BUILD
        jr nz, not_build                ; stars would be read as dots among its numbers
        call build_enter
        jr same
not_build:
        cp STATE_MAP
        jr nz, starry
        call map_enter
        jr same
starry:
        call draw_stars
        ld a, (state + STATE_CURRENT)
        cp STATE_TITLE
        jr nz, over
        ld a, (state + STATE_CURSOR)
        cp TITLE_ENTRY
        jp z, password_entry_words      ; typing a password has other words
        jp render_title
over:
        cp STATE_OVER
        jr nz, docked
        ld a, (held + HELD_FLAG)
        jp render_game_over
docked:
        cp STATE_MENU
        jr nz, same
        jp mothership_screen
same:
        ld a, (state + STATE_CURRENT)
        cp STATE_PLAYING
        jr z, play
        cp STATE_RETURNING
        jr z, play
        cp STATE_TALLY
        jp z, tally_numbers
        cp STATE_BUILD
        jp z, build_values
        cp STATE_TITLE
        jp z, password_title_values     ; the arrow, or the letters being typed
        cp STATE_OVER
        jp z, render_over_cursor
        cp STATE_MENU
        ret nz
        ld a, (state + STATE_CURSOR)    ; the arrow moves, so it is drawn every update
        jp render_menu_cursor
play:
        ENDP
        call screen_erase
        call draw_stars                 ; again, as erasing may clear them
        call draw_turrets
        call draw_asteroids
        call draw_ore
        ld ix, ship
        bit 0, (ix + SHIP_FLAGS)
        call nz, render_ship
        ld hl, explosions               ; a ring showing takes the place of the target's ring
        ld b, MAX_EXPLOSIONS
        ld c, EXPLOSION_SIZE
        call pool_active_count
        ld ix, laser
        or a
        jr nz, cross_only
        ld a, (ship + SHIP_FLAGS)
        and FLAG_ACTIVE
        jr z, target_done
        call fleet_blast
        call render_target
        jr target_done
cross_only:
        ld a, (ship + SHIP_FLAGS)
        and FLAG_ACTIVE
        call nz, render_target_cross
target_done:
        call draw_rockets
        call draw_enemy_rockets
        call draw_explosions
        ld ix, debris
        jp render_debris

; Each piece of ore in use.
draw_ore:
        ld hl, ore
        ld b, MAX_ORE
next_ore:
        bit 0, (hl)
        jr z, no_ore
        push hl
        push bc
        push hl
        pop ix
        call render_ore
        pop bc
        pop hl
no_ore:
        ld de, ORE_SIZE
        add hl, de
        djnz next_ore
        ret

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

; Each asteroid in use.
draw_asteroids:
        ld hl, asteroids
        ld b, MAX_ASTEROIDS
next_asteroid:
        bit 0, (hl)
        jr z, no_asteroid
        push hl
        push bc
        push hl
        pop ix
        call render_asteroid
        pop bc
        pop hl
no_asteroid:
        ld de, AST_SIZE
        add hl, de
        djnz next_asteroid
        ret

; Each ring in use.
draw_explosions:
        ld hl, explosions
        ld b, MAX_EXPLOSIONS
next_ring:
        bit 0, (hl)
        jr z, no_ring
        push hl
        push bc
        push hl
        pop ix
        call render_explosion
        pop bc
        pop hl
no_ring:
        ld de, EXPLOSION_SIZE
        add hl, de
        djnz next_ring
        ret

; Each rocket in use.
draw_rockets:
        ld hl, rockets
        ld b, MAX_ROCKETS
next_rocket:
        bit 0, (hl)
        jr z, no_rocket
        push hl
        push bc
        push hl
        pop ix
        call render_rocket
        pop bc
        pop hl
no_rocket:
        ld de, ROCKET_SIZE
        add hl, de
        djnz next_rocket
        ret

; Each turret in use: two records, looked at first.
draw_turrets:
        IF MAX_TURRETS != 2
        .ERROR the check below looks at two records
        ENDIF
        ld a, (turrets)                 ; nearly always none
        ld hl, turrets + TURRET_SIZE
        or (hl)
        ret z
        ld a, (turrets)
        and FLAG_ACTIVE
        jr z, second_turret
        ld ix, turrets
        call render_turret
second_turret:
        ld a, (turrets + TURRET_SIZE)
        and FLAG_ACTIVE
        ret z
        ld ix, turrets + TURRET_SIZE
        jp render_turret

; Each enemy rocket in use.
draw_enemy_rockets:
        IF MAX_ENEMY_ROCKETS != 2
        .ERROR the check below looks at two records
        ENDIF
        ld a, (enemy_rockets)           ; nearly always none
        ld hl, enemy_rockets + ENEMY_ROCKET_SIZE
        or (hl)
        ret z
        ld hl, enemy_rockets
        ld b, MAX_ENEMY_ROCKETS
next_enemy:
        bit 0, (hl)
        jr z, no_enemy
        push hl
        push bc
        push hl
        pop ix
        call render_enemy_rocket
        pop bc
        pop hl
no_enemy:
        ld de, ENEMY_ROCKET_SIZE
        add hl, de
        djnz next_enemy
        ret

drawn_state:    DEFS 2                  ; the state each buffer last drew
stars:                                  ; x, y
        DEFB 12, 6, 200, 14, 90, 30, 150, 50, 30, 100, 230, 120, 110, 140, 60, 155
STAR_COUNT      EQU 8
