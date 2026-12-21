; The figures of the zone being played, and the level reached in each zone, as js/game/zone.js.
; A zone sets how fast its asteroids are, how big its waves, how far its ore flings and how long it
; lasts, what a piece pays, and how hard its levels can get. The figures are one row of ZONE_TABLE
; (in the slow block), copied into `zone` when a zone is entered; the play loop reads them from
; there. Needs constants.asm, structs.asm and build-tables.asm (ZONE_TABLE); the program defines
; `zone`, a ZONE_SIZE record. It all runs at the map and the mothership, so it is in the slow block.

        IN_SLOW_RAM

; A new game: every zone at level 1 and no steps, with the figures of zone 0. Changes AF, BC, DE
; and HL.
zone_reset:
        PROC
        LOCAL levels
        ld hl, zone
        ld de, zone + 1
        ld bc, ZONE_SIZE - 1
        ld (hl), 0
        ldir
        ld hl, zone + ZONE_LEVEL
        ld b, ZONES
        ld a, 1
levels:
        ld (hl), a
        inc hl
        djnz levels
        xor a                           ; and on into zone_load, for zone 0
        ENDP

; A = a zone number (0 to 5). Makes it the zone played: copies its figures. Changes AF, BC, DE
; and HL.
zone_load:
        ld c, a
        add a, a
        ld b, a                         ; twice
        add a, a
        add a, a
        add a, b
        add a, c                        ; 8 + 2 + 1: 11 bytes for each zone, with no multiply
        ld e, a
        ld d, 0
        ld hl, ZONE_TABLE
        add hl, de
        ld de, zone
        ld bc, ZONE_FIGURES
        ldir
        ret

; A = a zone number, HL = a stats record. Enters the zone: its figures, and the level and
; difficulty reached there go to the stats. Changes AF, BC, DE and HL.
zone_enter:
        push hl
        push af
        call zone_load
        pop af
        ld e, a
        ld d, 0
        ld hl, zone + ZONE_LEVEL
        add hl, de
        ld c, (hl)
        ld hl, zone + ZONE_STEP
        add hl, de
        ld b, (hl)
        pop hl
        ld de, STATS_LEVEL
        add hl, de
        ld (hl), c
        ld de, STATS_DIFFICULTY - STATS_LEVEL
        add hl, de
        ld (hl), b
        ret

; A = a zone number, HL = a stats record. Keeps the level and difficulty reached in the zone.
; Changes AF, BC, DE and HL.
zone_save:
        ld e, a
        ld d, 0
        ld bc, STATS_LEVEL
        add hl, bc
        ld a, (hl)
        ld bc, STATS_DIFFICULTY - STATS_LEVEL
        add hl, bc
        ld b, (hl)                      ; B = the difficulty, A = the level
        ld hl, zone + ZONE_LEVEL
        add hl, de
        ld (hl), a
        ld hl, zone + ZONE_STEP
        add hl, de
        ld (hl), b
        ret

        IN_FAST_RAM
