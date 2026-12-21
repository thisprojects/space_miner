; What of the mothership stays out of bank 0 (mothership.asm): the ore countdown calls it for every piece
; in a lot, too often for a bank's stub. The game includes this in the slow block; a test program gets it
; through mothership.asm. Needs constants.asm, structs.asm and bcd.asm.

        IN_SLOW_RAM

; HL = an amount in 3 digits. Adds what a piece of ore pays there, as many times as the zone's pay
; says. Changes AF, BC, DE and HL.
mothership_add_ore:
        PROC
        LOCAL again
        ld a, (zone + ZONE_PAY)
        or a
        ret z
        ld b, a
again:
        push bc
        push hl
        ld de, mothership_price
        call bcd_add
        pop hl
        pop bc
        djnz again
        ret
        ENDP

mothership_price:   DEFW CREDITS_PER_ORE
                    DEFB 0
        IN_FAST_RAM
