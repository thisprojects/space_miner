; Passwords, as js/game/password.js: the game's progress as 16 letters of 5 bits, and back, and the entry of one
; with the game's own keys. Ten bytes: six of state, two zero, two of Fletcher checksum, each rotated left 3
; and XORed with a key (PASSWORD_KEY), and 5 bits to a letter (an index into PASSWORD_LETTERS).
; Works on the records `buildings`, `fleet`, `stats`, `input` and `password`, which main.asm defines.
; Needs constants.asm, structs.asm, input.asm, buildings.asm (NO_ZONE) and build-tables.asm.

        IN_HIGH_RAM

PASS_LETTERS        EQU 16
PASS_BYTES          EQU 10
CREDITS_MOST        EQU 63              ; hundreds of credits kept
TITLE_NEW           EQU 0               ; STATE_CURSOR on the title
TITLE_PASSWORD      EQU 1
TITLE_ENTRY         EQU 2               ; typing a password

; Zeroes the record: a new try starts clear. Changes AF, B and HL.
password_clear:
        PROC
        LOCAL zero
        ld hl, password
        ld b, PASS_SIZE
        xor a
zero:
        ld (hl), a
        inc hl
        djnz zero
        ret
        ENDP

; Keeps the 16 letters in `password` as the latest password, in `held`. Changes AF, BC, DE and HL.
password_hold:
        ld hl, password + PASS_TEXT
        ld de, held + PASS_TEXT
        ld bc, PASS_LETTERS
        ldir
        ld a, 1
        ld (held + HELD_FLAG), a
        ret

; Zeroes `password` and, if a password is held, fills it with those letters: the title's typing screen starts with it.
; Changes AF, BC, DE and HL.
password_recall:
        call password_clear
        ld a, (held + HELD_FLAG)
        or a
        ret z
        ld hl, held + PASS_TEXT
        ld de, password + PASS_TEXT
        ld bc, PASS_LETTERS
        ldir
        ret

; HL = credits (6 digits, 3 bytes). Returns A = the hundreds, at most CREDITS_MOST. Changes AF, BC, D and HL.
password_hundreds:
        PROC
        LOCAL most
        inc hl
        ld a, (hl)                      ; the thousands and hundreds digits
        inc hl
        ld c, (hl)                      ; the top two digits
        ld b, a
        and 15
        ld d, a                         ; the hundreds
        ld a, b
        rrca
        rrca
        rrca
        rrca
        and 15                          ; the thousands
        ld b, a
        add a, a
        add a, a
        add a, b                        ; 5 times
        add a, a                        ; 10 times
        add a, d
        ld d, a
        ld a, c
        or a
        jr nz, most
        ld a, d
        cp CREDITS_MOST + 1
        ret c
most:
        ld a, CREDITS_MOST
        ret
        ENDP

; HL = 8 bytes. Returns D and E = the two Fletcher sums. Changes AF, B and HL.
password_sum:
        PROC
        LOCAL sum
        ld de, 0
        ld b, 8
sum:
        ld a, (hl)
        add a, d
        ld d, a
        add a, e
        ld e, a
        inc hl
        djnz sum
        ret
        ENDP

; The state of the game as the first 8 bytes of `password_bytes`, then the 16 letters in `password`.
; Changes AF, BC, DE, HL and IX.
password_encode:
        PROC
        LOCAL zero, bytes, level, last
        ld hl, password_bytes
        ld b, PASS_BYTES + 1
        xor a
zero:
        ld (hl), a
        inc hl
        djnz zero
        ld hl, buildings + BUILD_LEVELS
        ld ix, password_bytes
        ld c, 4                         ; four bytes of 4 levels each
bytes:
        ld d, 0
        ld b, 4
level:
        srl d
        srl d
        ld a, (hl)
        inc hl
        and 3
        rrca
        rrca                            ; the level in the top two bits
        or d
        ld d, a
        djnz level
        ld (ix + 0), d
        inc ix
        dec c
        jr nz, bytes
        ld d, 0                         ; the last two levels, and the first of them at the bottom
        ld b, 2
last:
        srl d
        srl d
        ld a, (hl)
        inc hl
        and 3
        rrca
        rrca
        or d
        ld d, a
        djnz last
        srl d
        srl d
        srl d
        srl d
        ld a, (fleet + FLEET_OWNED)     ; the ships owned: not the Scout
        rrca
        and 7
        rlca
        rlca
        rlca
        rlca
        or d
        ld d, a
        ld a, (buildings + BUILD_ZONE)
        ld e, a
        rrca
        and 0x80                        ; the zone's lowest bit
        or d
        ld (ix + 0), a
        ld hl, stats + STATS_CREDITS
        call password_hundreds
        add a, a
        add a, a
        ld b, a
        ld a, e
        srl a                           ; the zone's upper two bits
        or b
        ld (password_bytes + 5), a
        jp password_seal
        ENDP

; Fills in the checksum of password_bytes, scrambles it, and writes the letters. Changes AF, BC, DE and HL.
password_seal:
        PROC
        LOCAL scramble, pack, shift
        ld hl, password_bytes
        call password_sum
        ld hl, password_bytes + 8
        ld (hl), d
        inc hl
        ld (hl), e
        ld hl, password_bytes
        ld de, PASSWORD_KEY
        ld b, PASS_BYTES
scramble:
        ld a, (hl)
        rlca
        rlca
        rlca
        ld c, a
        ld a, (de)
        xor c
        ld (hl), a
        inc hl
        inc de
        djnz scramble
        xor a
        ld (password_bytes + PASS_BYTES), a ; the window of the last letter runs past the end
        ld (password_at), a             ; the bit a letter starts at
        ld hl, password + PASS_TEXT
pack:
        ld a, (password_at)
        ld e, a
        rrca
        rrca
        rrca
        and 31                          ; the byte it is in
        ld c, a
        ld b, 0
        push hl
        ld hl, password_bytes
        add hl, bc
        ld b, (hl)                      ; BC = that byte and the next
        inc hl
        ld c, (hl)
        pop hl
        ld a, e
        and 7
        ld d, a
        ld a, 11
        sub d                           ; the letter is the 5 bits that many places up
        ld d, a
shift:
        srl b
        rr c
        dec d
        jr nz, shift
        ld a, c
        and 31
        ld (hl), a
        inc hl
        ld a, e
        add a, 5
        ld (password_at), a
        cp PASS_LETTERS * 5
        jr nz, pack
        ret
        ENDP

; The reverse of the sealing: the 16 letters of `password` into password_bytes, unscrambled (not checked).
; Changes AF, BC, DE and HL.
password_unseal:
        PROC
        LOCAL zero, unpack, shift, unscramble
        ld hl, password_bytes
        ld b, PASS_BYTES + 1
        xor a
zero:
        ld (hl), a
        inc hl
        djnz zero
        ld (password_at), a
        ld hl, password + PASS_TEXT
unpack:
        ld a, (hl)
        inc hl
        and 31
        ld c, a
        ld b, 0
        push hl
        ld a, (password_at)
        ld e, a
        and 7
        ld d, a
        ld a, 11
        sub d
        ld d, a
shift:
        sla c
        rl b
        dec d
        jr nz, shift
        ld a, e
        rrca
        rrca
        rrca
        and 31
        ld e, a
        ld d, 0
        ld hl, password_bytes
        add hl, de
        ld a, (hl)
        or b
        ld (hl), a
        inc hl
        ld a, (hl)
        or c
        ld (hl), a
        pop hl
        ld a, (password_at)
        add a, 5
        ld (password_at), a
        cp PASS_LETTERS * 5
        jr nz, unpack
        ld hl, password_bytes
        ld de, PASSWORD_KEY
        ld b, PASS_BYTES
unscramble:
        ld a, (de)
        xor (hl)
        rrca
        rrca
        rrca
        ld (hl), a
        inc hl
        inc de
        djnz unscramble
        ret
        ENDP

; A = a number of the 18 levels. Returns A = that level in password_bytes. Changes AF only.
password_level:
        PROC
        LOCAL more, test
        push bc
        push de
        push hl
        ld c, a
        rrca
        rrca
        and 63
        ld e, a
        ld d, 0
        ld hl, password_bytes
        add hl, de
        ld a, c
        and 3
        ld b, a
        inc b
        ld a, (hl)
        jr test
more:
        rrca
        rrca
test:
        djnz more
        and 3
        pop hl
        pop de
        pop bc
        ret
        ENDP

; Reads the letters in `password`. If they are a good code, puts the levels, the zones open, the ships on sale
; and owned, the zone and the credits into the game (a new one) and returns carry set. Otherwise changes
; nothing and returns carry clear. Changes AF, BC, DE and HL.
password_decode:
        PROC
        LOCAL bad, zones, check, tens, spread, next, more, test, nonext, write, left, left_test, beaten
        call password_unseal
        ld hl, password_bytes
        call password_sum
        ld a, (password_bytes + 8)
        cp d
        jp nz, bad
        ld a, (password_bytes + 9)
        cp e
        jp nz, bad
        ld a, (password_bytes + 6)
        ld hl, password_bytes + 7
        or (hl)
        jp nz, bad
        ld a, (password_bytes + 4)
        rlca
        and 1
        ld b, a
        ld a, (password_bytes + 5)
        and 3
        add a, a
        or b
        ld (password_zone), a
        cp ZONES
        jp nc, bad
        ld a, (password_bytes + 4)
        rrca
        rrca
        rrca
        rrca
        and 7
        ld (password_owned), a
        ld a, 1
        ld (password_open), a
        xor a
        ld (password_sale), a
        ld c, 0                         ; the zone
zones:
        ld a, c
        add a, a
        add a, c
        ld b, a                         ; the first of its three levels
        ld d, 3
check:
        ld a, b
        call password_level
        cp 3
        jr nz, next                     ; not complete
        inc b
        dec d
        jr nz, check
        ld hl, ZONE_NEXT
        ld e, c
        ld d, 0
        add hl, de
        ld a, (hl)
        cp NO_ZONE
        jr z, nonext
        ld b, a
        ld a, 1
        inc b
        jr test
more:
        add a, a
test:
        djnz more
        ld hl, password_open
        or (hl)
        ld (hl), a
nonext:
        ld hl, ZONE_SHIP
        ld e, c
        ld d, 0
        add hl, de
        ld a, (hl)
        ld hl, password_sale
        or (hl)
        ld (hl), a
next:
        inc c
        ld a, c
        cp ZONES
        jr nz, zones
        ld a, (password_zone)           ; the zone must be open
        ld b, a
        ld a, (password_open)
        inc b
        jr left_test
left:
        rrca
left_test:
        djnz left
        and 1
        jp z, bad
        ld a, (password_owned)          ; and the ships on sale
        add a, a
        ld b, a
        ld a, (password_sale)
        cpl
        and b
        jp nz, bad
        ld hl, buildings + BUILD_LEVELS
        ld c, 0
write:
        ld a, c
        call password_level
        ld (hl), a
        inc hl
        inc c
        ld a, c
        cp 18
        jr nz, write
        ld hl, buildings + BUILD_LEVELS + TURRET_ARMOURED_ZONE * BUILDINGS
        ld c, TURRET_ARMOURED_ZONE      ; a building in such a zone shows that a level was finished there
        xor a
        ld (buildings + BUILD_BEATEN), a
beaten:
        ld a, (hl)
        inc hl
        or (hl)
        inc hl
        or (hl)
        inc hl
        ld b, a
        or a
        ld a, c
        push hl
        ld hl, buildings
        call nz, buildings_beat
        pop hl
        inc c
        ld a, c
        cp ZONES
        jr nz, beaten
        ld a, (password_open)
        ld (buildings + BUILD_OPEN), a
        ld a, (password_sale)
        ld (buildings + BUILD_SALE), a
        ld a, (password_zone)
        ld (buildings + BUILD_ZONE), a
        ld a, (password_owned)
        add a, a
        or 1
        ld (fleet + FLEET_OWNED), a
        ld a, (password_bytes + 5)      ; the hundreds of credits, as digits: take off tens
        rrca
        rrca
        and 63
        ld b, 0
tens:
        cp 10
        jr c, spread
        sub 10
        inc b
        jr tens
spread:
        ld c, a
        ld a, b
        rlca
        rlca
        rlca
        rlca
        or c
        ld hl, stats + STATS_CREDITS
        ld (hl), 0
        inc hl
        ld (hl), a
        inc hl
        ld (hl), 0
        scf
        ret
bad:
        or a
        ret
        ENDP

; One update of the entry. Returns A = 1 if Space was pressed (the caller tries the code), 2 if M was (giving
; up), otherwise 0. Changes AF, BC, DE and HL.
password_entry:
        PROC
        LOCAL not_up, not_down, not_right, not_left, no_try
        ld a, (input + INPUT_PRESSED)
        ld c, a
        ld a, (password + PASS_POS)
        ld e, a
        ld d, 0
        ld hl, password + PASS_TEXT
        add hl, de
        bit 0, c                        ; ACTION_UP
        jr z, not_up
        ld a, (hl)
        inc a
        and 31
        ld (hl), a
not_up:
        bit 1, c                        ; ACTION_DOWN
        jr z, not_down
        ld a, (hl)
        dec a
        and 31
        ld (hl), a
not_down:
        bit 3, c                        ; ACTION_RIGHT
        jr z, not_right
        ld a, e
        cp PASS_LETTERS - 1
        jr nc, not_right
        inc e
not_right:
        bit 2, c                        ; ACTION_LEFT
        jr z, not_left
        ld a, e
        or a
        jr z, not_left
        dec e
not_left:
        ld a, e
        ld (password + PASS_POS), a
        ld a, 2
        bit 7, c                        ; ACTION_MOTHERSHIP
        ret nz
        ld a, 1
        bit 4, c                        ; ACTION_FIRE
        ret nz
        xor a
        ret
        ENDP

password_bytes:     DEFS PASS_BYTES + 1 ; the 10 bytes, and one more that the last letter's window reads
password_at:        DEFB 0              ; the bit a letter starts at
password_zone:      DEFB 0
password_owned:     DEFB 0
password_open:      DEFB 0
password_sale:      DEFB 0
        IN_FAST_RAM
