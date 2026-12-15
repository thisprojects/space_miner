; The targeting laser, as js/game/laser.js. While it is on, the direction keys move a cursor,
; and wherever the cursor is left is the mark that rockets fly to.
; Needs constants.asm, structs.asm, input.asm and tables.asm.

; IX = the laser record, HL = an input record, DE = the ship record. One update: the laser key
; switches it, and while it is on the direction keys move the cursor. Does nothing while the
; ship is destroyed. Changes AF, BC, DE and HL.
laser_update:
        PROC
        LOCAL no_key, not_left, not_right, not_up, not_down, wrap_up, wrapped
        ld a, (de)
        rra                             ; FLAG_ACTIVE
        ret nc
        ld b, (hl)                      ; B = the actions held
        inc hl
        ld c, (hl)                      ; C = the actions that went down
        ld a, c
        and ACTION_LASER
        jr z, no_key
        push bc
        ex de, hl
        call laser_toggle
        pop bc
no_key:
        bit 0, (ix + LASER_FLAGS)       ; FLAG_LASER_ON
        ret z
        ld a, (ix + LASER_X)            ; a byte: it wraps by itself
        bit 2, b                        ; ACTION_LEFT
        jr z, not_left
        sub LASER_SPEED
not_left:
        bit 3, b                        ; ACTION_RIGHT
        jr z, not_right
        add a, LASER_SPEED
not_right:
        ld (ix + LASER_X), a
        ld a, (ix + LASER_Y)
        bit 0, b                        ; ACTION_UP
        jr z, not_up
        sub LASER_SPEED
not_up:
        bit 1, b                        ; ACTION_DOWN
        jr z, not_down
        add a, LASER_SPEED
not_down:
        cp PLAYFIELD_HEIGHT             ; off an edge by less than one step: below 0 is the high end
        jr c, wrapped
        cp 256 - LASER_SPEED
        jr nc, wrap_up
        sub PLAYFIELD_HEIGHT
        jr wrapped
wrap_up:
        add a, PLAYFIELD_HEIGHT
wrapped:
        ld (ix + LASER_Y), a
        ret
        ENDP

; IX = the laser record, HL = the ship record. Switches the laser. The first time, the cursor
; appears ahead of the ship; after that it stays where it was. Changes AF, BC, DE and HL.
laser_toggle:
        PROC
        LOCAL placed, minus, done
        bit 1, (ix + LASER_FLAGS)       ; FLAG_LASER_MARKED
        jr nz, placed
        push hl
        ld de, SHIP_ANGLE
        add hl, de
        ld c, (hl)                      ; C = the angle
        pop hl
        ld de, SHIP_X + 1               ; the whole pixels
        add hl, de
        ld d, (hl)
        inc hl
        inc hl
        ld e, (hl)                      ; D, E = the ship's x, y: SHIP_Y + 1
        ld a, c
        call laser_ahead
        add a, d
        ld (ix + LASER_X), a
        ld a, c
        add a, ANGLE_STEPS / 4
        and ANGLE_STEPS - 1
        call laser_ahead                ; up: the other way on the screen
        ld b, a
        ld a, e
        bit 7, b
        jr nz, minus
        sub b
        jr nc, done
        add a, PLAYFIELD_HEIGHT
        jr done
minus:
        sub b                           ; adding what was taken from zero
        cp PLAYFIELD_HEIGHT
        jr c, done
        sub PLAYFIELD_HEIGHT
done:
        ld (ix + LASER_Y), a
placed:
        ld a, (ix + LASER_FLAGS)
        xor FLAG_LASER_ON
        or FLAG_LASER_MARKED
        ld (ix + LASER_FLAGS), a
        ret
        ENDP

; A = an angle: returns A = the sine table value there, shifted down towards zero. Changes
; AF and HL.
laser_ahead:
        PROC
        LOCAL negative, shift, again, done
        push bc
        ld l, a
        ld h, 0
        ld bc, SIN_TABLE
        add hl, bc
        ld a, (hl)
        ld b, LASER_START_SHIFT
        or a
        jp m, negative
again:
        sra a
        djnz again
        pop bc
        ret
negative:
        neg
shift:
        sra a
        djnz shift
        neg
        pop bc
        ret
        ENDP
