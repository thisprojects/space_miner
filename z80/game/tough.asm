; The tough asteroids' cycle, as js/game/tough.js. In a zone with a time (TOUGH_AFTER), the
; asteroids turn tough after that many seconds of play: rockets cannot break them, only the Tank's
; plough can. The next wave is tough, and when it is cleared normal waves come again and the time
; starts over, longer (TOUGH_GAP).
; Needs constants.asm, structs.asm and tables.asm; the program defines `tough` (a TOUGH_SIZE record).

TOUGH_OFF           EQU 0       ; in TOUGH_ARMED: normal asteroids, the time counting
TOUGH_NEXT          EQU 1       ; the next wave is tough
TOUGH_OUT           EQU 2       ; the tough wave has been sent

; A new game, level or zone: not armed, and the time at nothing. Changes AF, B and HL.
tough_reset:
        PROC
        LOCAL zero
        ld hl, tough
        ld b, TOUGH_SIZE
        xor a
zero:
        ld (hl), a
        inc hl
        djnz zero
        ret
        ENDP

; A tough wave has been cleared: normal asteroids, and the time starts over, at the longer gap.
; Changes AF, B and HL.
tough_restart:
        call tough_reset
        ld a, 1
        ld (tough + TOUGH_LATER), a
        ret

; One update of play, in zone A (the number). Counts the seconds in a zone that has a time; TOUGH_ALERT is 1 for the update
; in which it runs out, and TOUGH_PLINK is cleared for this update's blasts. Changes AF, BC, DE and
; HL.
tough_update:
        PROC
        LOCAL got, second
        ld e, a
        ld d, 0
        xor a
        ld (tough + TOUGH_ALERT), a
        ld (tough + TOUGH_PLINK), a
        ld hl, TOUGH_AFTER
        ld a, (tough + TOUGH_LATER)
        or a
        jr z, got
        ld hl, TOUGH_GAP
got:
        add hl, de
        ld c, (hl)                      ; C = the seconds to wait: 0 for never
        ld a, c
        or a
        ret z
        ld a, (tough + TOUGH_ARMED)
        or a
        ret nz
        ld a, (tough + TOUGH_TICKS)
        inc a
        cp UPDATE_HZ
        jr z, second
        ld (tough + TOUGH_TICKS), a
        ret
second:
        xor a
        ld (tough + TOUGH_TICKS), a
        ld a, (tough + TOUGH_SECONDS)
        inc a
        ld (tough + TOUGH_SECONDS), a
        cp c
        ret nz
        ld a, TOUGH_NEXT
        ld (tough + TOUGH_ARMED), a
        ld a, 1
        ld (tough + TOUGH_ALERT), a
        ret
        ENDP
