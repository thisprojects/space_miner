; Bank 0: the code that runs there (intent/spectrum/bank-code.md). It is uncontended and appears at
; 0xC000 only while a stub in bank 2 calls it (platform/bank.asm). Nothing here draws, or reads or
; writes 0xC000 and above outside this bank. The entry table comes first, in the order of banks.asm.

        ORG 0xC000
        INCLUDE "main-symbols.asm"      ; the game's names, written by the build

        jp enemyrocket_update_all       ; ENEMYROCKET_UPDATE_ALL_AT
        jp turret_collide_all           ; TURRET_COLLIDE_ALL_AT
        jp turret_blast_all             ; TURRET_BLAST_ALL_AT
        jp turret_update_all            ; TURRET_UPDATE_ALL_AT
        jp turret_arrive_all            ; TURRET_ARRIVE_ALL_AT

        INCLUDE "game/enemyrocket.asm"
        INCLUDE "game/turret.asm"
        INCLUDE "game/turret-tables.asm"
