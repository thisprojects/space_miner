; The title music player, as js/game/music.js. It is ticked once a frame (50 Hz) and leaves in
; its record the values for AY registers 0-10, which sound_flush writes to the chip.
; Needs constants.asm and structs.asm. The tune is packed by tools/music.js.

        IN_SLOW_RAM

; HL = the music record, DE = a tune. One frame. Changes AF, BC, DE, HL, IX and IY.
music_tick:
        PROC
        LOCAL running, clear, channels, counting
        ld (mu_tune), de
        push hl
        pop ix                          ; IX = the record
        ld a, (ix + MUS_ON)
        or a
        jr nz, running
        ld b, MUS_SIZE                  ; start the tune from the beginning
        xor a
clear:
        ld (hl), a
        inc hl
        djnz clear
        ld (ix + MUS_ON), 1
        ld (ix + MUS_REGS + 7), 0xFF
        ld a, 0xFF                      ; no volume given
        ld (ix + MUS_CHANNELS + MUSC_NEXT_VOLUME), a
        ld (ix + MUS_CHANNELS + MUSC_SIZE + MUSC_NEXT_VOLUME), a
        ld (ix + MUS_CHANNELS + 2 * MUSC_SIZE + MUSC_NEXT_VOLUME), a
        call music_load
running:
        ld a, (ix + MUS_TICK)
        or a
        jr nz, counting
        call music_row
        ld hl, (mu_tune)
        ld a, (hl)                      ; ticks in a row
        ld (ix + MUS_TICK), a
counting:
        dec (ix + MUS_TICK)
        jp music_volumes
        ENDP

; A = a place in the header. Returns in HL the address of the part of the tune whose offset is
; there. Changes AF, DE and HL.
music_part:
        ld e, a
        ld d, 0
        ld hl, (mu_tune)
        add hl, de
        ld e, (hl)
        inc hl
        ld d, (hl)
        ld hl, (mu_tune)
        add hl, de
        ret

; IX = the record. Points the channels at the pattern now in the order. Changes AF, BC, DE,
; HL and IY.
music_load:
        PROC
        LOCAL next
        ld a, TUNE_ORDER
        call music_part
        ld e, (ix + MUS_ORDER)
        ld d, 0
        add hl, de
        ld a, (hl)                      ; the pattern's number
        push af
        ld a, TUNE_PATTERNS
        call music_part
        pop af
        ex de, hl                       ; DE = the patterns
        ld l, a
        ld h, 0
        ld c, a
        ld b, h
        add hl, hl
        add hl, hl
        add hl, hl
        sbc hl, bc                      ; 7 bytes each (the adds left carry clear)
        add hl, de
        ld a, (hl)
        ld (ix + MUS_ROWS), a
        inc hl
        push ix
        pop iy
        ld de, MUS_CHANNELS
        add iy, de
        ld b, SOUND_CHANNELS
        ld de, MUSC_SIZE
next:
        ld a, (hl)
        ld (iy + MUSC_AT), a
        inc hl
        ld a, (hl)
        ld (iy + MUSC_AT + 1), a
        inc hl
        ld (iy + MUSC_WAIT), 0
        add iy, de
        djnz next
        ret
        ENDP

; IX = the record. Plays one row of every channel, then moves on. Changes AF, BC, DE, HL, IY.
music_row:
        PROC
        LOCAL next, store
        push ix
        pop iy
        ld de, MUS_CHANNELS
        add iy, de                      ; IY = the channel
        ld c, 0                         ; C = its first tone register
next:
        push bc
        call music_read_row
        ld de, MUSC_SIZE
        add iy, de
        pop bc
        inc c
        inc c
        ld a, c
        cp 2 * SOUND_CHANNELS
        jr nz, next
        dec (ix + MUS_ROWS)
        ret nz
        ld hl, (mu_tune)
        inc hl                          ; the header's second byte: the length of the order
        ld a, (ix + MUS_ORDER)
        inc a
        cp (hl)
        jr nz, store
        xor a
store:
        ld (ix + MUS_ORDER), a
        jp music_load
        ENDP

; IX = the record, IY = a channel, C = its first tone register. One row: instrument and volume
; bytes, up to a note, a note off or a wait. Changes AF, BC, DE and HL.
music_read_row:
        PROC
        LOCAL read, code, not_volume, not_wait, note, playing
        ld a, (iy + MUSC_WAIT)
        or a
        jr z, read
        dec (iy + MUSC_WAIT)
        ret
read:
        ld hl, (mu_tune)
        ld e, (iy + MUSC_AT)
        ld d, (iy + MUSC_AT + 1)
        add hl, de
code:
        ld a, (hl)
        inc hl
        cp TUNE_INSTRUMENT
        jr c, playing
        cp TUNE_VOLUME
        jr c, not_volume
        and 15
        ld (iy + MUSC_NEXT_VOLUME), a
        jr code
not_volume:
        and 15
        ld (iy + MUSC_INSTRUMENT), a
        jr code
playing:
        ld b, a                         ; B = the note, note off or wait
        ld de, (mu_tune)
        or a
        sbc hl, de
        ld (iy + MUSC_AT), l
        ld (iy + MUSC_AT + 1), h
        ld a, b
        cp TUNE_WAIT
        jr c, not_wait
        and 63
        dec a
        ld (iy + MUSC_WAIT), a
        ret
not_wait:
        cp TUNE_NOTE_OFF
        jr nz, note
        ld (iy + MUSC_ACTIVE), 0
        ret
note:
        ld (iy + MUSC_ACTIVE), 1
        ld a, (iy + MUSC_NEXT_VOLUME)
        ld (iy + MUSC_VOLUME), a
        ld (iy + MUSC_NEXT_VOLUME), 0xFF
        ld (iy + MUSC_STEP), 0
        ld a, TUNE_PERIODS
        call music_part                 ; HL = the periods
        ld e, b
        ld d, 0
        add hl, de
        add hl, de
        ld e, (hl)
        inc hl
        ld d, (hl)                      ; DE = the note's period
        push ix
        pop hl
        ld a, c
        add a, MUS_REGS
        ld c, a
        ld b, 0
        add hl, bc
        ld (hl), e
        inc hl
        ld (hl), d
        ret
        ENDP

; IX = the record. Sets the volume registers and the mixer, and moves the envelopes on.
; Changes AF, BC, DE, HL and IY.
music_volumes:
        PROC
        LOCAL next, silent, output, fixed, stepped
        push ix
        pop iy
        ld de, MUS_CHANNELS
        add iy, de                      ; IY = the channel
        ld bc, 0x01F8                   ; B = its bit in the mixer, C = the mixer: noise off
        push ix
        pop hl
        ld de, MUS_REGS + 8
        add hl, de                      ; HL = its volume register
next:
        ld a, (iy + MUSC_ACTIVE)
        or a
        jr z, silent
        ld a, (iy + MUSC_VOLUME)
        cp 0xFF
        jr nz, output
        push hl
        ld a, TUNE_INSTRUMENTS
        call music_part                 ; HL = the instruments
        ld a, (iy + MUSC_INSTRUMENT)
        ld e, a
        ld d, 0
        add hl, de                      ; 17 bytes each: once, and 16 times
        add a, a
        add a, a
        add a, a
        add a, a
        ld e, a
        add hl, de
        push hl                         ; the instrument: its loop, then 16 volumes
        ld e, (iy + MUSC_STEP)
        add hl, de
        inc hl
        ld d, (hl)                      ; D = the volume at this step
        pop hl
        ld a, e
        cp 15
        jr nz, fixed
        ld a, (hl)                      ; back to the loop step
        jr stepped
fixed:
        inc a
stepped:
        ld (iy + MUSC_STEP), a
        ld a, d
        pop hl
        jr output
silent:
        ld a, c
        or b
        ld c, a
        xor a
output:
        ld (hl), a
        inc hl
        ld de, MUSC_SIZE
        add iy, de
        sla b
        ld a, b
        cp 1 << SOUND_CHANNELS
        jr nz, next
        ld (ix + MUS_REGS + 7), c
        ret
        ENDP

mu_tune:    DEFW 0                      ; scratch for music_tick
        IN_FAST_RAM
