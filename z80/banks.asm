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
