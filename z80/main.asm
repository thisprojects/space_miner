; Space Miner for the ZX Spectrum 128. Build with: node tools/build-spectrum.js
;
; So far: a title screen; Space starts a game. Fly the ship (W, A and D) among drifting asteroids
; that come in waves, with the status panel below. Thrust uses fuel. L switches the targeting
; laser, and W A S D then move its mark while the ship drifts. Space fires a rocket at the mark.
; A rocket goes off at the first asteroid and breaks what is within its blast. Broken quarters
; drop ore that drifts and fades, and you collect it by flying into it. Flying into an asteroid,
; or into your own blast, wears down the hull, costs one of each ore and flashes the ship. Four
; hits destroy it, then GAME OVER shows, and Space returns to the title.

        INCLUDE "memory.asm"
        INCLUDE "game/constants.asm"
        INCLUDE "game/structs.asm"
        INCLUDE "game/input.asm"
        INCLUDE "banks.asm"

CODE_START      EQU 0x8000              ; bank 2, not contended
STACK_TOP       EQU 0xC000              ; grows down, below the paged area

        ORG CODE_START

; Start-up, once: in the slow block, where the loader enters.
        IN_SLOW_RAM
start:
        di
        ld sp, STACK_TOP
        call screen_init
        call input_init
        ld hl, sound
        call effects_reset
        call events_reset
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
        jp frame
        IN_FAST_RAM

; One update: read, update, erase, draw, swap.
frame:
        ld hl, input
        call input_read
        ld a, (screen_ticks)            ; the seed for a new game: when Space was pressed
        ld c, a
        ld a, r
        ld b, a
        call game_update
        call events_update
        ld hl, sound
        ld de, EFFECT_TABLE
        call effects_update
        ld a, (state + STATE_CURRENT)
        or a                            ; STATE_TITLE: the music has the chip
        jr z, sounded
        xor a
        ld (music + MUS_ON), a          ; so that the tune starts again next time
        ld hl, sound + SND_REGS
        call sound_flush
sounded:
        call draw_screen
        ld a, (state + STATE_CURRENT)
        cp STATE_TALLY                  ; the countdown, the building screen and the map cover the panel
        jr z, no_panel
        cp STATE_BUILD
        jr z, no_panel
        cp STATE_MAP
        jr z, no_panel
        ld a, (heard + HEARD_FLASH)
        ld c, a
        ld hl, stats
        ld de, cargo
        call panel_update
no_panel:
        ld a, (state + STATE_CURRENT)
        or a
        call z, music_frames
        call screen_swap                ; waits for the end of the update
        jp frame

        IN_SLOW_RAM
; The title music's two frames of one update: now, and after the next frame interrupt.
music_frames:
        call music_frame
        halt
music_frame:
        ld hl, music
        ld de, TITLE_TUNE
        call music_tick
        ld hl, music + MUS_REGS
        jp sound_flush
music:          DEFS MUS_SIZE           ; the title tune: where it is, and its AY registers
        IN_FAST_RAM

asteroids:      DEFS MAX_ASTEROIDS * AST_SIZE
random:         DEFS 2
ship:           DEFS SHIP_SIZE
laser:          DEFS LASER_SIZE
debris:         DEFS DEBRIS_SIZE
rockets:        DEFS MAX_ROCKETS * ROCKET_SIZE
enemy_rockets:  DEFS MAX_ENEMY_ROCKETS * ENEMY_ROCKET_SIZE
turrets:        DEFS MAX_TURRETS * TURRET_SIZE
explosions:     DEFS MAX_EXPLOSIONS * EXPLOSION_SIZE
ore:            DEFS MAX_ORE * ORE_SIZE
input:          DEFS INPUT_SIZE
stats:          DEFS STATS_SIZE
state:          DEFS STATE_SIZE
cargo:          DEFS CARGO_SIZE
visit:          DEFS 4                  ; at the mothership: the bonus paid, and what it paid
tally:          DEFS TALLY_SIZE         ; the ore countdown
buildings:      DEFS BUILD_SIZE         ; what is built in each zone, and the ore stock
fleet:          DEFS FLEET_SIZE         ; the ships owned, the one flown and its figures
tough:          DEFS TOUGH_SIZE         ; the tough asteroids' cycle
zone:           DEFS ZONE_SIZE          ; the figures of the zone played, and the level reached in each
heard:          DEFS HEARD_SIZE         ; what the sound events saw at the last update
password:       DEFS PASS_SIZE          ; the letters typed on the title, or shown on the code page
sound:          DEFS SND_SIZE           ; the effects now playing, and the AY registers they set
        INCLUDE "platform/screen.asm"
        INCLUDE "platform/draw.asm"
        INCLUDE "platform/line.asm"
        INCLUDE "platform/render.asm"
        INCLUDE "platform/sound.asm"
        INCLUDE "platform/input.asm"
        INCLUDE "platform/text.asm"
        INCLUDE "platform/font.asm"
        INCLUDE "platform/panel.asm"
        INCLUDE "platform/tally.asm"
        INCLUDE "platform/map.asm"
        INCLUDE "platform/build.asm"
        INCLUDE "platform/shop.asm"
        INCLUDE "platform/zonescreen.asm"
        INCLUDE "platform/victory.asm"
        INCLUDE "game/buildings.asm"
        INCLUDE "game/readout.asm"
        INCLUDE "game/shop.asm"
        INCLUDE "game/password.asm"
        INCLUDE "platform/password.asm"
        INCLUDE "game/map.asm"
        INCLUDE "game/tally.asm"
        INCLUDE "game/level.asm"
        INCLUDE "game/tough.asm"
        INCLUDE "game/waves.asm"
        INCLUDE "game/state.asm"
        INCLUDE "game/mothership.asm"
        INCLUDE "game/menu.asm"
        INCLUDE "game/pool.asm"
        INCLUDE "game/random.asm"
        INCLUDE "game/motion.asm"
        INCLUDE "game/ship.asm"
        INCLUDE "game/shiptype.asm"
        INCLUDE "game/zone.asm"
        INCLUDE "game/asteroid.asm"
        INCLUDE "game/collision.asm"
        INCLUDE "game/laser.asm"
        INCLUDE "game/ore.asm"
        INCLUDE "game/rocket.asm"
        INCLUDE "game/debris.asm"
        INCLUDE "game/damage.asm"
        INCLUDE "platform/bank.asm"     ; the stubs for what runs in a bank (banks/)
        BANK_ENTRY enemyrocket_update_all, 0, ENEMYROCKET_UPDATE_ALL_AT
        BANK_ENTRY turret_collide_all, 0, TURRET_COLLIDE_ALL_AT
        BANK_ENTRY turret_blast_all, 0, TURRET_BLAST_ALL_AT
        BANK_ENTRY turret_update_all, 0, TURRET_UPDATE_ALL_AT
        INCLUDE "game/explosion.asm"
        INCLUDE "game/effects.asm"
        INCLUDE "game/events.asm"
        INCLUDE "game/music.asm"
        INCLUDE "game/tune.asm"
        INCLUDE "game/stats.asm"
        INCLUDE "game/game.asm"
        INCLUDE "game/bcd.asm"
        INCLUDE "game/tables.asm"
        IN_HIGH_RAM
        INCLUDE "game/ship-tables.asm"
        INCLUDE "game/picture-tables.asm"
        IN_FAST_RAM

        IF in_section
        .ERROR a section was left open
        ENDIF
SLOW_END        EQU slow_at
FAST_END        EQU $
HIGH_END        EQU high_at

        END start
