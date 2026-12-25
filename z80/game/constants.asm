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
SHIP_SCOUT          EQU 0       ; the four ships, as numbered in the fleet and in BUILD_SALE
SHIP_HAULER         EQU 1
SHIP_TANK           EQU 2
SHIP_FIGHTER        EQU 3
SHIP_TYPES          EQU 4
SHIP_TYPE_SIZE      EQU 43      ; a type's turning, burn and reach, 32 thrust values, the plough flag, its rocket's speed, range and blast size, and its 4 hit vertices
SHIP_OUTLINE_SIZE   EQU 576     ; 32 angles of 9 points (8, and the nose again)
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
ROCKET_RANGE        EQU 90      ; the Scout's, in pixels; no ship's can pass ROCKET_RANGE_MAX
ROCKET_SPEED_MAX    EQU 7       ; no ship's rocket, with the munitions factory, goes faster
ROCKET_RANGE_MAX    EQU 127     ; a byte of fuel, in half pixels
BLAST_SIZE_MAX      EQU 3       ; blast sizes 0 to 3, radii 9, 12, 15 and 18
BLAST_RINGS_MIN     EQU 3       ; rings the smallest blast shows (each is 3 pixels wider than the last); a bigger one shows one more for each size
STRIKE_ASTEROID     EQU 15      ; what an asteroid adds to a rocket's speed for the Z80 pre-filter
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

; Enemy homing rockets
ENEMY_TURN_EVERY    EQU 3
ENEMY_ROCKET_LIFE   EQU 100
ENEMY_ROCKET_DAMAGE EQU 16
ENEMY_ROCKET_RADIUS EQU 6
TURRET_LEVEL        EQU 0x03
TURRET_LEVEL_LATE   EQU 0x01        ; the first level with turrets in zones numbered TURRET_ARMOURED_ZONE and up
TURRET_ARRIVAL      EQU 250
TURRET_ARMOURED_ZONE EQU 3
TURRET_WAVE_MOST    EQU 2       ; asteroids in a wave while a zone with every turret slot has any left
TURRET_PIERCE       EQU 2
TURRET_HIT_POINTS   EQU 2
TURRET_RANGE        EQU 80
TURRET_INTERVAL     EQU 75
TURRET_JITTER       EQU 31
TURRET_RADIUS       EQU 6
TURRET_CRASH_RADIUS EQU 12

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
MAX_ENEMY_ROCKETS   EQU 2
MAX_TURRETS         EQU 2

; Sound effects, by number in EFFECT_TABLE (z80/game/tables.asm).
EFFECT_ENGINE       EQU 0
EFFECT_LASER_ON     EQU 1
EFFECT_PICKUP       EQU 2
EFFECT_LAUNCH       EQU 3
EFFECT_BUY          EQU 4
EFFECT_EXPLOSION    EQU 5
EFFECT_HIT          EQU 6
EFFECT_LEVEL_COMPLETE EQU 7
EFFECT_COUNTDOWN    EQU 8
EFFECT_WARNING      EQU 9
EFFECT_LASER_OFF    EQU 10
EFFECT_COIN         EQU 11
EFFECT_PING         EQU 12      ; the map's frame moves to another zone
EFFECT_FANFARE      EQU 13      ; a zone is completed
EFFECT_PLOUGH       EQU 14      ; the Tank's plough breaks a quarter
EFFECT_TOUGH        EQU 15      ; the asteroids turn tough
EFFECT_PLINK        EQU 16      ; a blast over a tough asteroid
EFFECT_VICTORY      EQU 17      ; the last zone is completed
EFFECT_TURRET_FIRE  EQU 18      ; a turret fires a rocket
EFFECT_COUNT        EQU 19
FUEL_LOW_BAR        EQU 16      ; below this many steps of the fuel bar, a warning sounds
HULL_LOW_BAR        EQU 24      ; and below this many of the hull
WARNING_PERIOD      EQU 250     ; updates between warnings while either is low: 10 seconds
WARNING_FLASH       EQU 48      ; updates the low bar flashes red after one: about 2 seconds
FLASH_FUEL          EQU 1       ; in HEARD_LOW and HEARD_FLASH
FLASH_HULL          EQU 2

; The title tune, packed by tools/music.js. It starts with a header: ticks in a row, the
; length of the order, then the offsets (2 bytes each) of the order, the instruments, the
; note periods and the patterns.
TUNE_HEADER_SIZE    EQU 10
TUNE_ORDER          EQU 2
TUNE_INSTRUMENTS    EQU 4       ; each a loop step and 16 volumes
TUNE_PERIODS        EQU 6
TUNE_PATTERNS       EQU 8       ; each the rows, then 3 offsets to the channels' bytes
; The bytes of a channel: below TUNE_NOTE_OFF a note, then these.
TUNE_NOTE_OFF       EQU 0x60
TUNE_WAIT           EQU 0x80    ; + 1-63 rows with nothing new
TUNE_INSTRUMENT     EQU 0xC0    ; + 0-15, for the notes from here on
TUNE_VOLUME         EQU 0xD0    ; + 0-15, a fixed volume for the next note

; The ore countdown screen
TALLY_STEP          EQU 3       ; updates between pieces of one type
TALLY_PAUSE         EQU 12      ; and before the first piece of a type

; Zones and buildings
ZONES               EQU 6                  ; zones to build up
BUILDINGS           EQU 3                  ; in each zone: shipyard, fuel refinery, munitions factory
BUILDING_LEVELS     EQU 3
BUILD_SHIPYARD      EQU 0
BUILD_REFINERY      EQU 1
BUILD_FACTORY       EQU 2
MAP_DELAY           EQU 14                 ; updates (over half a second) between moves of the map's frame
MAP_ACROSS          EQU 3                  ; zones in each row of the map
PAGE_WIN            EQU 4                  ; BUILD_PAGE on the victory page, after the notice of the last zone completed
PAGE_CODE           EQU 3                  ; BUILD_PAGE on the building screen's code page: the password
PAGE_ZONE           EQU 2                  ; BUILD_PAGE while the map shows a zone's screen (0 and 1 are the building screen's pages)

OVER_CONTINUE       EQU 0               ; STATE_CURSOR on the game over screen: restore the held password
OVER_TITLE          EQU 1
