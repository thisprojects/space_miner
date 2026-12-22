; A zone's screen, as js/platform/zonescreen.js: its name in its colour, its picture in lines, what to do
; there and what is new. It fills the screen; the map's page BUILD_PAGE = PAGE_ZONE shows it in place of the
; map. The pictures (ZONE_PICTURES) are in the high block. Needs constants.asm, structs.asm, screen.asm,
; line.asm, text.asm, build.asm (build_centred), map.asm and buildings.asm.

        IN_SLOW_RAM

PICTURE_X           EQU 32              ; where the picture's box starts
PICTURE_Y           EQU 24
PICTURE_BYTES       EQU 161             ; a count, then 40 lines of 4 bytes
ZONE_TEXT_COLUMN    EQU 2

; Into the drawing screen, whose panel is clear. IY = the buildings. Changes AF, BC, DE and HL.
zonescreen_draw:
        PROC
        LOCAL more, there, check, done, finished, guns
        ld a, (iy + BUILD_ZONE)
        push af
        call map_zone_name              ; HL = its name
        pop af
        push hl
        call build_zone_ink             ; E = its colour
        pop hl
        ld b, 1
        ld d, 0
        call build_centred
        ld a, (iy + BUILD_ZONE)         ; its picture
        ld hl, ZONE_PICTURES
        ld de, PICTURE_BYTES
        or a
        jr z, there
more:
        add hl, de
        dec a
        jr nz, more
there:
        call zonescreen_picture
        xor a                           ; is the zone complete: all three buildings at their top level
        call buildings_level_at
        ld b, BUILDINGS
check:
        ld a, (hl)
        cp BUILDING_LEVELS
        jr nz, done
        inc hl
        djnz check
        ld hl, words_zone_done
        jr finished
done:
        ld hl, words_objective
finished:
        ld bc, 13 * 256 + ZONE_TEXT_COLUMN
        ld d, 4
        call zonescreen_lines
        ld hl, words_new_here
        ld b, 18
        ld d, 1
        call zonescreen_lines
        ld a, (iy + BUILD_ZONE)         ; the zone's two lines
        add a, a
        ld e, a
        ld d, 0
        ld hl, zone_new_here
        add hl, de
        ld a, (hl)
        inc hl
        ld h, (hl)
        ld l, a
        ld b, 19
        ld d, 2
        call zonescreen_lines
        ld hl, words_turrets_soft      ; its turrets
        ld a, (iy + BUILD_ZONE)
        cp TURRET_ARMOURED_ZONE
        jr c, guns
        ld hl, words_turrets_hard
guns:
        ld bc, 21 * 256 + ZONE_TEXT_COLUMN
        call text_draw
        ld hl, words_space_go
        ld bc, 22 * 256 + 12
        jp text_draw
        ENDP

; HL = a picture: a count of lines, then each as x1, y1, x2, y2 in its box. Draws it at PICTURE_X, PICTURE_Y (the zone screens
; and the victory page). Changes AF, BC, DE and HL.
zonescreen_picture:
        PROC
        LOCAL lines
        ld b, (hl)                      ; how many lines
        inc hl
lines:
        push bc
        push hl
        ld e, (hl)                      ; the first end
        inc hl
        ld d, (hl)
        inc hl
        ld a, (hl)                      ; the second, as how far on
        sub e
        ld c, a
        inc hl
        ld a, (hl)
        sub d
        ld b, a
        ld a, e
        add a, PICTURE_X
        ld e, a
        ld a, d
        add a, PICTURE_Y
        ld d, a
        call line_draw
        pop hl
        inc hl
        inc hl
        inc hl
        inc hl
        pop bc
        djnz lines
        ret
        ENDP

; HL = D strings, each ended by a zero, B = the row of the first. Draws each from column 2, a row down for
; each. Changes AF, BC, DE and HL.
zonescreen_lines:
        ld c, ZONE_TEXT_COLUMN
        push de
        call text_draw
        pop de
        inc hl                          ; past the zero
        inc b
        dec d
        jr nz, zonescreen_lines
        ret

words_objective:    DEFB "OBJECTIVE", 0, "BUILD ALL THREE BUILDINGS", 0, "AT LEVEL 3 TO COMPLETE", 0, "THIS ZONE.", 0
words_zone_done:    DEFB "COMPLETE", 0, "ALL BUILT AT LEVEL 3.", 0, "FARM IT FOR ORE AND CREDITS.", 0, 0
words_new_here:     DEFB "NEW HERE", 0
words_space_go:     DEFB "SPACE GO", 0
words_turrets_soft: DEFB "TURRETS FROM LEVEL 3.", 0
words_turrets_hard: DEFB "KILL ARMOURED TURRETS: LV 1+", 0
zone_new_here:                          ; by zone number: ALPHA BETA GAMMA DELTA EPSILON ZETA
        DEFW new_alpha, new_beta, new_gamma, new_delta, new_epsilon, new_zeta
new_alpha:          DEFB "SLOW ROCKS: LEARN THE", 0, "ROCKETS.", 0
new_beta:           DEFB "ORE IS FLUNG FAR AND FADES", 0, "SOON: THE HAULER SUITS IT.", 0
new_gamma:          DEFB "FAST ROCKS, NO QUIET MOMENT.", 0, "TOUGH ONES: FLY THE TANK.", 0
new_delta:          DEFB "FAST ROCKS, ORE FLUNG FAR.", 0, "TRIPLE PAY.", 0
new_epsilon:        DEFB "FAST ROCKS, SMALL AND MANY.", 0, "TRIPLE PAY.", 0
new_zeta:           DEFB "A NORMAL SKY, DOUBLE PAY.", 0, 0
        IN_FAST_RAM
