; 16-bit xorshift (shifts 7, 9, 8), as js/game/random.js: period 65535, never zero.
; HL points at the generator's 2 bytes of state, low byte first.

; Seeds with DE. A zero state would never change, so it becomes 1. Changes AF, DE.
random_seed:
        PROC
        LOCAL store
        ld a, d
        or e
        jr nz, store
        inc e
store:
        ld (hl), e
        inc hl
        ld (hl), d
        dec hl
        ret
        ENDP

; Returns DE = the next number, 1-65535. HL is kept. Changes AF.
random_next16:
        ld e, (hl)
        inc hl
        ld d, (hl)
        ld a, d                         ; x = x ^ (x << 7): the high byte
        rra
        ld a, e
        rra
        xor d
        ld d, a
        ld a, e                         ; x = x ^ (x >> 9), with bit 7 left from x << 7
        rra
        ld a, d
        rra
        xor e
        ld e, a
        xor d                           ; x = x ^ (x << 8)
        ld d, a
        ld (hl), d
        dec hl
        ld (hl), e
        ret
