; The sound effects player, as js/game/effects.js. Game code asks for an effect by number;
; each update turns the effects now playing into values for the AY registers 0-10, which
; sound_flush (platform/sound.asm) writes to the chip.
; Needs constants.asm and structs.asm.

        IN_SLOW_RAM
; HL = the effects record. Every channel free and the chip silent. Changes AF, BC and HL.
effects_reset:
        PROC
        LOCAL clear
        ld b, SND_SIZE
        xor a
clear:
        ld (hl), a
        inc hl
        djnz clear
        ld de, SND_REGS + 7 - SND_SIZE  ; back from the end to the mixer, register 7
        add hl, de
        ld (hl), 0xFF                   ; all tone and noise off
        ret
        ENDP
        IN_FAST_RAM

; HL = the effects record, DE = an effect table, A = the effect's number. Starts it unless it
; is already playing. It takes a free channel, or the channel playing the lowest priority if
; that is lower than its own, and is dropped otherwise. Carry set if it started. Changes AF,
; BC, DE, HL and IX.
effects_request:
        PROC
        LOCAL scan, busy, tested, next, none
        ld (er_table), de
        push hl
        pop ix                          ; IX = channel 0, which is the start of the record
        inc a
        ld c, a                         ; C = the effect's number + 1
        dec a
        ld l, a
        ld h, 0
        add hl, hl
        add hl, hl
        add hl, hl                      ; x FX_SIZE
        add hl, de
        ld (er_entry), hl
        ld b, (hl)                      ; B = its priority
        ld d, 255                       ; D = the lowest priority found so far
        ld hl, 0
        ld (er_pick), hl                ; the channel it is on, none yet
        ld e, SOUND_CHANNELS
scan:
        ld a, (ix + CHAN_EFFECT)
        cp c
        jr z, none                      ; already playing
        or a
        jr nz, busy
        jr tested                       ; a free channel ranks 0, and A is 0
busy:
        dec a
        ld l, a
        ld h, 0
        add hl, hl
        add hl, hl
        add hl, hl
        push de
        ld de, (er_table)
        add hl, de
        pop de
        ld a, (hl)                      ; the priority of what it plays
tested:
        cp d
        jr nc, next                     ; not lower than the best so far
        ld d, a
        ld (er_pick), ix
next:
        push de
        ld de, CHAN_SIZE
        add ix, de
        pop de
        dec e
        jr nz, scan
        ld a, d
        cp b
        jr nc, none                     ; nothing lower than the new effect
        ld ix, (er_pick)
        ld hl, (er_entry)
        ld (ix + CHAN_EFFECT), c
        inc hl
        ld a, (hl)                      ; FX_LENGTH
        ld (ix + CHAN_LEFT), a
        inc hl
        ld a, (hl)                      ; FX_PERIOD
        ld (ix + CHAN_PERIOD), a
        inc hl
        ld a, (hl)
        ld (ix + CHAN_PERIOD + 1), a
        inc hl
        inc hl                          ; past FX_SLOPE
        ld a, (hl)                      ; FX_VOLUME
        ld (ix + CHAN_VOLUME), a
        inc hl
        ld a, (hl)                      ; FX_FADE
        ld (ix + CHAN_FADE), a
        scf
        ret
none:
        and a
        ret
        ENDP

; HL = the effects record, DE = the effect table. One update: sets the registers from the
; channels as they are, then moves each effect on. The noise has one period for all three
; channels; the last channel with noise sets it. Changes AF, BC, DE, HL, IX and IY.
effects_update:
        PROC
        LOCAL no_noise
        ld (eu_table), de
        push hl
        pop ix                          ; IX = channel 0
        ld de, SND_REGS
        add hl, de
        ld (eu_tone), hl                ; register 0
        ld de, 8
        add hl, de
        ld (eu_volume), hl              ; register 8
        xor a
        ld (eu_noise), a
        call effects_channel
        ld b, a                         ; B = the mixer bits so far (effects_channel leaves B alone)
        ld de, CHAN_SIZE
        add ix, de
        call effects_channel
        add a, a
        or b
        ld b, a
        ld de, CHAN_SIZE
        add ix, de
        call effects_channel
        add a, a
        add a, a
        or b
        or 0xC0                         ; the two top bits are always set
        ld b, a
        ld hl, (eu_tone)                ; now register 6
        ld a, (eu_noise)
        or a
        jr z, no_noise
        ld (hl), a
no_noise:
        inc hl
        ld (hl), b                      ; register 7, the mixer
        ret
        ENDP

; IX = a channel. Sets its registers, moves it on, and returns in A its bits for the mixer: bit 0
; is set if it has no tone and bit 3 if it has no noise. Changes AF, C, DE, HL and IY.
effects_channel:
        PROC
        LOCAL active, pitched, loud, no_echo, no_tone, no_noise, no_fade, still
        ld a, (ix + CHAN_EFFECT)
        or a
        jr nz, active
        ld hl, (eu_volume)
        ld (hl), a                      ; silent
        inc hl
        ld (eu_volume), hl
        ld hl, (eu_tone)
        inc hl
        inc hl
        ld (eu_tone), hl
        ld a, 0x09
        ret
active:
        dec a
        ld l, a
        ld h, 0
        add hl, hl
        add hl, hl
        add hl, hl
        ld de, (eu_table)
        add hl, de
        push hl
        pop iy                          ; IY = its effect
        ld e, (ix + CHAN_PERIOD)
        ld d, (ix + CHAN_PERIOD + 1)
        bit 7, (iy + FX_NOISE)          ; FX_OCTAVE
        jr z, pitched
        ld a, (ix + CHAN_LEFT)
        dec a
        and 4
        jr z, pitched
        srl d                           ; half the period: an octave up
        rr e
pitched:
        ld hl, (eu_tone)
        ld (hl), e
        inc hl
        ld (hl), d
        inc hl
        ld (eu_tone), hl
        ld a, (ix + CHAN_VOLUME)
        bit 6, (iy + FX_NOISE)          ; FX_GAPS
        jr z, loud
        bit 0, (ix + CHAN_LEFT)
        jr nz, loud
        xor a                           ; between two beeps
loud:
        bit 5, (iy + FX_NOISE)          ; FX_ECHO
        jr z, no_echo
        ld e, a
        ld a, (ix + CHAN_LEFT)
        dec a
        cpl
        and 3
        add a, a                        ; the dip: 0, 2, 4 or 6 over each run of 4 updates
        ld d, a
        ld a, e
        sub d
        jr nc, no_echo
        xor a
no_echo:
        ld hl, (eu_volume)
        ld (hl), a
        inc hl
        ld (eu_volume), hl
        ld c, 0x09                      ; no tone and no noise, until found otherwise
        ld a, (iy + FX_PERIOD)
        or (iy + FX_PERIOD + 1)
        jr z, no_tone
        res 0, c
        ld l, (ix + CHAN_PERIOD)
        ld h, (ix + CHAN_PERIOD + 1)
        ld a, (iy + FX_SLOPE)
        ld e, a
        add a, a                        ; the sign into carry
        sbc a, a
        ld d, a                         ; DE = the slope, signed
        add hl, de
        ld a, h
        and 0x0F                        ; 12 bits
        ld h, a
        ld (ix + CHAN_PERIOD), l
        ld (ix + CHAN_PERIOD + 1), h
no_tone:
        ld a, (iy + FX_NOISE)
        and FX_NOISE_PERIOD
        jr z, no_noise
        ld (eu_noise), a
        res 3, c
no_noise:
        ld a, (iy + FX_FADE)
        or a
        jr z, no_fade
        dec (ix + CHAN_FADE)
        jr nz, no_fade
        ld (ix + CHAN_FADE), a          ; start the next run
        ld a, (ix + CHAN_VOLUME)
        or a
        jr z, no_fade
        dec a
        ld (ix + CHAN_VOLUME), a
no_fade:
        dec (ix + CHAN_LEFT)
        jr nz, still
        ld (ix + CHAN_EFFECT), 0        ; finished: the channel is free
still:
        ld a, c
        ret
        ENDP

er_table:   DEFW 0                      ; scratch for effects_request
er_entry:   DEFW 0
er_pick:    DEFW 0
eu_table:   DEFW 0                      ; scratch for effects_update
eu_tone:    DEFW 0
eu_volume:  DEFW 0
eu_noise:   DEFB 0
