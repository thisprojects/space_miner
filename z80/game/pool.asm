; A fixed number of records of one type, as js/game/pool.js. A record is in use when bit 0
; of its first byte (FLAG_ACTIVE at REC_FLAGS) is set.
; A pool is given as HL = its first record, B = how many (1 or more), C = bytes in each.

; Takes the first free record, zeroes it and marks it active. Returns carry clear and
; HL = the record, or carry set if the pool is full. Changes AF, BC, DE, HL.
pool_allocate:
        PROC
        LOCAL next, found, zero
        ld e, c
        ld d, 0
next:
        bit 0, (hl)
        jr z, found
        add hl, de
        djnz next
        scf
        ret
found:
        push hl
        ld b, c
zero:
        ld (hl), d                      ; 0
        inc hl
        djnz zero
        pop hl
        ld (hl), FLAG_ACTIVE
        or a
        ret
        ENDP

; Frees the record at HL.
pool_free:
        ld (hl), 0
        ret

; Frees every record. Changes B, DE, HL.
pool_clear:
        PROC
        LOCAL next
        ld e, c
        ld d, 0
next:
        call pool_free
        add hl, de
        djnz next
        ret
        ENDP

; Returns A = the number of records in use. Changes AF, B, DE, HL.
pool_active_count:
        PROC
        LOCAL next, skip
        ld e, c
        ld d, 0
        xor a
next:
        bit 0, (hl)
        jr z, skip
        inc a
skip:
        add hl, de
        djnz next
        ret
        ENDP
