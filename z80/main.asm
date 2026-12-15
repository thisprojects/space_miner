; Space Miner for the ZX Spectrum 128. Build with: node tools/build-spectrum.js
;
; So far: a title screen; Space starts a game. Fly the ship (W, A and D) among drifting asteroids
; that come in waves, with the status panel below. Thrust uses fuel. L switches the targeting
; laser, and W A S D then move its mark while the ship drifts. Space fires a rocket at the mark.
; A rocket goes off at the first asteroid and breaks what is within its blast. Broken quarters
; drop ore that drifts and fades, and you collect it by flying into it. Flying into an asteroid,
; or into your own blast, wears down the hull, costs one of each ore and flashes the ship. Four
; hits destroy it, then GAME OVER shows, and Space returns to the title.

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
        ld hl, stats
        call stats_reset                ; for the panel to start from
        call panel_reset                ; colours and labels, into both screens
        ld hl, random
        ld de, 1234
        call random_seed
        call game_start                 ; a game waits behind the title
        ld hl, state
        ld b, STATE_SIZE
clear_state:
        ld (hl), 0                      ; STATE_TITLE
        inc hl
        djnz clear_state
        ld a, 0xFF
        ld (drawn_state), a             ; so that the first update draws its screen
        ld (drawn_state + 1), a

; One update: read, update, erase, draw, swap.
frame:
        ld hl, input
        call input_read
        ld a, (screen_ticks)            ; the seed for a new game: when Space was pressed
        ld c, a
        ld a, r
        ld b, a
        call game_update
        call draw_screen
        ld hl, stats
        ld de, cargo
        call panel_update
        call screen_swap                ; waits for the end of the update
        jp frame

; Draws the screen the game is on. A screen of words is drawn once for each of the two buffers;
; the playfield is cleared whenever the screen changes.
draw_screen:
        PROC
        LOCAL same, words, over, docked, play, done
        ld a, (screen_base)
        rlca
        and 1                           ; which buffer is being drawn: 0 or 1
        ld e, a
        ld d, 0
        ld hl, drawn_state
        add hl, de
        ld a, (state + STATE_CURRENT)
        cp (hl)
        jr z, same
        ld (hl), a
        call screen_clear_playfield
        call draw_stars
        ld a, (state + STATE_CURRENT)
        cp STATE_TITLE
        jr nz, over
        jp render_title
over:
        cp STATE_OVER
        jr nz, docked
        jp render_game_over
docked:
        cp STATE_MENU
        jr nz, same
        ld hl, stats                    ; the words of the mothership screen
        call level_complete
        ld a, 0
        rla                             ; 1 if the level is complete
        ld hl, visit
        jp render_mothership
same:
        ld a, (state + STATE_CURRENT)
        cp STATE_PLAYING
        jr z, play
        cp STATE_RETURNING
        jr z, play
        cp STATE_MENU
        ret nz
        ld a, (state + STATE_CURSOR)    ; the arrow moves, so it is drawn every update
        jp render_menu_cursor
play:
        ENDP
        call screen_erase
        call draw_stars                 ; again, as erasing may clear them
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
        call nz, render_target
        jr target_done
cross_only:
        ld a, (ship + SHIP_FLAGS)
        and FLAG_ACTIVE
        call nz, render_target_cross
target_done:
        call draw_rockets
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

asteroids:      DEFS MAX_ASTEROIDS * AST_SIZE
random:         DEFS 2
ship:           DEFS SHIP_SIZE
laser:          DEFS LASER_SIZE
debris:         DEFS DEBRIS_SIZE
rockets:        DEFS MAX_ROCKETS * ROCKET_SIZE
explosions:     DEFS MAX_EXPLOSIONS * EXPLOSION_SIZE
ore:            DEFS MAX_ORE * ORE_SIZE
input:          DEFS INPUT_SIZE
stats:          DEFS STATS_SIZE
state:          DEFS STATE_SIZE
cargo:          DEFS CARGO_SIZE
visit:          DEFS 4                  ; at the mothership: the bonus paid, and what it paid
drawn_state:    DEFS 2                  ; the state each buffer last drew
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
        INCLUDE "game/waves.asm"
        INCLUDE "game/state.asm"
        INCLUDE "game/mothership.asm"
        INCLUDE "game/menu.asm"
        INCLUDE "game/pool.asm"
        INCLUDE "game/random.asm"
        INCLUDE "game/motion.asm"
        INCLUDE "game/ship.asm"
        INCLUDE "game/asteroid.asm"
        INCLUDE "game/collision.asm"
        INCLUDE "game/laser.asm"
        INCLUDE "game/ore.asm"
        INCLUDE "game/rocket.asm"
        INCLUDE "game/debris.asm"
        INCLUDE "game/damage.asm"
        INCLUDE "game/explosion.asm"
        INCLUDE "game/stats.asm"
        INCLUDE "game/game.asm"
        INCLUDE "game/bcd.asm"
        INCLUDE "game/tables.asm"

        END start
