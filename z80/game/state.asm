; Which screen the game is on, and the only changes allowed between them, as js/game/state.js.
; Needs structs.asm.

STATE_TITLE         EQU 0
STATE_PLAYING       EQU 1
STATE_RETURNING     EQU 2       ; counting down to the mothership
STATE_MENU          EQU 3       ; at the mothership
STATE_OVER          EQU 4
STATE_TALLY         EQU 5       ; the ore countdown
STATE_BUILD         EQU 6       ; the building screen: browser only, until it is ported
STATE_MAP           EQU 7       ; the zone map: browser only, until it is ported
STATE_COUNT         EQU 8       ; a mask is a byte: a ninth state would need 16 bits

; HL = the state record, A = the state to change to. Returns carry set if it changed. A change
; that is not allowed changes nothing. Changes AF, BC, DE.
state_change:
        PROC
        LOCAL rotate
        ld c, a
        push hl
        ld e, (hl)
        ld d, 0
        ld hl, state_allowed
        add hl, de
        ld a, (hl)                      ; a mask of the states this one can change to
        pop hl
        ld b, c
        inc b
rotate:
        rrca                            ; the carry ends as bit C
        djnz rotate
        ret nc
        ld (hl), c                      ; STATE_CURRENT
        inc hl
        ld (hl), 0                      ; STATE_TIMER
        dec hl
        scf
        ret
        ENDP

; HL = the state record, A = a length. Counts one update, and returns carry set once that many
; have passed. Changes AF and C.
state_wait:
        ld c, a
        inc hl
        ld a, (hl)                      ; STATE_TIMER
        inc a
        ld (hl), a
        dec hl
        cp c
        ccf
        ret

state_allowed:
        DEFB (1 << STATE_PLAYING) | (1 << STATE_MAP)
        DEFB (1 << STATE_RETURNING) | (1 << STATE_OVER)
        DEFB (1 << STATE_MENU) | (1 << STATE_TALLY) | (1 << STATE_OVER)
        DEFB (1 << STATE_PLAYING) | (1 << STATE_BUILD) | (1 << STATE_MAP)
        DEFB 1 << STATE_TITLE
        DEFB 1 << STATE_MENU
        DEFB 1 << STATE_MENU
        DEFB (1 << STATE_PLAYING) | (1 << STATE_MENU)
