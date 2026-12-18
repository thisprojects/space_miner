; Handing over the ore at the mothership, what it pays, and what it sells, as
; js/game/mothership.js.
; Needs constants.asm, structs.asm, tables.asm, bcd.asm, level.asm, ship.asm and ore.asm.

        IN_SLOW_RAM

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
        call mothership_add_ore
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

; HL = the stats, DE = a price as 6 digits in 3 bytes. Takes the price off the credits if they
; cover it, and returns carry set. Otherwise nothing changes. Changes AF, BC, DE and HL.
mothership_pay:
        PROC
        LOCAL short
        ld (mothership_price_at), de
        ld bc, STATS_CREDITS
        add hl, bc
        ld (mothership_credits_at), hl
        ld de, mothership_spare
        ld bc, 3
        ldir                            ; try it on a copy
        ld hl, mothership_spare
        ld de, (mothership_price_at)
        call bcd_subtract               ; carry set: the price was more
        jr c, short
        ld hl, mothership_spare
        ld de, (mothership_credits_at)
        ld bc, 3
        ldir
        scf
        ret
short:
        or a
        ret
        ENDP

; IX = the ship, HL = the stats, A = how many of the steps are charged for (the buildings'
; discount). Up to BUY_STEPS steps of the fuel bar, stopping when the tank shows full or the
; money runs out. Changes AF, BC, DE and HL.
mothership_buy_fuel:
        PROC
        LOCAL next, gratis, filled, done
        ld (mothership_stats), hl
        neg
        add a, BUY_STEPS
        ld (mothership_gratis), a       ; the last steps, which are not charged for
        ld b, BUY_STEPS
next:
        push bc
        call ship_fuel_bar
        cp BAR_STEPS
        jr nc, done
        pop bc
        push bc                         ; B = the steps left, this one included
        ld a, (mothership_gratis)
        cp b
        jr nc, gratis
        ld hl, (mothership_stats)
        ld de, mothership_fuel_price
        call mothership_pay
        jr nc, done
gratis:
        ld l, (ix + SHIP_FUEL)
        ld h, (ix + SHIP_FUEL + 1)
        ld de, 1 << FUEL_BAR_SHIFT
        add hl, de
        ld de, 1 + FUEL_MAX - (1 << FUEL_BAR_SHIFT)
        push hl
        or a
        sbc hl, de
        pop hl
        jr c, filled
        ld hl, FUEL_MAX                 ; a step that makes the bar show full fills the tank
filled:
        ld (ix + SHIP_FUEL), l
        ld (ix + SHIP_FUEL + 1), h
        pop bc
        djnz next
        ret
done:
        pop bc
        ret
        ENDP

; The same for the hull, a point at a time.
mothership_buy_repair:
        PROC
        LOCAL next, gratis, done
        ld (mothership_stats), hl
        neg
        add a, BUY_STEPS
        ld (mothership_gratis), a
        ld b, BUY_STEPS
next:
        ld a, (ix + SHIP_HULL)
        cp HULL_MAX
        ret nc
        ld a, (mothership_gratis)
        cp b
        jr nc, gratis
        push bc
        ld hl, (mothership_stats)
        ld de, mothership_repair_price
        call mothership_pay
        pop bc
        ret nc
gratis:
        inc (ix + SHIP_HULL)
        djnz next
        ret
        ENDP

mothership_fuel_price:   DEFW FUEL_PRICE
                         DEFB 0
mothership_repair_price: DEFW REPAIR_PRICE
                         DEFB 0
mothership_spare:        DEFS 3
mothership_gratis:       DEFB 0
mothership_price_at:     DEFW 0
mothership_credits_at:   DEFW 0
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
        IN_FAST_RAM
