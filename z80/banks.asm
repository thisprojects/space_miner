; The routines the main program calls in a bank (intent/spectrum/bank-loader.md). Each line is the
; fixed address of a `jp routine` at the start of the bank, in the order the bank file has them, and
; says its bank:
;
;   ENEMYROCKET_UPDATE_ALL_AT   EQU 0xC000      ; bank 0
;
; The build checks that each is a jump to the routine named (the label in lower case), and fails if
; not. Add entries at the end of a bank's table only. None yet: no code is in a bank.
