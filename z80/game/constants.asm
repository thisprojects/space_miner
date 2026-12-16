; Portable constants, the same names as js/game/constants.js.

SCREEN_WIDTH        EQU 256
SCREEN_HEIGHT       EQU 192
UPDATE_HZ           EQU 25

PLAYFIELD_HEIGHT    EQU 160     ; the status panel is below
ANGLE_STEPS         EQU 32

; Most line pixels drawn in one update, from timing (docs/spectrum.md).
LINE_PIXEL_LIMIT    EQU 500

; Ship handling. Speeds are 8.8 fixed point pixels per update.
SHIP_MAX_SPEED      EQU 512     ; on each axis
SHIP_THRUST_SHIFT   EQU 2
SHIP_DRAG_SHIFT     EQU 6
SHIP_RADIUS         EQU 10

; Fewest updates between an asteroid's rotation steps.
ASTEROID_SPIN_MIN   EQU 4

ASTEROID_RADIUS     EQU 16      ; matches the shape tables

; Targeting laser
BLAST_RADIUS        EQU 12      ; of the basic rocket
SOUND_CHANNELS      EQU 3       ; effects playing at once, one on each AY channel
AY_REG_COUNT        EQU 11      ; the AY registers the effects set: tone, noise, mixer, volume
LASER_SPEED         EQU 3       ; pixels the cursor moves in each update
LASER_START_SHIFT   EQU 1

; A separated quarter is pushed away at sine value >> this.
SPLIT_PUSH_SHIFT    EQU 1

; The basic rocket
ROCKET_SPEED        EQU 4       ; pixels along its path in each update
ROCKET_RANGE        EQU 120     ; pixels, at most 127
STRIKE_REACH        EQU 19      ; ROCKET_SPEED pixels plus the 15 of an asteroid
ASTEROID_HIT_RADIUS EQU 14      ; at most 15
QUARTER_CENTRE_DISTANCE EQU 9   ; what a blast reaches

EXPLOSION_UPDATES   EQU 4       ; how long the ring takes to reach the blast radius

; Loose ore
ORE_LIFETIME        EQU 250     ; updates before a piece disappears, at most 255
ORE_RADIUS          EQU 2
ORE_DRIFT_SHIFT     EQU 2
ORE_COLLECT_RADIUS  EQU 7       ; how near the ship's centre a piece is picked up

BAR_STEPS           EQU 80      ; a full fuel or hull bar in the panel

; Fuel
FUEL_MAX            EQU 1280    ; BAR_STEPS << FUEL_BAR_SHIFT
FUEL_BAR_SHIFT      EQU 4
FUEL_THRUST_USE     EQU 1       ; in each update of thrust

; Hull damage
HULL_MAX            EQU 80      ; the same as BAR_STEPS
COLLISION_DAMAGE    EQU 20
BLAST_DAMAGE        EQU 27
SAFE_UPDATES        EQU 25      ; after a collision

GAME_OVER_DELAY     EQU 50      ; updates before the game over screen

; Levels
ORE_REQUIRED_MIN    EQU 2       ; of each type at level 1
ORE_REQUIRED_SPREAD EQU 3       ; a mask
DIFFICULTY_MAX      EQU 15
WAVE_SIZE_MIN       EQU 2
WAVE_SIZE_MAX       EQU 3       ; set by the Spectrum timing
SPEED_STEPS_MAX     EQU 3       ; each adds a quarter to asteroid speed

; Waves
WAVE_DELAY          EQU 25      ; updates the screen stays clear
WAVE_SAFE_DISTANCE  EQU 39      ; new asteroids are further than this; at most 39

; Returning. Credits are decimal digits: 0x0010 is ten.
RETURN_SECONDS      EQU 5       ; the countdown, at most 9
CREDITS_PER_ORE     EQU 0x0010
MISSION_BONUS       EQU 0x0100

; Buying
FUEL_PRICE          EQU 0x0001  ; for one step of the fuel bar
REPAIR_PRICE        EQU 0x0001  ; for one point of hull
BUY_STEPS           EQU 8       ; bought with one press
FREE_FUEL           EQU 320     ; a tank below this is topped up to it

DEBRIS_UPDATES      EQU 10      ; pieces flying after a collision

; Pool sizes
MAX_ASTEROIDS       EQU 8
MAX_ROCKETS         EQU 2
MAX_ORE             EQU 8
MAX_EXPLOSIONS      EQU 4
