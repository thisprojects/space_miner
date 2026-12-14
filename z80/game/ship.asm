; The player's ship: turning, thrust, drag, speed limit and wrapping, as js/game/ship.js.
; Needs constants.asm, structs.asm, input.asm, motion.asm and tables.asm.

; IX = a ship record: at rest in the middle of the playfield, pointing up, with a full tank
; and hull. Changes AF, BC, DE and HL.
ship_reset:
        push ix
        pop hl
        ld d, h
        ld e, l
        inc de
        ld bc, SHIP_SIZE - 1
        ld (hl), 0
        ldir
        ld (ix + SHIP_FLAGS), FLAG_ACTIVE
        ld (ix + SHIP_X + 1), SCREEN_WIDTH / 2
        ld (ix + SHIP_Y + 1), PLAYFIELD_HEIGHT / 2
        ld (ix + SHIP_FUEL), FUEL_MAX & 0xFF
        ld (ix + SHIP_FUEL + 1), FUEL_MAX / 256
        ld (ix + SHIP_HULL), HULL_MAX
        ret

; IX = a ship record. Back out from the mothership: at rest in the middle, with the same
; fuel and hull. Changes AF, BC, DE and HL.
ship_relaunch:
        ld l, (ix + SHIP_FUEL)
        ld h, (ix + SHIP_FUEL + 1)
        push hl
        ld a, (ix + SHIP_HULL)
        push af
        call ship_reset
        pop af
        ld (ix + SHIP_HULL), a
        pop hl
        ld (ix + SHIP_FUEL), l
        ld (ix + SHIP_FUEL + 1), h
        ret

; IX = a ship record. Takes A away from the hull. With none left the ship is destroyed: no
; longer active. Changes AF and B.
ship_damage:
        PROC
        LOCAL gone
        ld b, a
        ld a, (ix + SHIP_HULL)
        sub b
        jr c, gone
        jr z, gone
        ld (ix + SHIP_HULL), a
        ret
gone:
        ld (ix + SHIP_HULL), 0
        ld (ix + SHIP_FLAGS), 0
        ret
        ENDP

; IX = a ship record. Returns A = the tank as a panel bar, rounded up so that it is empty
; only when the fuel is. Changes F, B, DE and HL.
ship_fuel_bar:
        ld l, (ix + SHIP_FUEL)
        ld h, (ix + SHIP_FUEL + 1)
        ld de, 0 + (1 << FUEL_BAR_SHIFT) - 1     ; written so for pasmo
        add hl, de
        ex de, hl
        ld b, FUEL_BAR_SHIFT
        call motion_shift_down
        ld a, e
        ret

; One update. IX = a ship record, HL = an input record, A = not 0 while the laser is on: the
; keys belong to its cursor, so the ship only drifts. Changes AF, BC, DE and HL.
ship_update:
        PROC
        LOCAL unlocked, safe_done, not_left, not_right, coast, fuel_left, move_it
        bit 0, (ix + SHIP_FLAGS)        ; FLAG_ACTIVE
        ret z
        or a
        ld c, 0                         ; C = the actions held
        jr nz, unlocked
        ld c, (hl)                      ; INPUT_HELD
unlocked:
        ld a, (ix + SHIP_SAFE)
        or a
        jr z, safe_done
        dec (ix + SHIP_SAFE)
safe_done:
        ld a, (ix + SHIP_ANGLE)
        bit 2, c                        ; ACTION_LEFT
        jr z, not_left
        dec a
not_left:
        bit 3, c                        ; ACTION_RIGHT
        jr z, not_right
        inc a
not_right:
        and ANGLE_STEPS - 1
        ld (ix + SHIP_ANGLE), a

        bit 0, c                        ; ACTION_UP
        jr z, coast
        ld a, (ix + SHIP_FUEL)          ; with the tank empty the engine does nothing
        or (ix + SHIP_FUEL + 1)
        jr z, coast
        ld l, (ix + SHIP_FUEL)
        ld h, (ix + SHIP_FUEL + 1)
        ld de, FUEL_THRUST_USE
        or a
        sbc hl, de
        jr nc, fuel_left
        ld hl, 0
fuel_left:
        ld (ix + SHIP_FUEL), l
        ld (ix + SHIP_FUEL + 1), h
        set 1, (ix + SHIP_FLAGS)        ; FLAG_THRUSTING

        ; Angle 0 points up and angles increase clockwise.
        ld a, (ix + SHIP_ANGLE)
        call ship_push                  ; DE = the push to the right
        ld l, (ix + SHIP_DX)
        ld h, (ix + SHIP_DX + 1)
        add hl, de
        call ship_limit
        ld (ix + SHIP_DX), l
        ld (ix + SHIP_DX + 1), h
        ld a, (ix + SHIP_ANGLE)
        add a, ANGLE_STEPS / 4
        and ANGLE_STEPS - 1
        call ship_push                  ; DE = the push upwards
        ld l, (ix + SHIP_DY)
        ld h, (ix + SHIP_DY + 1)
        or a
        sbc hl, de
        call ship_limit
        ld (ix + SHIP_DY), l
        ld (ix + SHIP_DY + 1), h
        jr move_it
coast:
        res 1, (ix + SHIP_FLAGS)
        ld l, (ix + SHIP_DX)
        ld h, (ix + SHIP_DX + 1)
        call ship_drag
        call ship_limit
        ld (ix + SHIP_DX), l
        ld (ix + SHIP_DX + 1), h
        ld l, (ix + SHIP_DY)
        ld h, (ix + SHIP_DY + 1)
        call ship_drag
        call ship_limit
        ld (ix + SHIP_DY), l
        ld (ix + SHIP_DY + 1), h
move_it:
        push ix
        pop hl
        jp motion_move
        ENDP

; DE = the thrust from the sine of angle step A. Changes AF, B and HL.
ship_push:
        ld e, a
        ld d, 0
        ld hl, SIN_TABLE
        add hl, de
        ld e, (hl)
        ld a, e                         ; DE = the signed byte
        rla
        sbc a, a
        ld d, a
        ld b, SHIP_THRUST_SHIFT
        jp motion_shift_down

; Slows the speed in HL by a fraction of itself, and by at least 1 so that it reaches zero.
; Changes AF, B and DE.
ship_drag:
        PROC
        LOCAL slow
        ld a, h
        or l
        ret z
        ld d, h
        ld e, l
        ld b, SHIP_DRAG_SHIFT
        call motion_shift_down          ; DE = the loss, with the speed's sign
        ld a, d
        or e
        jr nz, slow
        inc de                          ; 1
        bit 7, h
        jr z, slow
        ld de, 0xFFFF                   ; -1
slow:
        or a
        sbc hl, de
        ret
        ENDP

; Holds the speed in HL within SHIP_MAX_SPEED either way. Changes AF and DE.
ship_limit:
        PROC
        LOCAL backwards
        bit 7, h
        jr nz, backwards
        ld de, SHIP_MAX_SPEED + 1
        or a
        sbc hl, de
        add hl, de                      ; carry set again if HL was the smaller
        ret c
        ld hl, SHIP_MAX_SPEED
        ret
backwards:
        ld de, 0 - SHIP_MAX_SPEED
        or a
        sbc hl, de
        add hl, de
        ret nc
        ex de, hl
        ret
        ENDP
