; What a ship's rocket is, and what the munitions factory has added to it, for the screens, as
; js/game/readout.js. IY = the buildings. Needs constants.asm, structs.asm and buildings.asm (the
; notches, MUNITIONS_STEPS, are in build-tables.asm) and SHIP_TYPE_TABLE (ship-tables.asm).

        IN_SLOW_RAM

FIGURE_SPEED        EQU 0
FIGURE_RANGE        EQU 1
FIGURE_BLAST        EQU 2

readout_caps:       DEFB ROCKET_SPEED_MAX, ROCKET_RANGE_MAX, BLAST_SIZE_MAX

; A = a ship, C = a figure. Returns A = the ship's own figure: speed in pixels an update, range in
; pixels, or blast size. Changes F, DE and HL.
readout_base:
        PROC
        LOCAL next, found
        ld hl, SHIP_TYPE_TABLE + FLEET_SPEED - FLEET_TURN
        ld e, c
        ld d, 0
        add hl, de
        ld de, SHIP_TYPE_SIZE
        or a
        jr z, found
next:
        add hl, de                      ; 43 bytes to a ship
        dec a
        jr nz, next
found:
        ld a, (hl)
        ret
        ENDP

; A = a ship, C = a figure. Returns A = the figure with the factory's notches, capped as the fleet
; caps it, and B = the ship's own. Changes F, DE and HL.
readout_total:
        call readout_base
        ld b, a
        push bc
        ld a, BUILD_FACTORY
        call buildings_total            ; the levels built in all zones
        ld e, a
        add a, a
        add a, e                        ; 3 bytes to a level
        pop bc
        add a, c
        ld e, a
        ld d, 0
        ld hl, MUNITIONS_STEPS
        add hl, de
        ld a, b
        add a, (hl)
        ld e, a                         ; the total
        ld hl, readout_caps
        ld a, c
        add a, l
        ld l, a
        adc a, h
        sub l
        ld h, a
        ld a, (hl)                      ; the cap
        cp e
        ret c                           ; the total is over it
        ld a, e
        ret

; A = a blast size. Returns A = its radius in pixels. Changes HL.
readout_radius:
        ld hl, BLAST_RADII
        add a, l
        ld l, a
        adc a, h
        sub l
        ld h, a
        ld a, (hl)
        ret

; A = a figure. Returns A = what the next munitions level adds to it, or 0: only every third level
; gives a notch, and 18 is the last. Keeps BC. Changes DE, HL and F.
readout_next:
        PROC
        LOCAL none
        push bc
        ld c, a
        ld a, BUILD_FACTORY
        call buildings_total
        ld e, a
        add a, a
        add a, e
        cp 3 * 18
        jr nc, none
        add a, c
        ld e, a
        ld d, 0
        ld hl, MUNITIONS_STEPS
        add hl, de
        ld a, (hl)
        inc hl
        inc hl
        inc hl
        ld e, a
        ld a, (hl)
        sub e
        pop bc
        ret
none:
        xor a
        pop bc
        ret
        ENDP

        IN_FAST_RAM
