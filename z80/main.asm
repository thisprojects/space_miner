; Space Miner for the ZX Spectrum 128. Build with: node tools/build-spectrum.js
;
; So far: fly the ship (W, A and D) among drifting asteroids, with the status panel below. Thrust
; uses fuel. L switches the targeting laser, and W A S D then move its mark while the ship
; drifts. Space fires a rocket at the mark. A rocket goes off at the first asteroid and breaks
; what is within its blast. Broken quarters drop ore that drifts and fades, and you collect it
; by flying into it. Flying into an asteroid, or into your own blast, wears down the hull, costs
; one of each ore and flashes the ship. Four hits destroy it.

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
        ld ix, ship
        call ship_reset
        ld hl, stats
        call stats_reset
        ld hl, stats + STATS_REQUIRED   ; 10 of each, until levels set it
        ld b, ORE_TYPES
set_required:
        ld (hl), 0x10
        inc hl
        ld (hl), 0
        inc hl
        djnz set_required
        call panel_reset                ; colours and labels, into both screens
        ld hl, random
        ld de, 1234
        call random_seed
        ld hl, start_places
        ld a, 3
spawn_next:
        push af
        ld b, (hl)
        inc hl
        ld c, (hl)
        inc hl
        push hl
        ld hl, asteroids
        ld de, random
        call asteroid_spawn
        pop hl
        pop af
        dec a
        jr nz, spawn_next

; One update: read, update, erase, draw, swap.
frame:
        ld hl, input
        call input_read
        ld ix, laser
        ld hl, input
        ld de, ship
        call laser_update
        ld ix, ship
        ld hl, input
        ld a, (laser + LASER_FLAGS)
        and FLAG_LASER_ON               ; with the laser on, the ship only drifts
        call ship_update
        ld hl, asteroids
        call asteroid_update_all
        ld hl, debris
        call debris_update
        ld ix, ship
        ld hl, asteroids
        ld de, cargo
        call damage_collide_ship        ; flying into an asteroid breaks a quarter and hurts
        jr nc, no_crash
        ld hl, debris                   ; and throws pieces off the ship
        ld ix, ship
        ld b, (ix + SHIP_X + 1)
        ld c, (ix + SHIP_Y + 1)
        call debris_start
no_crash:
        ld a, (input + INPUT_PRESSED)
        and ACTION_FIRE
        jr z, no_fire
        ld hl, rockets
        ld ix, ship
        ld de, laser
        call rocket_launch
no_fire:
        ld hl, explosions
        call explosion_update_all
        ld hl, ore
        call ore_update_all
        ld hl, ore
        ld ix, ship
        ld de, cargo
        call ore_collect                ; flying into ore picks it up
        ld hl, rockets
        ld de, asteroids
        ld bc, ore
        call rocket_update_all
        ld hl, rockets
        ld de, asteroids
        ld bc, ore
        ld ix, random
        call rocket_blast_all           ; breaks what each rocket that went off reaches
        ld ix, ship
        ld hl, rockets
        ld de, cargo
        call damage_blast_ship          ; and hurts the ship if it is in the blast
        ld hl, explosions
        ld de, rockets
        call explosion_start
        ld ix, ship
        ld hl, stats
        call game_show_ship
        call screen_erase
        call draw_stars                 ; again, as erasing may clear them
        call draw_asteroids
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
        call render_target
        jr target_done
cross_only:
        call render_target_cross
target_done:
        call draw_rockets
        call draw_explosions
        ld ix, debris
        call render_debris
        ld hl, stats
        ld de, cargo
        call panel_update
        call screen_swap                ; waits for the end of the update
        jp frame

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

start_places:   DEFB 30, 30, 220, 40, 60, 130      ; x, y of the first three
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
cargo:          DEFS CARGO_SIZE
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
