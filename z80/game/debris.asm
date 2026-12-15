; Pieces thrown off the ship when it hits something, as js/game/debris.js. For show only. There
; is one set: a collision cannot follow another sooner than it lasts.
; Needs constants.asm and structs.asm.

; HL = the debris record, B, C = x, y of the ship. Starts a new set. Changes A and HL.
debris_start:
        ld (hl), FLAG_ACTIVE
        inc hl
        ld (hl), b                      ; DEBRIS_X
        inc hl
        ld (hl), c                      ; DEBRIS_Y
        inc hl
        ld (hl), 0                      ; DEBRIS_AGE
        ret

; HL = the debris record. Ages it, and clears it once it has flown for DEBRIS_UPDATES. Changes AF
; and HL.
debris_update:
        PROC
        LOCAL done
        bit 0, (hl)
        ret z
        push hl
        inc hl
        inc hl
        inc hl                          ; DEBRIS_AGE
        ld a, (hl)
        inc a
        cp DEBRIS_UPDATES
        jr z, done
        ld (hl), a
        pop hl
        ret
done:
        pop hl
        ld (hl), 0
        ret
        ENDP
