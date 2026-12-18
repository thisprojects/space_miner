; The ring that shows where a rocket went off, as js/game/explosion.js. It is for show only: the
; damage is done by rocket_blast_all, once.
; Needs constants.asm, structs.asm and pool.asm.

; HL = the pool of explosions, A = how many rings the flown ship's blast shows (fleet_rings).
; Ages every ring and frees those that have been shown in full. Changes AF, BC, DE, HL and IX.
explosion_update_all:
        PROC
        LOCAL next, skip, free
        ld c, a
        ld b, MAX_EXPLOSIONS
        ld de, EXPLOSION_SIZE
next:
        bit 0, (hl)
        jr z, skip
        push hl
        pop ix
        ld a, (ix + EXPLOSION_AGE)
        inc a
        cp c
        jr z, free
        ld (ix + EXPLOSION_AGE), a
        jr skip
free:
        ld (ix + EXPLOSION_FLAGS), 0
skip:
        add hl, de
        djnz next
        ret
        ENDP

; HL = the pool of explosions, B, C = x, y. A ring there; with the pool full there is none.
; Changes AF, BC, DE and HL.
explosion_at:
        ld d, b
        ld e, c
        ld b, MAX_EXPLOSIONS
        ld c, EXPLOSION_SIZE
        push de
        call pool_allocate
        pop de
        ret c
        inc hl                          ; EXPLOSION_X
        ld (hl), d
        inc hl
        ld (hl), e                      ; EXPLOSION_Y
        ret

; HL = the pool of explosions, DE = the pool of rockets. Starts a ring for each rocket that has
; just gone off; with the pool full there is no ring, though the blast still happens. Changes
; AF, BC, DE, HL and IX.
explosion_start:
        PROC
        LOCAL next, skip
        ld (explosion_pool), hl
        push de
        pop ix
        ld b, MAX_ROCKETS
next:
        ld a, (ix + ROCKET_FLAGS)
        and FLAG_ACTIVE | FLAG_EXPLODED
        cp FLAG_ACTIVE | FLAG_EXPLODED
        jr nz, skip
        push bc
        ld b, (ix + ROCKET_X)
        ld c, (ix + ROCKET_Y)
        ld hl, (explosion_pool)
        call explosion_at
        pop bc
skip:
        ld de, ROCKET_SIZE
        add ix, de
        djnz next
        ret
        ENDP

explosion_pool:     DEFW 0
