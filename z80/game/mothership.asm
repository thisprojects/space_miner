; Handing over the ore at the mothership, and what it pays, as js/game/mothership.js. Buying fuel
; and repairs comes with the menu.
; Needs constants.asm, structs.asm, tables.asm, bcd.asm, level.asm and ore.asm (the cargo).

; HL = the stats, DE = the cargo. Delivers everything carried, paying for every piece, needed or
; not: a piece at a time, so there is no multiply. The bonus is for finishing the whole level on
; the first trip back. Returns carry set if the bonus was paid. A big load takes a while: see
; docs/spectrum.md. Changes AF, BC, DE, HL and IX.
mothership_deliver_cargo:
        PROC
        LOCAL next_type, count, type_done, none
        ld (mothership_stats), hl
        ld (mothership_cargo), de
        ld de, STATS_TRIPS
        add hl, de
        ld a, (hl)
        ld (mothership_first), a
        xor a
        ld (mothership_type), a
next_type:
        ld a, (mothership_type)
        add a, a
        ld e, a
        ld d, 0
        ld hl, (mothership_cargo)
        add hl, de
        ld e, (hl)
        inc hl
        ld d, (hl)
        ld (mothership_target), de      ; how many of this type are carried
        ld hl, 0
        ld (mothership_paid), hl
count:
        ld hl, (mothership_paid)
        ld de, (mothership_target)
        or a
        sbc hl, de
        jr z, type_done
        ld hl, (mothership_stats)
        ld a, (mothership_type)
        call level_deliver
        ld hl, (mothership_stats)
        ld de, STATS_CREDITS
        add hl, de
        ld de, mothership_price
        call bcd_add
        ld hl, (mothership_paid)
        call bcd_next
        ld (mothership_paid), hl
        jr count
type_done:
        ld hl, mothership_type
        inc (hl)
        ld a, (hl)
        cp ORE_TYPES
        jr nz, next_type
        ld hl, (mothership_cargo)
        call cargo_clear
        ld a, (mothership_first)
        or a
        jr nz, none                     ; not the first trip
        ld hl, (mothership_stats)
        call level_complete
        jr nc, none
        ld hl, (mothership_stats)
        ld de, STATS_CREDITS
        add hl, de
        ld de, mothership_bonus
        call bcd_add
        ld hl, (mothership_stats)
        ld de, STATS_TRIPS
        add hl, de
        ld (hl), 1
        scf
        ret
none:
        ld hl, (mothership_stats)
        ld de, STATS_TRIPS
        add hl, de
        ld (hl), 1
        or a
        ret
        ENDP

; IX = the ship. A tank below FREE_FUEL is topped up to it, for nothing. Changes AF.
mothership_free_fuel:
        PROC
        LOCAL below
        ld a, (ix + SHIP_FUEL + 1)
        cp FREE_FUEL / 256
        jr c, below
        ret nz
        ld a, (ix + SHIP_FUEL)
        cp FREE_FUEL & 255
        ret nc
below:
        ld (ix + SHIP_FUEL), FREE_FUEL & 255
        ld (ix + SHIP_FUEL + 1), FREE_FUEL / 256
        ret
        ENDP

mothership_price:   DEFW CREDITS_PER_ORE
                    DEFB 0
mothership_bonus:   DEFW MISSION_BONUS
                    DEFB 0
mothership_stats:   DEFW 0
mothership_cargo:   DEFW 0
mothership_target:  DEFW 0
mothership_paid:    DEFW 0
mothership_type:    DEFB 0
mothership_first:   DEFB 0
