; The routines the main program calls in a bank (intent/spectrum/bank-loader.md). Each line is the
; fixed address of a `jp routine` at the start of the bank, in the order the bank file has them, and
; says its bank:
;
;   ENEMYROCKET_UPDATE_ALL_AT   EQU 0xC000      ; bank 0
;
; The build checks that each is a jump to the routine named (the label in lower case), and fails if
; not. Add entries at the end of a bank's table only. Each entry has a BANK_ENTRY stub of the same
; routine name in main.asm, and the build leaves that name out of the symbols it gives the banks.

ENEMYROCKET_UPDATE_ALL_AT   EQU 0xC000      ; bank 0
TURRET_COLLIDE_ALL_AT       EQU 0xC003      ; bank 0
TURRET_BLAST_ALL_AT         EQU 0xC006      ; bank 0
TURRET_UPDATE_ALL_AT        EQU 0xC009      ; bank 0
TURRET_ARRIVE_ALL_AT        EQU 0xC00C      ; bank 0
MOTHERSHIP_DELIVER_CARGO_AT EQU 0xC00F      ; bank 0
MOTHERSHIP_FREE_FUEL_AT     EQU 0xC012      ; bank 0
MOTHERSHIP_BUY_FUEL_AT      EQU 0xC015      ; bank 0
MOTHERSHIP_BUY_REPAIR_AT    EQU 0xC018      ; bank 0
BUILDINGS_RESET_AT          EQU 0xC01B      ; bank 0
BUILDINGS_ADD_STOCK_AT      EQU 0xC01E      ; bank 0
BUILDINGS_TOTAL_AT          EQU 0xC021      ; bank 0
BUILDINGS_PAID_POINTS_AT    EQU 0xC024      ; bank 0
BUILDINGS_LEVEL_AT_AT       EQU 0xC027      ; bank 0
BUILDINGS_NEXT_AT           EQU 0xC02A      ; bank 0
BUILDINGS_UPDATE_AT         EQU 0xC02D      ; bank 0
