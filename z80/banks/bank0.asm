; Bank 0: the code that runs there (intent/spectrum/bank-code.md). It is uncontended and appears at
; 0xC000 only while a stub in bank 2 calls it (platform/bank.asm). Nothing here draws, or reads or
; writes 0xC000 and above outside this bank. The entry table comes first, in the order of banks.asm.

        ORG 0xC000
        INCLUDE "main-symbols.asm"      ; the game's names, written by the build

; Modules that were in the slow block mark it: in a bank there is nowhere else to go.
IN_BANK         EQU 1
IN_SLOW_RAM     MACRO
        ENDM
IN_FAST_RAM     MACRO
        ENDM

        jp enemyrocket_update_all       ; ENEMYROCKET_UPDATE_ALL_AT
        jp turret_collide_all           ; TURRET_COLLIDE_ALL_AT
        jp turret_blast_all             ; TURRET_BLAST_ALL_AT
        jp turret_update_all            ; TURRET_UPDATE_ALL_AT
        jp turret_arrive_all            ; TURRET_ARRIVE_ALL_AT
        jp mothership_deliver_cargo    ; MOTHERSHIP_DELIVER_CARGO_AT
        jp mothership_free_fuel        ; MOTHERSHIP_FREE_FUEL_AT
        jp mothership_buy_fuel         ; MOTHERSHIP_BUY_FUEL_AT
        jp mothership_buy_repair       ; MOTHERSHIP_BUY_REPAIR_AT
        jp buildings_reset             ; BUILDINGS_RESET_AT
        jp buildings_add_stock         ; BUILDINGS_ADD_STOCK_AT
        jp buildings_total             ; BUILDINGS_TOTAL_AT
        jp buildings_paid_points       ; BUILDINGS_PAID_POINTS_AT
        jp buildings_level_at          ; BUILDINGS_LEVEL_AT_AT
        jp buildings_next              ; BUILDINGS_NEXT_AT
        jp buildings_update            ; BUILDINGS_UPDATE_AT

        INCLUDE "game/enemyrocket.asm"
        INCLUDE "game/turret.asm"
        INCLUDE "game/turret-tables.asm"
        INCLUDE "game/buildings.asm"
        INCLUDE "game/mothership.asm"
