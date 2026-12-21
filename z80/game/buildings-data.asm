; What of the buildings stays out of bank 0 (buildings.asm): the screens read these too. The game includes
; this in the slow block; a test program gets it through buildings.asm. Needs constants.asm.

        IN_SLOW_RAM

BUILD_BACK          EQU BUILDINGS       ; the line under the buildings
NO_ZONE             EQU 255             ; in ZONE_NEXT: completing the last zone opens nothing

        INCLUDE "game/build-tables.asm"
        IN_FAST_RAM
