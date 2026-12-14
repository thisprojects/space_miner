; Portable constants, the same names as js/game/constants.js.

SCREEN_WIDTH        EQU 256
SCREEN_HEIGHT       EQU 192
UPDATE_HZ           EQU 25

PLAYFIELD_HEIGHT    EQU 160     ; the status panel is below
ANGLE_STEPS         EQU 32

; Most line pixels drawn in one update. An estimate until timed.
LINE_PIXEL_LIMIT    EQU 600

; Pool sizes
MAX_ASTEROIDS       EQU 8
MAX_ROCKETS         EQU 4
MAX_ORE             EQU 8
