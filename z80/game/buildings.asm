; The buildings of each zone, the ore stock that pays for them, and the discounts they give,
; as js/game/buildings.js. IY = the buildings record throughout.
; Needs constants.asm, structs.asm and input.asm. Its tables are in build-tables.asm, through
; buildings-data.asm. In the game it runs in bank 0 (banks/bank0.asm).

        IFNDEF IN_BANK                  ; a bank gets these from the program that calls it
        INCLUDE "game/buildings-data.asm"
        ENDIF

        IN_SLOW_RAM

; A new game: zone 0 (the only one open), nothing built and no ore in stock. Changes AF, B and HL.
buildings_reset:
        PROC
        LOCAL zero
        push iy
        pop hl
        ld b, BUILD_SIZE
        xor a
zero:
        ld (hl), a
        inc hl
        djnz zero
        ld (iy + BUILD_OPEN), 1
        ret
        ENDP

; Called after a building went up. If that completed this zone, opens the next on the spine,
; puts its ship on sale and leaves a notice (zone + 1). Returns carry set if it completed the
; zone. Changes AF, BC, DE and HL.
buildings_finish_zone:
        PROC
        LOCAL check, not_done, shift, into, no_next
        ld a, (iy + BUILD_ZONE)
        ld e, a
        add a, a
        add a, e                        ; 3 buildings to a zone
        add a, BUILD_LEVELS
        push iy
        pop hl
        add a, l
        ld l, a
        adc a, h
        sub l
        ld h, a                         ; HL = the zone's first building
        ld b, BUILDINGS
check:
        ld a, (hl)
        cp BUILDING_LEVELS
        jr c, not_done
        inc hl
        djnz check
        ld d, 0                         ; DE = the zone
        ld hl, ZONE_NEXT
        add hl, de
        ld a, (hl)
        cp NO_ZONE
        jr z, no_next
        ld b, a
        inc b
        ld c, 1                         ; C = 1 << next
        jr into
shift:
        sla c
into:
        djnz shift
        ld a, (iy + BUILD_OPEN)
        or c
        ld (iy + BUILD_OPEN), a
no_next:
        ld hl, ZONE_SHIP
        add hl, de
        ld a, (iy + BUILD_SALE)
        or (hl)
        ld (iy + BUILD_SALE), a
        ld a, (iy + BUILD_ZONE)
        inc a
        ld (iy + BUILD_NOTICE), a
        scf
        ret
not_done:
        or a
        ret
        ENDP

; DE = the cargo. Every piece delivered also joins the stock, stopping at 9999. Call before the
; delivery empties the hold. Changes AF, BC, DE and HL.
buildings_add_stock:
        PROC
        LOCAL next, fits
        push iy
        pop hl
        ld bc, BUILD_STOCK
        add hl, bc
        ld b, ORE_TYPES
next:
        ld a, (de)                      ; the low digits
        add a, (hl)
        daa
        ld (hl), a
        inc de
        inc hl
        ld a, (de)                      ; and the high
        adc a, (hl)
        daa
        ld (hl), a
        jr nc, fits
        ld (hl), 0x99
        dec hl
        ld (hl), 0x99
        inc hl
fits:
        inc de
        inc hl
        djnz next
        ret
        ENDP

; A = a building. Returns A = its levels in every zone together. Changes F, B, DE and HL.
buildings_total:
        PROC
        LOCAL sum
        add a, BUILD_LEVELS
        ld e, a
        ld d, 0
        push iy
        pop hl
        add hl, de
        ld e, BUILDINGS                 ; from one zone to the next
        ld b, ZONES
        xor a
sum:
        add a, (hl)
        add hl, de
        djnz sum
        ret
        ENDP

; A = a building. Returns A = how many of the 8 points one press buys are paid for: fewer as
; this building is built. Changes F, B, DE and HL.
buildings_paid_points:
        call buildings_total
        ld e, a
        ld d, 0
        ld hl, PAID_POINTS
        add hl, de
        ld a, (hl)
        ret

; A = a building. Returns HL = its level in this zone. Changes AF and DE.
buildings_level_at:
        ld e, a
        ld a, (iy + BUILD_ZONE)
        ld d, a
        add a, a
        add a, d                        ; 3 buildings to a zone
        add a, e
        add a, BUILD_LEVELS
        push iy
        pop hl
        add a, l
        ld l, a
        adc a, h
        sub l
        ld h, a
        ret

; A = a building. Returns carry set and HL = what its next level here takes of each ore, or no
; carry at the top level. Changes AF, C, DE and HL.
buildings_next:
        ld c, a
        call buildings_level_at
        ld a, (hl)
        cp BUILDING_LEVELS
        ret nc
        ld e, a                         ; row = building * 3 + level, of 4 costs each
        ld a, c
        add a, a
        add a, c
        add a, e
        add a, a
        add a, a
        ld e, a
        ld d, 0
        ld hl, BUILD_COSTS
        add hl, de
        scf
        ret

; A = a building. Builds its next level here if the stock covers it, and returns carry set.
; Changes AF, BC, DE and HL.
buildings_build:
        PROC
        LOCAL check, enough, spend, short
        ld (buildings_which), a
        call buildings_next
        ret nc
        ex de, hl                       ; DE = the costs
        push iy
        pop hl
        ld bc, BUILD_STOCK
        add hl, bc
        push de
        push hl
        ld b, ORE_TYPES
check:
        inc hl
        ld a, (hl)
        dec hl
        or a
        jr nz, enough                   ; a hundred or more, which covers any cost
        ld a, (de)
        ld c, a
        ld a, (hl)
        cp c
        jr c, short
enough:
        inc hl
        inc hl
        inc de
        djnz check
        pop hl
        pop de
        ld b, ORE_TYPES
spend:
        ld a, (de)
        ld c, a
        ld a, (hl)
        sub c
        daa
        ld (hl), a
        inc hl
        ld a, (hl)
        sbc a, 0
        daa
        ld (hl), a
        inc hl
        inc de
        djnz spend
        ld a, (buildings_which)
        call buildings_level_at
        inc (hl)
        scf
        ret
short:
        pop hl
        pop de
        or a
        ret
        ENDP

; HL = the state, DE = the input. One update of the building screen: W and S choose, Space
; builds. Returns carry set on BACK. Changes AF, BC, DE and HL.
buildings_update:
        PROC
        LOCAL not_up, not_down, stay, back, no_notice
        ld (iy + BUILD_BUILT), 0
        ld bc, STATE_CURSOR
        add hl, bc
        ex de, hl                       ; DE = the cursor, HL = the input
        ld bc, INPUT_PRESSED
        add hl, bc
        ld c, (hl)                      ; what was pressed
        ex de, hl
        ld a, (iy + BUILD_NOTICE)
        or a
        jr z, no_notice
        bit 4, c                        ; ACTION_FIRE: while a notice shows, it only clears it
        jr z, stay
        ld (iy + BUILD_NOTICE), 0
        dec a                           ; the zone it was for: if it was the last, the victory page follows
        ld e, a
        ld d, 0
        ld hl, ZONE_NEXT
        add hl, de
        ld a, (hl)
        cp NO_ZONE
        jr nz, stay
        ld (iy + BUILD_PAGE), PAGE_WIN
        jr stay
no_notice:
        ld a, (hl)
        bit 0, c                        ; ACTION_UP
        jr z, not_up
        or a
        jr z, not_up
        dec a
not_up:
        bit 1, c                        ; ACTION_DOWN
        jr z, not_down
        cp BUILD_BACK
        jr z, not_down
        inc a
not_down:
        ld (hl), a
        bit 4, c                        ; ACTION_FIRE
        jr z, stay
        cp BUILD_BACK
        jr z, back
        call buildings_build
        jr nc, stay
        ld (iy + BUILD_BUILT), 1
        call buildings_finish_zone
        jr nc, stay
        ld (iy + BUILD_BUILT), 2
        ld a, (iy + BUILD_ZONE)         ; 3 if that was the last zone
        ld e, a
        ld d, 0
        ld hl, ZONE_NEXT
        add hl, de
        ld a, (hl)
        cp NO_ZONE
        jr nz, stay
        ld (iy + BUILD_BUILT), 3
stay:
        or a
        ret
back:
        scf
        ret
        ENDP

buildings_which:    DEFB 0
        IN_FAST_RAM
