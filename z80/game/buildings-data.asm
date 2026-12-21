; What of the buildings stays out of bank 0 (buildings.asm): the screens read these too. The game includes
; this in the slow block; a test program gets it through buildings.asm. Needs constants.asm.

        IN_SLOW_RAM

BUILD_BACK          EQU BUILDINGS       ; the line under the buildings
NO_ZONE             EQU 255             ; in ZONE_NEXT: completing the last zone opens nothing

        INCLUDE "game/build-tables.asm"

; A = a zone number, HL = the buildings record. Returns NZ if nothing can be built there yet: its turrets
; are armoured, and no level with them has been finished (intent/enemies/contested-zones.md). Changes AF,
; BC and DE.
buildings_locked:
        PROC
        LOCAL open, shut
        cp TURRET_ARMOURED_ZONE
        jr c, open
        call buildings_zone_bit
        ld de, BUILD_BEATEN
        push hl
        add hl, de
        and (hl)
        pop hl
        jr z, shut
open:
        xor a
        ret
shut:
        inc a
        ret
        ENDP

; A = a zone number, HL = the buildings record: remembers that a level with turrets was finished there.
; Changes AF, B and DE.
buildings_beat:
        call buildings_zone_bit
        ld de, BUILD_BEATEN
        push hl
        add hl, de
        or (hl)
        ld (hl), a
        pop hl
        ret

; A = a zone number. Returns A = its bit. Changes AF and B.
buildings_zone_bit:
        PROC
        LOCAL more
        ld b, a
        inc b
        ld a, 0x80
more:
        rlca
        djnz more
        ret
        ENDP
        IN_FAST_RAM
