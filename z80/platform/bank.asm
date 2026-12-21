; Calling a routine in a bank (intent/spectrum/bank-paging.md). Z80 only: JavaScript has no banks.
; Needs screen.asm (screen_port).
;
; BANK_ENTRY name, number, entry
; defines `name` in bank 2 as a stub: it pages bank 0, 4 or 6 in at 0xC000, calls the routine
; in it through the entry at `entry` (NAME_AT in banks.asm: the fixed address of its `jp`), and
; puts bank 7 back. The game's callers keep their plain `call routine`; the routine in the bank
; has the same name (the build leaves the stubs' names out of main-symbols.asm, so no name is
; defined twice).
;
; Every register the routine is given reaches it unchanged, and every one it returns comes back
; unchanged, the flags included: the stub keeps only AF, on the stack. It writes port 0x7FFD with
; `out (0xFD), a`, which decodes as A15 = 0 and A1 = 0 with A on the high address lines, so BC is
; not touched. The value is the game's own last write (screen_port) with the low 3 bits changed:
; the screen being shown, the 48K ROM and the lock are kept. While a bank is in, screen B and the
; high block are hidden, so a routine in a bank never draws and never reads 0xC000 and above.
; A routine in a bank may use any register, shadow registers included. It cannot call another
; bank (two banks cannot be at 0xC000) but calls bank 2's routines as ordinary calls.
BANK_ENTRY      MACRO name, number, entry
name:
        push af
        ld a, (screen_port)
        and 0xF8
        or number
        out (0xFD), a
        pop af
        call entry
        push af
        ld a, (screen_port)
        out (0xFD), a
        pop af
        ret
        ENDM
