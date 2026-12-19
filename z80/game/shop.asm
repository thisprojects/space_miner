; The ships for sale: the second page of the building screen, as js/game/shop.js. W and S choose a
; line, Space buys a ship that is on sale, or flies one that is owned, or goes BACK. IY = the buildings
; throughout; `stats` and `fleet` are the program's records. Needs constants.asm, structs.asm,
; input.asm, bcd.asm, shiptype.asm and buildings.asm (its table SHIP_PRICES is in build-tables.asm).

        IN_SLOW_RAM

SHOP_BACK           EQU SHIP_TYPES      ; the line under the ships

SHIP_FLYING         EQU 0               ; what a ship's line says
SHIP_OWNED          EQU 1
SHIP_ON_SALE        EQU 2
SHIP_LATER          EQU 3               ; its zone is not complete yet

; A = a ship. Returns A = SHIP_FLYING, SHIP_OWNED, SHIP_ON_SALE or SHIP_LATER. Changes AF and BC.
shop_status:
        PROC
        LOCAL not_flying, not_owned, shift, count
        ld c, a
        ld a, (fleet + FLEET_SHIP)
        cp c
        jr nz, not_flying
        ld a, SHIP_FLYING
        ret
not_flying:
        ld a, c
        call fleet_owns
        jr z, not_owned
        ld a, SHIP_OWNED
        ret
not_owned:
        ld b, c
        ld a, (iy + BUILD_SALE)         ; a bit for each ship
        inc b
        jr count
shift:
        rrca
count:
        djnz shift
        and 1
        ld a, SHIP_LATER
        ret z
        ld a, SHIP_ON_SALE
        ret
        ENDP

; A = a ship other than the Scout. Returns HL = its price now, 6 digits in 3 bytes: the table's row for
; the shipyard's paid points, 8 down to 3. Changes AF, BC, DE and HL.
shop_price:
        dec a
        ld c, a
        add a, a
        add a, c
        add a, a                        ; (ship - 1) * 6
        ld c, a
        ld a, BUILD_SHIPYARD
        call buildings_paid_points      ; keeps C
        ld b, a
        ld a, 8
        sub b
        add a, c
        ld c, a
        add a, a
        add a, c                        ; 3 bytes to a price
        ld e, a
        ld d, 0
        ld hl, SHIP_PRICES
        add hl, de
        ret

; HL = the state, DE = the input. One update: moves the arrow, then buys, flies or goes back.
; BUILD_BUILT is 1 on the update that buys, for its sound. Returns carry set on BACK. Changes AF,
; BC, DE and HL.
shop_update:
        PROC
        LOCAL up, down, fire, ship, fly, buy, short, bought
        ld (iy + BUILD_BUILT), 0
        ld bc, STATE_CURSOR
        add hl, bc
        ex de, hl                       ; DE = the arrow
        ld bc, INPUT_PRESSED
        add hl, bc
        ld c, (hl)                      ; what was pressed
        ex de, hl                       ; HL = the arrow
        ld a, (hl)
        bit 0, c                        ; ACTION_UP
        jr z, up
        or a
        jr z, up
        dec a
up:
        bit 1, c                        ; ACTION_DOWN
        jr z, down
        cp SHOP_BACK
        jr z, down
        inc a
down:
        ld (hl), a
        bit 4, c                        ; ACTION_FIRE
        jr nz, fire
        or a
        ret
fire:
        cp SHOP_BACK
        jr nz, ship
        scf
        ret
ship:
        push af
        call shop_status
        cp SHIP_OWNED
        jr z, fly
        cp SHIP_ON_SALE
        jr z, buy
        pop af
        or a
        ret
fly:
        pop af
        call fleet_fly
        or a
        ret
buy:
        pop af
        push af
        call shop_price
        ex de, hl                       ; DE = the price
        ld hl, stats + STATS_CREDITS
        push hl
        push de
        inc hl                          ; from the highest digits
        inc hl
        inc de
        inc de
        ld b, 3
afford:
        ld a, (de)
        cp (hl)
        jr c, bought                    ; the price is less: it can be paid
        jr nz, short
        dec hl
        dec de
        djnz afford                     ; equal so far; all equal can be paid
bought:
        pop de
        pop hl
        call bcd_subtract
        pop af
        push af
        call fleet_own
        pop af
        call fleet_fly
        ld (iy + BUILD_BUILT), 1
        or a
        ret
short:
        pop de
        pop hl
        pop af
        or a
        ret
        ENDP

        IN_FAST_RAM
