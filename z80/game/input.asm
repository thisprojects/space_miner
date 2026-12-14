; What the player is asking for, one bit per action, as js/game/input.js. Game code sees
; only this: never keys. tests/z80-input.test.js checks that the values match.

ACTION_UP           EQU 0x01
ACTION_DOWN         EQU 0x02
ACTION_LEFT         EQU 0x04
ACTION_RIGHT        EQU 0x08
ACTION_FIRE         EQU 0x10
ACTION_LASER        EQU 0x20
ACTION_ROCKET_TYPE  EQU 0x40
ACTION_MOTHERSHIP   EQU 0x80

INPUT_HELD          EQU 0       ; down during this update
INPUT_PRESSED       EQU 1       ; went down since the last update
INPUT_SIZE          EQU 2
