; What is touching what, as js/game/collision.js. Box checks and tables: no multiply, no
; square root. Distances are bytes: across wraps at 256, down at PLAYFIELD_HEIGHT.
; Needs constants.asm, structs.asm and tables.asm.

; A = a signed byte, returned as its size (0-128, unsigned). Changes AF.
collision_abs:
        or a
        ret p
        neg
        ret

; B = from, C = to (both 0 to PLAYFIELD_HEIGHT - 1): returns A = how far down it is, a signed
; byte, the shorter way round. B and C are kept. Changes AF.
collision_down:
        PROC
        LOCAL below, done
        ld a, c
        sub b
        jr c, below
        cp PLAYFIELD_HEIGHT / 2
        ret c
        sub PLAYFIELD_HEIGHT
        ret
below:
        cp 256 - PLAYFIELD_HEIGHT / 2   ; from -80 up, as it is
        ret nc
        add a, PLAYFIELD_HEIGHT
        ret
        ENDP

; B, C = x, y; D, E = x2, y2; H = the radius. Returns carry set if x2, y2 is within the radius
; of x, y both across and down. Changes AF, BC and L.
collision_near:
        PROC
        LOCAL miss
        ld a, d
        sub b
        call collision_abs
        ld l, a
        ld a, h
        cp l
        jr c, miss
        ld b, c
        ld c, e
        call collision_down
        call collision_abs
        ld l, a
        ld a, h
        cp l
        jr c, miss
        scf
        ret
miss:
        or a
        ret
        ENDP

; B, C = x, y of a blast; D, E = x2, y2; A = the blast size (0 to BLAST_SIZE_MAX). Returns carry
; set if the point is within the blast. Changes AF, BC, DE and HL.
collision_in_blast:
        PROC
        LOCAL miss
        ld l, a                         ; L = the size
        ld a, d
        sub b
        call collision_abs
        ld d, a                         ; D = across
        ld b, c
        ld c, e
        call collision_down
        call collision_abs
        ld e, a                         ; E = down
        ld c, l
        ld b, 0                         ; BC = the size
        ld hl, BLAST_RADII
        add hl, bc
        ld a, (hl)
        cp e
        jr c, miss                      ; further down than the radius
        ld hl, BLAST_WIDTH_AT
        add hl, bc
        ld a, (hl)
        add a, e
        ld c, a                         ; BC = where its width for this height is
        ld hl, BLAST_WIDTHS
        add hl, bc
        ld a, (hl)                      ; the widest across at this height
        cp d
        jr c, miss
        scf
        ret
miss:
        or a
        ret
        ENDP

; IX = an asteroid, B, C = x, y of a point. Returns A = the position (0-3) of the quarter at
; the point, or 255 if the point misses it or that quarter has gone. Changes AF, BC, DE, HL.
collision_quarter_at:
        PROC
        LOCAL miss, left, near_down, shift
        ld a, b
        sub (ix + AST_X + 1)
        ld e, a                         ; E = across
        ld b, (ix + AST_Y + 1)
        call collision_down
        ld d, a                         ; D = down
        ld a, e
        call collision_abs
        cp 16
        jr nc, miss
        ld l, a
        ld a, d
        call collision_abs
        cp 16
        jr nc, miss
        rlca
        rlca
        rlca
        rlca
        or l
        ld c, a
        ld b, 0
        ld hl, HIT_TABLE
        add hl, bc
        ld a, (hl)                      ; the angle clockwise from up, 0-8
        or a
        jp m, miss
        ld c, a
        ld a, d                         ; below the centre: the angle from down
        or a
        ld a, c
        jr z, near_down
        jp m, near_down
        ld a, ANGLE_STEPS / 2
        sub c
near_down:
        bit 7, e
        jr z, left
        ld c, a
        ld a, ANGLE_STEPS
        sub c
left:
        sub (ix + AST_ANGLE)
        and ANGLE_STEPS - 1
        rrca
        rrca
        rrca
        and 3                           ; the position, 0-3
        ld c, a
        ld b, a
        inc b
        ld a, (ix + AST_MASK)
shift:
        rrca
        djnz shift
        jr nc, miss
        ld a, c
        ret
miss:
        ld a, 255
        ret
        ENDP

; IX = an asteroid, A = a quarter position 0-3. Returns D, E = x, y of the middle of that
; quarter, wrapped onto the playfield. Changes AF, B, DE and HL.
collision_quarter_centre:
        PROC
        LOCAL negative, placed
        rlca
        rlca
        rlca
        add a, ANGLE_STEPS / 8
        add a, (ix + AST_ANGLE)
        and ANGLE_STEPS - 1
        add a, a
        ld e, a
        ld d, 0
        ld hl, QUARTER_CENTRE
        add hl, de
        ld a, (ix + AST_X + 1)
        add a, (hl)
        ld d, a                         ; across
        inc hl
        ld b, (hl)
        ld a, (ix + AST_Y + 1)
        bit 7, b
        jr nz, negative
        add a, b
        cp PLAYFIELD_HEIGHT
        jr c, placed
        sub PLAYFIELD_HEIGHT
        jr placed
negative:
        add a, b
        jr c, placed
        add a, PLAYFIELD_HEIGHT
placed:
        ld e, a
        ret
        ENDP

; IX = an asteroid, B, C = x, y of a blast, A = its size. Returns A = a mask of the quarters
; whose middle is within it. Changes AF, BC, DE, HL.
collision_quarters_within:
        PROC
        LOCAL next, bit_loop, bit_done, skip, shift_up
        ld (collision_size), a
        ld (collision_blast), bc
        xor a
        ld (collision_hit), a
        ld (collision_position), a
next:
        ld a, (collision_position)
        ld c, a
        ld b, a
        inc b
        ld a, (ix + AST_MASK)
bit_loop:
        rrca
        djnz bit_loop
        jr nc, skip                     ; that quarter has gone
        ld a, c
        call collision_quarter_centre
        ld bc, (collision_blast)
        ld a, (collision_size)
        call collision_in_blast
        jr nc, skip
        ld a, (collision_position)
        ld b, a
        inc b
        ld a, 1
shift_up:
        dec b
        jr z, bit_done
        add a, a
        jr shift_up
bit_done:
        ld hl, collision_hit
        or (hl)
        ld (hl), a
skip:
        ld a, (collision_position)
        inc a
        ld (collision_position), a
        cp 4
        jr nz, next
        ld a, (collision_hit)
        ret
        ENDP

collision_blast:    DEFW 0              ; arguments and results of quarters_within
collision_hit:      DEFB 0
collision_size:     DEFB 0
collision_position: DEFB 0
