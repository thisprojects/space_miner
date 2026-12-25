; What render.asm reads for the game over screen's arrow: the latest password and the game state (main.asm has both in the
; game). For test programs that draw but include no game code: zeros, so no password is held.
held:           DEFS HELD_SIZE
state:          DEFS STATE_SIZE
