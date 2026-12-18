; The fleet: which ships are owned, which is flown and its figures, as js/game/shiptype.js.
; Loading a ship copies its record over the fleet's figures and its outline over SHIP_SHAPE, so
; nothing else needs to know about types. It runs only at a new game and at the mothership, so it
; is all in the slow block. Needs constants.asm and structs.asm, and the program defines `fleet`, a
; FLEET_SIZE record, and ship-tables.asm (SHIP_TYPE_TABLE and SHIP_OUTLINES, in the slow block).
; A test that only starts a game may have the Scout's alone instead (tests/spectrum/scout-tables.asm).

        IN_SLOW_RAM

; A new game: the Scout alone, and flown. Changes AF, BC, DE and HL.
fleet_reset:
        ld hl, fleet
        ld de, fleet + 1
        ld bc, FLEET_SIZE - 1
        ld (hl), 0
        ldir
        ld a, 1 << SHIP_SCOUT
        ld (fleet + FLEET_OWNED), a
        ld a, SHIP_SCOUT                ; and on into fleet_load

; A = a ship type (0 to 3). Makes it the ship flown: its figures and its outline, and nothing else
; changes. Changes AF, BC, DE and HL.
fleet_load:
        PROC
        LOCAL types, outlines
        ld (fleet + FLEET_SHIP), a
        ld b, a
        inc b
        ld hl, SHIP_TYPE_TABLE - SHIP_TYPE_SIZE
        ld de, SHIP_TYPE_SIZE
types:
        add hl, de
        djnz types
        ld de, fleet + FLEET_TURN
        ld bc, SHIP_TYPE_SIZE
        ldir
        ld a, (fleet + FLEET_SHIP)
        ld b, a
        inc b
        ld hl, SHIP_OUTLINES - SHIP_OUTLINE_SIZE
        ld de, SHIP_OUTLINE_SIZE
outlines:
        add hl, de
        djnz outlines
        ld de, SHIP_SHAPE
        ld bc, SHIP_OUTLINE_SIZE
        ldir
        ret
        ENDP

; A = a ship type (0 to 3). Returns A not 0 if it is owned. Changes AF and B.
fleet_owns:
        PROC
        LOCAL shift, count
        ld b, a
        ld a, (fleet + FLEET_OWNED)
        inc b
        jr count
shift:
        rrca
count:
        djnz shift
        and 1
        ret
        ENDP

; A = a ship type (0 to 3). Adds it to those owned. Changes AF, B and HL.
fleet_own:
        PROC
        LOCAL shift, count
        ld b, a
        ld a, 1
        inc b
        jr count
shift:
        add a, a
count:
        djnz shift
        ld hl, fleet + FLEET_OWNED
        or (hl)
        ld (hl), a
        ret
        ENDP

; A = a ship type. Flies it if it is owned, and returns the carry set. For one that is not, or
; that does not exist, nothing changes and the carry is clear. Changes AF, BC, DE and HL.
fleet_fly:
        PROC
        LOCAL no
        cp SHIP_TYPES
        ret nc
        push af
        call fleet_owns
        jr z, no
        pop af
        call fleet_load
        scf
        ret
no:
        pop af
        or a
        ret
        ENDP

        IN_FAST_RAM
; The rocket the ship fires: its own figures and the munitions factory's notches, capped, as
; js/game/shiptype.js. Each returns A, and changes F and HL.
fleet_speed:
        ld a, (fleet + FLEET_SPEED)
        ld hl, fleet + FLEET_BONUS_SPEED
        add a, (hl)
        cp ROCKET_SPEED_MAX + 1
        ret c
        ld a, ROCKET_SPEED_MAX
        ret

fleet_range:
        ld a, (fleet + FLEET_RANGE)
        ld hl, fleet + FLEET_BONUS_RANGE
        add a, (hl)
        cp ROCKET_RANGE_MAX + 1
        ret c
        ld a, ROCKET_RANGE_MAX
        ret

fleet_blast:
        ld a, (fleet + FLEET_BLAST)
        ld hl, fleet + FLEET_BONUS_BLAST
        add a, (hl)
        cp BLAST_SIZE_MAX + 1
        ret c
        ld a, BLAST_SIZE_MAX
        ret

; How many rings the explosion of the ship's blast shows: its size and BLAST_RINGS_MIN.
fleet_rings:
        call fleet_blast
        add a, BLAST_RINGS_MIN
        ret
