; Turns the keyboard into the input bytes, once per update, as js/platform/input.js.
; Needs game/input.asm.
;
; A half row is read from port 0xFE with its select byte on the high address lines. Its bits
; 0-4 are the five keys, outermost first, and a pressed key reads as 0.

        IN_SLOW_RAM
; Forgets what was down. Call once. Changes AF.
input_init:
        xor a
        ld (input_down), a
        ret
        IN_FAST_RAM

; HL = an input record to fill for one update. Changes AF, B, DE and HL.
input_read:
        push hl
        call input_scan
        pop hl

; The same from the half rows already in input_rows.
input_apply:
        PROC
        LOCAL next, up
        push hl
        ld hl, input_keys
        ld bc, 0x0800                   ; B = keys, C = the actions found down
next:
        ld e, (hl)                      ; where this key's half row is
        inc hl
        ld d, (hl)
        inc hl
        ld a, (de)
        and (hl)                        ; the key's bit
        inc hl
        jr nz, up
        ld a, c
        or (hl)
        ld c, a
up:
        inc hl
        djnz next
        ld a, (input_down)              ; pressed: down now, and not last time
        cpl
        and c
        ld b, a
        ld a, c
        ld (input_down), a
        pop hl
        ld (hl), c                      ; INPUT_HELD
        inc hl
        ld (hl), b                      ; INPUT_PRESSED
        dec hl
        ret
        ENDP

; Read the four half rows the game uses. Changes AF, B, DE and HL.
input_scan:
        PROC
        LOCAL next
        ld hl, input_selects
        ld de, input_rows
        ld b, 4
next:
        ld a, (hl)
        in a, (0xFE)
        ld (de), a
        inc hl
        inc de
        djnz next
        ret
        ENDP

input_selects:  DEFB 0xFD, 0xFB, 0xBF, 0x7F     ; A-G, Q-T, Enter-H, Space-B
input_rows:     DEFB 0xFF, 0xFF, 0xFF, 0xFF
input_down:     DEFB 0

input_keys:                             ; half row, bit, action
        DEFW input_rows + 1
        DEFB 0x02, ACTION_UP            ; W
        DEFW input_rows
        DEFB 0x02, ACTION_DOWN          ; S
        DEFW input_rows
        DEFB 0x01, ACTION_LEFT          ; A
        DEFW input_rows
        DEFB 0x04, ACTION_RIGHT         ; D
        DEFW input_rows + 3
        DEFB 0x01, ACTION_FIRE          ; Space
        DEFW input_rows + 2
        DEFB 0x02, ACTION_LASER         ; L
        DEFW input_rows + 1
        DEFB 0x08, ACTION_ROCKET_TYPE   ; R
        DEFW input_rows + 3
        DEFB 0x04, ACTION_MOTHERSHIP    ; M
