; The whole game, as js/game/game.js. The records are the ones main.asm defines: ship, laser,
; stats, cargo, debris, state, input, random, visit and the pools of asteroids, rockets,
; explosions and ore.
; Needs all the game modules, and constants.asm, structs.asm, input.asm.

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

        IN_SLOW_RAM
; Puts everything back as it is at the start of a new game. Changes AF, BC, DE, HL and IX.
game_start:
        ld ix, ship
        call ship_reset
        call fleet_reset
        ld hl, stats
        call stats_reset
        ld hl, cargo
        call cargo_clear
        ld iy, buildings
        call buildings_reset
        call tough_reset
        call zone_reset
        call game_arm_rockets
        jp game_clear_space
        IN_FAST_RAM

; A fresh sky with a wave in it, and nothing in flight. Changes AF, BC, DE, HL and IX.
game_clear_space:
        PROC
        LOCAL zero
        ld hl, laser
        ld b, LASER_SIZE
        xor a
zero:
        ld (hl), a
        inc hl
        djnz zero
        ld hl, asteroids
        ld b, MAX_ASTEROIDS
        ld c, AST_SIZE
        call pool_clear
        ld hl, rockets
        ld b, MAX_ROCKETS
        ld c, ROCKET_SIZE
        call pool_clear
        ld hl, enemy_rockets
        ld b, MAX_ENEMY_ROCKETS
        ld c, ENEMY_ROCKET_SIZE
        call pool_clear
        ld hl, turrets
        ld b, MAX_TURRETS
        ld c, TURRET_SIZE
        call pool_clear
        ld hl, explosions
        ld b, MAX_EXPLOSIONS
        ld c, EXPLOSION_SIZE
        call pool_clear
        ld hl, ore
        ld b, MAX_ORE
        ld c, ORE_SIZE
        call pool_clear
        ld hl, debris
        call pool_free
        ld ix, ship
        ld hl, asteroids
        ld de, random
        ld bc, stats
        call waves_spawn
        ld ix, ship
        ld hl, stats
        jp game_show_ship
        ENDP

; BC = a seed for a new game, from the frame count when the player starts. One update of
; whichever screen the game is on. Changes AF, BC, DE, HL and IX.
game_update:
        PROC
        LOCAL playing, returning, menu, begin, tallying
        ld a, (state + STATE_CURRENT)
        cp STATE_PLAYING
        jr z, playing
        cp STATE_RETURNING
        jr z, returning
        cp STATE_MENU
        jp z, menu
        cp STATE_TALLY
        jp z, tallying
        cp STATE_BUILD
        jp z, game_building
        cp STATE_MAP
        jp z, game_map
        cp STATE_TITLE
        jr z, begin
        jp game_over                    ; game over
begin:
        jp game_title
playing:
        xor a
        call game_play
        bit 0, (ix + SHIP_FLAGS)
        jp z, game_wreck
        ld a, (input + INPUT_PRESSED)
        and ACTION_MOTHERSHIP
        ret z
        jp game_start_return
returning:
        ld a, 1
        call game_play                  ; the controls do nothing, but the ship can still be hurt
        bit 0, (ix + SHIP_FLAGS)
        jp z, game_wreck
        jp game_count_down
menu:
        ld hl, state
        ld de, input
        ld bc, stats
        ld ix, ship
        ld iy, buildings
        call menu_update
        jp c, game_launch               ; launch was picked
        call game_menu_picked
        ld ix, ship                     ; what was bought shows in the panel
        ld hl, stats
        jp game_show_ship
tallying:
        ld hl, tally
        ld de, input
        call tally_update
        ret nc
        ld hl, state
        ld a, STATE_MENU
        jp state_change
        ENDP

        IN_SLOW_RAM
; Space on the menu's BUILD or SHIPS line opens the building screen, on its page of buildings or of
; ships, and on its TRAVEL line the map. Changes AF, BC, DE and HL.
game_menu_picked:
        PROC
        LOCAL travel, ships, open, code
        ld a, (input + INPUT_PRESSED)
        and ACTION_FIRE
        ret z
        ld a, (state + STATE_CURSOR)
        cp MENU_TRAVEL
        jr z, travel
        cp MENU_CODE
        jr z, code
        cp MENU_SHIPS
        jr z, ships
        cp MENU_BUILD
        ret nz
        ld hl, buildings
        ld a, (buildings + BUILD_ZONE)
        call buildings_locked
        ret nz
        xor a                           ; the buildings, with the arrow on the first
        ld (buildings + BUILD_PAGE), a
        jr open
ships:
        ld a, 1
        ld (buildings + BUILD_PAGE), a
        ld a, (fleet + FLEET_SHIP)      ; the arrow on the ship flown
open:
        push af
        ld hl, state
        ld a, STATE_BUILD
        call state_change
        pop af
        ld (state + STATE_CURSOR), a
        ret
code:
        call password_encode
        ld hl, state
        ld a, STATE_BUILD
        call state_change
        ld a, PAGE_CODE
        ld (buildings + BUILD_PAGE), a
        ret
travel:
        xor a
        ld (buildings + BUILD_PAGE), a
        inc a
        ld (buildings + BUILD_TRAVEL), a
        ld a, (buildings + BUILD_ZONE)
        ld (buildings + BUILD_CURSOR), a ; on the zone the player is in
        ld hl, state
        ld a, STATE_MAP
        jp state_change
        ENDP

; BC = a seed. One update of the title: NEW GAME or PASSWORD, and the typing of a password, which tries it
; on Space. Changes AF, BC, DE, HL, IX and IY.
game_title:
        PROC
        LOCAL no_up, no_down, typing, giving_up, refused
        ld a, (state + STATE_CURSOR)
        cp TITLE_ENTRY
        jr z, typing
        ld e, a
        ld a, (input + INPUT_PRESSED)
        ld d, a
        bit 0, d                        ; ACTION_UP
        jr z, no_up
        xor a
        ld (state + STATE_CURSOR), a
no_up:
        bit 1, d                        ; ACTION_DOWN
        jr z, no_down
        ld a, TITLE_PASSWORD
        ld (state + STATE_CURSOR), a
no_down:
        bit 4, d                        ; ACTION_FIRE
        ret z
        ld a, e
        cp TITLE_PASSWORD
        jr nz, new_game
        call password_recall            ; filled with the latest password, if there is one
        ld a, TITLE_ENTRY
        ld (state + STATE_CURSOR), a
        ret
new_game:
        ld hl, random                   ; the one thing the browser does differently
        ld d, b
        ld e, c
        call random_seed
        call game_start                 ; which leaves the map's cursor on zone 0
        ld hl, state
        ld a, STATE_MAP
        jp state_change
typing:
        push bc
        call password_entry
        pop bc
        cp 2
        jr z, giving_up
        cp 1
        ret nz
        ld hl, random
        ld d, b
        ld e, c
        call random_seed
        call game_start
        call password_decode
        jr nc, refused
        call password_hold              ; an accepted code is the latest
; The map, with its cursor on the zone of the game just restored.
game_resume:
        xor a
        ld (buildings + BUILD_PAGE), a
        ld (buildings + BUILD_TRAVEL), a
        ld a, (buildings + BUILD_ZONE)
        ld (buildings + BUILD_CURSOR), a
        ld hl, state
        ld a, STATE_MAP
        jp state_change
refused:
        call game_start                 ; nothing of the refused code is kept
        ld a, 1
        ld (password + PASS_BAD), a
        ret
giving_up:
        ld a, TITLE_PASSWORD
        ld (state + STATE_CURSOR), a
        ret
        ENDP

; BC = a seed. One update of the game over screen: with a password held, CONTINUE restores it and TITLE goes back to the
; title; otherwise Space goes to the title. Changes AF, BC, DE, HL, IX and IY.
game_over:
        PROC
        LOCAL no_up, no_down, plain, title, refused
        ld a, (input + INPUT_PRESSED)
        ld d, a
        ld a, (held + HELD_FLAG)
        or a
        jr z, plain
        ld a, (state + STATE_CURSOR)
        bit 0, d                        ; ACTION_UP
        jr z, no_up
        ld a, OVER_CONTINUE
no_up:
        bit 1, d                        ; ACTION_DOWN
        jr z, no_down
        ld a, OVER_TITLE
no_down:
        ld (state + STATE_CURSOR), a
        bit 4, d                        ; ACTION_FIRE
        ret z
        or a
        jr nz, title                    ; OVER_TITLE
        ld hl, random                   ; the seed, as the title's password path takes it
        ld d, b
        ld e, c
        call random_seed
        call game_start
        call password_recall
        call password_decode
        jr nc, refused
        jr game_resume
refused:
        call game_start                 ; nothing of a refused code is kept
        jr title
plain:
        bit 4, d
        ret z
title:
        ld hl, state
        ld a, STATE_TITLE
        call state_change
        xor a                           ; NEW GAME is chosen
        ld (state + STATE_CURSOR), a
        ret
        ENDP

; One update of the map. A zone picked becomes the zone played and its screen shows (BUILD_PAGE 2);
; Space on that screen moves on: back to the mothership, or into a new game. Changes AF, BC, DE, HL,
; IX and IY.
game_map:
        PROC
        LOCAL zone_screen, begin, picked
        ld iy, buildings
        ld a, (iy + BUILD_PAGE)
        cp PAGE_ZONE
        jr z, zone_screen
        ld de, input
        call map_update
        ret nc
        ld a, (iy + BUILD_TRAVEL)       ; travelling to another zone starts a fresh level there
        or a
        jr z, picked
        ld a, (iy + BUILD_CURSOR)
        cp (iy + BUILD_ZONE)
        call nz, game_enter_zone        ; keeps IY
picked:
        ld a, (iy + BUILD_CURSOR)
        ld (iy + BUILD_ZONE), a
        ld (iy + BUILD_PAGE), PAGE_ZONE
        ret
zone_screen:
        ld a, (input + INPUT_PRESSED)
        and ACTION_FIRE
        ret z
        ld (iy + BUILD_PAGE), 0
        ld a, (iy + BUILD_TRAVEL)
        or a
        jr z, begin
        ld hl, state
        ld a, STATE_MENU
        call state_change
        ld a, MENU_TRAVEL
        ld (state + STATE_CURSOR), a
        ret
begin:
        ld a, (buildings + BUILD_ZONE)
        call game_enter_zone
        call game_arm_rockets
        ld hl, state
        ld a, STATE_PLAYING
        jp state_change
        ENDP

; A = a zone number. Enters it at a new level: its figures and the level reached there, what that level
; asks for, normal asteroids and its turrets. Changes AF, BC, DE, HL and IX. IY is kept.
game_enter_zone:
        ld (buildings + BUILD_ZONE), a
        push iy
        ld hl, stats
        call zone_enter
        ld hl, stats
        ld de, random
        call level_start
        call tough_reset                ; a level starts with normal asteroids
        pop iy
        ld a, 1                         ; and on into game_arm_turrets, for a new level
; A = 1 for a new level, 0 for a launch partway through one. Sets how many turrets are still to come,
; and when: a new level of TURRET_LEVEL (TURRET_LEVEL_LATE in the late zones) or higher has the zone's. Changes AF, B and HL.
game_arm_turrets:
        PROC
        LOCAL kept, store, none, goal, first
        or a
        jr z, kept
        ld a, (buildings + BUILD_ZONE)
        cp TURRET_ARMOURED_ZONE
        ld a, TURRET_LEVEL
        jr c, first
        ld a, TURRET_LEVEL_LATE
first:
        ld b, a                         ; the first level with turrets in this zone
        ld a, (stats + STATS_LEVEL)
        cp b
        ld a, 0
        jr c, store
        ld a, (zone + ZONE_TURRETS)
store:
        ld (stats + STATS_TURRETS), a
        or a
        jr z, goal                      ; none to destroy
        ld a, (buildings + BUILD_ZONE)
        cp TURRET_ARMOURED_ZONE
        ld a, 0
        jr c, goal
        inc a
goal:
        ld (stats + STATS_GOAL), a
kept:
        ld a, (stats + STATS_TURRETS)
        or a
        jr z, none
        ld a, TURRET_ARRIVAL
none:
        ld (stats + STATS_TURRET_WAIT), a
        ret
        ENDP

; One update of the building screen, and back to the mothership from it. Changes AF, BC, DE,
; HL and IY.
game_building:
        PROC
        LOCAL ships, back, code, win
        ld hl, state
        ld de, input
        ld iy, buildings
        ld a, (iy + BUILD_PAGE)
        cp PAGE_CODE
        jr z, code
        cp PAGE_WIN
        jr z, win
        or a
        jr nz, ships
        call buildings_update
        ld c, MENU_BUILD
        jr back
win:
        ld a, (input + INPUT_PRESSED)   ; the victory page: Space goes back to the buildings
        and ACTION_FIRE
        ret z
        ld (iy + BUILD_PAGE), 0
        ret
code:
        ld a, (input + INPUT_PRESSED)   ; only Space leaves
        and ACTION_FIRE
        ret z
        ld c, MENU_CODE
        scf
        jr back
ships:
        call shop_update
        ld c, MENU_SHIPS
back:
        ret nc
        push bc
        ld hl, state
        ld a, STATE_MENU
        call state_change
        pop bc
        ld a, c
        ld (state + STATE_CURSOR), a
        ret
        ENDP
        IN_FAST_RAM

; M was pressed: the countdown to the mothership begins. Changes AF, BC, DE and HL.
game_start_return:
        ld a, RETURN_SECONDS
        ld (stats + STATS_COUNTDOWN), a
        ld hl, state
        ld a, STATE_RETURNING
        call state_change
        xor a
        ld (state + STATE_TICKS), a
        ret

; One update of the countdown: a second is UPDATE_HZ of them, and at zero the ship docks.
; Changes AF, BC, DE, HL and IX.
game_count_down:
        PROC
        LOCAL store
        ld a, (state + STATE_TICKS)
        inc a
        ld b, a
        cp UPDATE_HZ
        jr nz, store
        xor a
store:
        ld (state + STATE_TICKS), a
        ld a, b
        cp UPDATE_HZ
        ret nz
        ld a, (stats + STATS_COUNTDOWN)
        dec a
        ld (stats + STATS_COUNTDOWN), a
        ret nz
        jp game_dock                    ; which is in the slow block, so cannot just follow
        ENDP

        IN_SLOW_RAM
; Delivers, and opens the ore countdown, or with nothing aboard the mothership screen. visit keeps what the screen shows: whether the
; bonus was paid, then what the delivery earned as 6 digits. Changes AF, BC, DE, HL and IX.
game_dock:
        PROC
        LOCAL open, earned
        ld hl, tally
        ld de, cargo
        call tally_start
        ld a, 0
        rla
        ld (game_counting), a           ; 1 if there is ore to count
        ld hl, stats + STATS_CREDITS
        ld de, game_before
        ld bc, 3
        ldir
        ld iy, buildings
        ld de, cargo
        call buildings_add_stock
        ld hl, stats
        ld de, cargo
        call mothership_deliver_cargo
        ld a, 0
        rla                             ; the carry: 1 if the bonus was paid
        ld (visit), a
        ld a, (stats + STATS_GOAL)      ; a level with turrets finished opens BUILD in the zone
        or a
        jr z, earned
        ld hl, stats
        call level_complete
        ld hl, buildings
        ld a, (buildings + BUILD_ZONE)
        call c, buildings_beat
earned:
        ld hl, stats + STATS_CREDITS
        ld de, visit + 1
        ld bc, 3
        ldir
        ld hl, visit + 1
        ld de, game_before
        call bcd_subtract               ; what it earned
        ld ix, ship
        call mothership_free_fuel
        ld ix, ship
        ld hl, stats
        call game_show_ship
        ld c, STATE_MENU
        ld a, (game_counting)
        or a
        jr z, open
        ld a, (visit)                   ; whether the bonus was paid
        or a
        ld hl, tally
        call nz, tally_bonus
        ld c, STATE_TALLY
open:
        ld hl, state
        ld a, c
        call state_change
        ld a, MENU_LAUNCH
        ld (state + STATE_CURSOR), a    ; the arrow starts on launch
        ret
        ENDP
        IN_FAST_RAM

        IN_SLOW_RAM
; The munitions factory's notches, for the levels built in all, go to the ship's rocket (each row
; of MUNITIONS_STEPS is 3 bytes: speed, range, blast). Changes AF, BC, DE, HL and IY.
game_arm_rockets:
        ld iy, buildings
        ld a, BUILD_FACTORY
        call buildings_total
        ld c, a
        add a, a
        add a, c                        ; 3 bytes for each level
        ld e, a
        ld d, 0
        ld hl, MUNITIONS_STEPS
        add hl, de
        ld de, fleet + FLEET_BONUS_SPEED
        ld bc, 3
        ldir
        ret

; Leaves the mothership, for the next level if this one is done. Changes AF, BC, DE, HL and IX.
game_launch:
        PROC
        LOCAL same
        call password_encode            ; what the ship flies out with is the latest password
        call password_hold
        ld hl, stats
        call level_complete
        jr nc, same
        ld hl, stats
        ld de, random
        call level_next
        ld a, (buildings + BUILD_ZONE)
        ld hl, stats
        call zone_save
        call tough_reset
        ld a, 1
        call game_arm_turrets
same:
        xor a
        call game_arm_turrets
        call game_arm_rockets
        ld ix, ship
        call ship_relaunch
        call game_clear_space
        ld hl, state
        ld a, STATE_PLAYING
        jp state_change
        ENDP
        IN_FAST_RAM

; The destroyed ship is shown for a while, then the game is over. Changes AF, BC, DE, HL.
game_wreck:
        xor a
        ld (stats + STATS_COUNTDOWN), a
        ld hl, state
        ld a, GAME_OVER_DELAY
        call state_wait
        ret nc
        ld hl, state
        ld a, STATE_OVER
        call state_change
        xor a                           ; CONTINUE, if there is one, is chosen
        ld (state + STATE_CURSOR), a
        ret

; A = 1 while returning: the controls do nothing, but the ship drifts on and can still be
; hurt. One update of flying and mining. Returns IX = the ship. Changes AF, BC, DE and HL.
game_play:
        PROC
        LOCAL no_crash, no_fire, shown, unlocked, no_enemies, no_ram, no_turrets, arrived, counted
        ld (game_locked), a
        ld a, (ship + SHIP_FLAGS)
        and FLAG_ACTIVE
        ld (game_alive), a
        ld a, (game_locked)
        or a
        jr nz, unlocked
        ld ix, laser
        ld hl, input
        ld de, ship
        call laser_update
unlocked:
        ld ix, ship
        ld hl, input
        ld a, (laser + LASER_FLAGS)
        and FLAG_LASER_ON               ; with the laser on, or locked, the ship only drifts
        ld hl, game_locked
        or (hl)
        ld hl, input
        call ship_update
        ld a, (buildings + BUILD_ZONE)
        call tough_update
        ld hl, asteroids
        call asteroid_update_all
        ld hl, debris
        call debris_update
        ld ix, ship
        ld hl, asteroids
        ld de, cargo
        ld bc, ore
        ld iy, random
        call damage_collide_ship        ; flying into an asteroid breaks a quarter and hurts
        jr nc, no_crash
        ld hl, debris                   ; and throws pieces off the ship
        ld ix, ship
        ld b, (ix + SHIP_X + 1)
        ld c, (ix + SHIP_Y + 1)
        call debris_start
no_crash:
        call game_any_turret
        jr z, no_ram
        ld hl, turrets
        ld ix, ship
        ld de, cargo
        call turret_collide_all         ; flying into a turret hurts
        jr nc, no_ram
        ld hl, debris
        ld ix, ship
        ld b, (ix + SHIP_X + 1)
        ld c, (ix + SHIP_Y + 1)
        call debris_start
no_ram:
        ld a, (game_locked)
        or a
        jr nz, no_fire
        ld a, (input + INPUT_PRESSED)
        and ACTION_FIRE
        jr z, no_fire
        call fleet_range                ; A = how far its rocket flies
        ld hl, rockets
        ld ix, ship
        ld de, laser
        call rocket_launch
no_fire:
        call fleet_rings
        ld hl, explosions
        call explosion_update_all
        ld hl, ore
        call ore_update_all
        ld hl, ore
        ld ix, ship
        ld de, cargo
        call ore_collect                ; flying into ore picks it up
        ld hl, turrets
        ld (rocket_turret_pool), hl
        call fleet_speed                ; A = pixels a rocket moves in an update
        ld hl, rockets
        ld de, asteroids
        ld bc, ore
        call rocket_update_all
        call fleet_blast                ; A = the blast size
        ld hl, rockets
        ld de, asteroids
        ld bc, ore
        ld ix, random
        call rocket_blast_all           ; breaks what each rocket that went off reaches
        call fleet_blast
        ld ix, ship
        ld hl, rockets
        ld de, cargo
        call damage_blast_ship          ; and hurts the ship if it is in the blast
        IF MAX_ENEMY_ROCKETS != 2
        .ERROR the check below looks at two records
        ENDIF
        ld a, (enemy_rockets)           ; nearly always none: a free record's first byte is 0
        ld hl, enemy_rockets + ENEMY_ROCKET_SIZE
        or (hl)
        jr z, no_enemies
        ld hl, enemy_rockets
        ld ix, ship
        ld de, asteroids
        ld bc, cargo
        call enemyrocket_update_all     ; a turret's rockets steer for the ship
no_enemies:
        ld hl, state
        ld de, asteroids
        ld bc, stats
        ld ix, ship
        ld iy, random
        call waves_update               ; a new wave once the sky has been clear a while
        ld hl, explosions
        ld de, rockets
        call explosion_start
        ld hl, stats + STATS_TURRET_WAIT
        ld a, (hl)
        or a
        jr z, arrived
        dec (hl)
        jr nz, arrived
        ld a, (stats + STATS_TURRETS)
        ld b, a
        ld a, (buildings + BUILD_ZONE)
        ld ix, zone
        ld de, random
        ld hl, turrets
        call turret_arrive_all
arrived:
        call game_any_turret
        jr z, no_turrets
        call fleet_blast
        ld hl, turrets
        ld de, rockets
        ld bc, explosions
        call turret_blast_all           ; each rocket that went off on one, or near, takes a hit
        ld c, a                         ; how many were destroyed
        ld hl, stats + STATS_TURRETS
        ld a, (hl)
        sub c
        jr nc, counted
        xor a
counted:
        ld (hl), a
        ld hl, turrets
        ld ix, ship
        ld de, enemy_rockets
        ld bc, random
        call turret_update_all          ; and those left fire
no_turrets:
        ld ix, ship
        ld a, (game_alive)
        or a
        jr z, shown
        bit 0, (ix + SHIP_FLAGS)
        jr nz, shown
        ld hl, explosions               ; the ship was destroyed in this update
        ld b, (ix + SHIP_X + 1)
        ld c, (ix + SHIP_Y + 1)
        call explosion_at
shown:
        ld ix, ship
        ld hl, stats
        call game_show_ship
        ld ix, ship
        ret
        ENDP

; Returns Z set if there is no turret, as is nearly always so: the calls into bank 0 are not made.
; Changes AF, DE and HL.
game_any_turret:
        ld a, (turrets)
        ld hl, turrets + TURRET_SIZE
        or (hl)
        ret

game_alive:     DEFB 0
game_locked:    DEFB 0
game_before:    DEFS 3                  ; the credits before a delivery
game_counting:  DEFB 0                  ; game_dock: whether the countdown shows
