; Record layouts: offsets and flags, the same names as js/game/structs.js.
; tests/z80-structs.test.js checks that every one matches.
; 16-bit values are stored low byte first.

REC_FLAGS           EQU 0       ; the first byte of every pooled record
FLAG_ACTIVE         EQU 0x01

; Every moving record starts with these, so one routine can move any of them.
MOVE_X              EQU 1       ; 8.8 fixed
MOVE_Y              EQU 3       ; 8.8 fixed, 0 to just under PLAYFIELD_HEIGHT
MOVE_DX             EQU 5       ; signed 8.8
MOVE_DY             EQU 7       ; signed 8.8

; An asteroid
AST_FLAGS           EQU REC_FLAGS
AST_X               EQU MOVE_X
AST_Y               EQU MOVE_Y
AST_DX              EQU MOVE_DX
AST_DY              EQU MOVE_DY
AST_ANGLE           EQU 9       ; 0-31
AST_SPIN_STEP       EQU 10      ; added to the angle: 1, or 31 to turn the other way
AST_SPIN_PERIOD     EQU 11      ; updates between rotation steps
AST_SPIN_TIMER      EQU 12      ; updates left until the next step
AST_MASK            EQU 13      ; bits 0-3: the quarter at that position is present
AST_OUTLINES        EQU 14      ; 2 bits for each position: which outline it uses
AST_SIZE            EQU 16

; The ship
SHIP_FLAGS          EQU REC_FLAGS
SHIP_X              EQU 1
SHIP_Y              EQU 3
SHIP_DX             EQU 5
SHIP_DY             EQU 7
SHIP_ANGLE          EQU 9       ; 0-31
SHIP_FUEL           EQU 10      ; 16 bits, 0 to FUEL_MAX
SHIP_HULL           EQU 12      ; 0 to HULL_MAX
SHIP_SAFE           EQU 13      ; updates until it can collide again
SHIP_TURN           EQU 14      ; quarter steps of turning not yet made (0-3)
SHIP_BURN           EQU 15      ; halves of fuel not yet burned (0-1)
SHIP_SIZE           EQU 16

; The fleet: the ships owned, the one flown and its figures
FLEET_OWNED         EQU 0       ; a bit for each ship
FLEET_SHIP          EQU 1       ; the ship flown
FLEET_TURN          EQU 2       ; quarter steps of turning an update
FLEET_BURN          EQU 3       ; halves of fuel burned an update of thrust
FLEET_REACH         EQU 4       ; pixels from which ore is picked up
FLEET_THRUST        EQU 5       ; 32 signed bytes, by angle: the thrust along x
FLEET_PLOUGH        EQU 37      ; 1 if the ship has a plough
FLEET_SPEED         EQU 38      ; the ship's rocket: pixels an update
FLEET_RANGE         EQU 39      ; pixels, at most 127
FLEET_BLAST         EQU 40      ; blast size 0 to 3
FLEET_HULL          EQU 41      ; 4 bytes (the last of a type's record): the outline vertices that hurt, by number
FLEET_PLOUGHED      EQU 45      ; bit 0: the plough broke a quarter this update; bit 1: skip the next one's ore
FLEET_BONUS_SPEED   EQU 46      ; the munitions factory's notches, added to those (set on launch)
FLEET_BONUS_RANGE   EQU 47
FLEET_BONUS_BLAST   EQU 48
FLEET_SIZE          EQU 49
FLAG_THRUSTING      EQU 0x02

; The targeting laser
LASER_FLAGS         EQU 0
LASER_X             EQU 1       ; the mark, in whole pixels
LASER_Y             EQU 2
LASER_SIZE          EQU 4
FLAG_LASER_ON       EQU 0x01
FLAG_LASER_MARKED   EQU 0x02

; The effects player: three channels, then the AY registers 0-10 as they should be written.
SND_CHANNELS        EQU 0
SND_REGS            EQU 18
SND_SIZE            EQU 29
CHAN_EFFECT         EQU 0       ; the effect's number + 1, or 0 when the channel is free
CHAN_LEFT           EQU 1       ; updates left to play
CHAN_PERIOD         EQU 2       ; 16 bits: the tone period now
CHAN_VOLUME         EQU 4       ; 0-15
CHAN_FADE           EQU 5       ; updates until the volume next drops
CHAN_SIZE           EQU 6
; One effect in a table
FX_PRIORITY         EQU 0       ; 1-255; higher takes a channel from lower
FX_LENGTH           EQU 1       ; updates, 1-255
FX_PERIOD           EQU 2       ; 16 bits: where the tone starts (0: no tone)
FX_SLOPE            EQU 4       ; signed: added to the period every update
FX_VOLUME           EQU 5       ; where the volume starts, 0-15
FX_FADE             EQU 6       ; updates between drops of 1 in volume (0: it does not fade)
FX_NOISE            EQU 7       ; the noise period, 1-31 (0: no noise), and these two flags
FX_OCTAVE           EQU 0x80    ; an octave up while bit 2 of (updates left - 1) is set
FX_ECHO             EQU 0x20    ; the volume dips by 2, 4, 6 within each run of 4 updates: repeated plucks
FX_GAPS             EQU 0x40    ; silent when the updates left are even: separate beeps
FX_NOISE_PERIOD     EQU 0x1F
FX_SIZE             EQU 8

; What the events module saw at the last update, to tell what has just happened.
HEARD_STATE         EQU 0
HEARD_HULL          EQU 1       ; the ship's
HEARD_ROCKETS       EQU 2       ; how many were in flight
HEARD_EXPLOSIONS    EQU 3       ; how many were showing
HEARD_COUNTDOWN     EQU 4
HEARD_LASER         EQU 5       ; whether the laser was on
HEARD_LOW           EQU 6       ; which of fuel and hull were low (FLASH_*)
HEARD_CREDITS       EQU 7       ; 3 bytes
HEARD_CARGO         EQU 10      ; 8 bytes
HEARD_WARN_TIMER    EQU 18      ; updates until the next warning
HEARD_FLASH         EQU 19      ; which bars the panel shows red now (FLASH_*)
HEARD_CURSOR        EQU 20      ; the zone the map's frame was on
HEARD_ENEMY_ROCKETS EQU 21      ; how many of a turret's rockets were in flight
HEARD_SIZE          EQU 22

; The music player: where it is, three channels, then the AY registers 0-10.
MUS_ON              EQU 0       ; 0: the next tick starts the tune from the beginning
MUS_TICK            EQU 1       ; ticks left in this row
MUS_ORDER           EQU 2       ; the place in the order
MUS_ROWS            EQU 3       ; rows left in the pattern
MUS_CHANNELS        EQU 4
MUS_REGS            EQU 28
MUS_SIZE            EQU 39
MUSC_AT             EQU 0       ; 16 bits: the offset in the tune of the channel's next byte
MUSC_WAIT           EQU 2       ; rows still to wait
MUSC_INSTRUMENT     EQU 3
MUSC_VOLUME         EQU 4       ; of the note playing: 0-15, or 255 to follow the envelope
MUSC_STEP           EQU 5       ; the envelope step, 0-15
MUSC_ACTIVE         EQU 6
MUSC_NEXT_VOLUME    EQU 7       ; for the note to come, 255 if none was given
MUSC_SIZE           EQU 8

; A rocket
ROCKET_FLAGS        EQU REC_FLAGS
ROCKET_X            EQU 1       ; whole pixels
ROCKET_Y            EQU 2
ROCKET_STEP_X       EQU 3       ; signed: -1 or 1
ROCKET_STEP_Y       EQU 4
ROCKET_MAJOR        EQU 5       ; the longer side of the line
ROCKET_MINOR        EQU 6
ROCKET_ERROR        EQU 7
ROCKET_LEFT         EQU 8       ; steps left to the mark
ROCKET_FUEL         EQU 9       ; range left, in half pixels
ROCKET_SIZE         EQU 16
FLAG_STEEP          EQU 0x02
FLAG_EXPLODED       EQU 0x04

; An enemy rocket (a turret's): it steers towards the ship. Position and velocity as ore.
ENEMY_ROCKET_FLAGS  EQU REC_FLAGS
ENEMY_ROCKET_X      EQU MOVE_X
ENEMY_ROCKET_Y      EQU MOVE_Y
ENEMY_ROCKET_DX     EQU MOVE_DX
ENEMY_ROCKET_DY     EQU MOVE_DY
ENEMY_ROCKET_ANGLE  EQU 9       ; 0-31, the way it flies
ENEMY_ROCKET_LEFT   EQU 10      ; updates of life left
ENEMY_ROCKET_WAIT   EQU 11      ; updates until it may turn
ENEMY_ROCKET_SIZE   EQU 16

; A turret. It does not move, so its place is in whole pixels.
TURRET_FLAGS        EQU REC_FLAGS
TURRET_X            EQU 1
TURRET_Y            EQU 2
TURRET_HITS         EQU 3       ; rocket hits left
TURRET_TIMER        EQU 4       ; updates until it may fire
TURRET_BARREL       EQU 5       ; the quarter of the circle the ship is in, 0-3
TURRET_SIGHT        EQU 6       ; it fires at a ship this near, across and down
TURRET_PERIOD       EQU 7       ; updates between shots, at least
TURRET_SIZE         EQU 8
TURRET_ARMOURED     EQU 2       ; in TURRET_FLAGS: only a big enough blast hurts it

; The ring shown where a rocket went off
EXPLOSION_FLAGS     EQU REC_FLAGS
EXPLOSION_X         EQU 1
EXPLOSION_Y         EQU 2
EXPLOSION_AGE       EQU 3
EXPLOSION_SIZE      EQU 8

; A loose piece of ore
ORE_FLAGS           EQU REC_FLAGS
ORE_X               EQU MOVE_X
ORE_Y               EQU MOVE_Y
ORE_DX              EQU MOVE_DX
ORE_DY              EQU MOVE_DY
ORE_TYPE            EQU 9       ; 0-3
ORE_TIMER           EQU 10      ; updates left
ORE_SIZE            EQU 16

; Ore carried: 4 decimal digits in 2 bytes for each type, the low digits first
CARGO_COUNTS        EQU 0
CARGO_SIZE          EQU 8

; What the status panel shows
STATS_CREDITS       EQU 0       ; 6 digits, in 3 bytes
STATS_LEVEL         EQU 3       ; 2 digits
STATS_FUEL          EQU 4       ; 0 to BAR_STEPS
STATS_HULL          EQU 5       ; 0 to BAR_STEPS
STATS_DIFFICULTY    EQU 6
STATS_COUNTDOWN     EQU 7       ; seconds left before docking, or 0
STATS_DELIVERED     EQU 8       ; 4 digits for each ore type
STATS_REQUIRED      EQU 16      ; the same
STATS_TRIPS         EQU 24
STATS_TURRETS       EQU 26      ; turrets of this level still to be destroyed
STATS_TURRET_WAIT   EQU 27      ; updates until they arrive, or 0
STATS_GOAL          EQU 28      ; 1 if this level needs its turrets destroyed to finish
STATS_SIZE          EQU 29

; Which screen of the game is running
STATE_CURRENT       EQU 0
STATE_TIMER         EQU 1
STATE_WAVE          EQU 2
STATE_TICKS         EQU 3
STATE_CURSOR        EQU 4
STATE_SIZE          EQU 5

; The password being typed on the title screen.
PASS_TEXT           EQU 0               ; 16 letters, each 0-31: an index into PASSWORD_LETTERS
PASS_POS            EQU 16              ; the letter under the cursor, 0-15
PASS_BAD            EQU 17              ; 1 once a code was tried and refused
PASS_SIZE           EQU 18
HELD_FLAG           EQU 16      ; the latest password held while the machine is on: 16 letters (as PASS_TEXT), then 1 if there is one
HELD_SIZE           EQU 17

; Pieces thrown off the ship by a collision
DEBRIS_FLAGS        EQU REC_FLAGS
DEBRIS_X            EQU 1
DEBRIS_Y            EQU 2
DEBRIS_AGE          EQU 3
DEBRIS_SIZE         EQU 4

; The ore countdown after a return
TALLY_COUNTS        EQU 0       ; 4 counts still to show, 2 bytes of decimal digits each
TALLY_CREDITS       EQU 8       ; credits counted for each type, 3 bytes of digits
TALLY_TOTAL         EQU 20      ; 3 bytes
TALLY_BONUS         EQU 23      ; 3 bytes
TALLY_DUE           EQU 26      ; 1 while the bonus is still to be counted
TALLY_TYPE          EQU 27      ; the type being counted
TALLY_TIMER         EQU 28      ; updates to the next lot
TALLY_LOT           EQU 29      ; 1 on an update that counted a lot
TALLY_DONE          EQU 30      ; 1 when all is counted
TALLY_SIZE          EQU 31

; The buildings and the ore stock
BUILD_ZONE          EQU 0      ; the zone the player is in
BUILD_LEVELS        EQU 1      ; 18 levels: 3 buildings for each of 6 zones
BUILD_STOCK         EQU 19      ; 4 counts, 2 bytes of decimal digits each
BUILD_BUILT         EQU 27      ; 1 on an update that built, 2 if that completed the zone
BUILD_CURSOR        EQU 28      ; the zone the map's cursor is on
BUILD_TRAVEL        EQU 29      ; 1 if the map was opened from the mothership
BUILD_DELAY         EQU 30      ; updates before the map's frame may move again
BUILD_OPEN          EQU 31      ; a bit for each zone that is open
BUILD_SALE          EQU 32      ; a bit for each ship on sale (bit 1 Hauler, 2 Tank, 3 Fighter)
BUILD_NOTICE        EQU 33      ; 0, or the zone just completed + 1, until Space is pressed
BUILD_PAGE          EQU 34      ; 0 the buildings, 1 the ships: the two pages of the building screen; 2 on the map: a zone's screen
BUILD_BEATEN        EQU 35      ; a bit for each zone where such a level has been finished
BUILD_SIZE          EQU 36

; The tough asteroids' cycle (js/game/tough.js): not on the Spectrum yet.
FLAG_TOUGH          EQU 0x02    ; in AST_FLAGS: an asteroid only the plough breaks
TOUGH_ARMED         EQU 0
TOUGH_TICKS         EQU 1
TOUGH_SECONDS       EQU 2
TOUGH_ALERT         EQU 3       ; 1 for the update in which the time ran out (the warning sound)
TOUGH_PLINK         EQU 4       ; 1 for an update in which a blast was over a tough asteroid
TOUGH_LATER         EQU 5       ; 1 once a tough wave has been cleared this level: the longer gap applies
TOUGH_SIZE          EQU 6

; The figures of the zone being played, and each zone's level counters (js/game/zone.js): not on
; the Spectrum yet.
ZONE_CEILING        EQU 0       ; the most difficulty steps a level in it reaches
ZONE_SPEED          EQU 1       ; quarters of speed added to new asteroids
ZONE_WAVE           EQU 2       ; asteroids in a wave at the lowest difficulty
ZONE_DELAY          EQU 3       ; updates the screen stays clear before the next wave
ZONE_DRIFT          EQU 4       ; ore drifts at sine value >> this
ZONE_LIFE           EQU 5       ; updates before loose ore disappears
ZONE_PAY            EQU 6       ; times CREDITS_PER_ORE
ZONE_TURRETS        EQU 7       ; turrets from TURRET_LEVEL (TURRET_LEVEL_LATE) on
ZONE_TURRET_HITS    EQU 8       ; rockets to destroy one
ZONE_TURRET_RANGE   EQU 9       ; how near a ship they fire at
ZONE_TURRET_EVERY   EQU 10      ; updates between shots
ZONE_FIGURES        EQU 11      ; bytes of a row of ZONE_TABLE, copied here when a zone is entered
ZONE_LEVEL          EQU 11      ; 6 bytes: the level of each zone, as 2 decimal digits
ZONE_STEP           EQU 17      ; 6 bytes: the difficulty steps reached in each zone
ZONE_SIZE           EQU 23
