; Only for testing the record helper: adds the ship's DX to its X. IX points at the ship.
trivial_add:
        ld a, (ix + SHIP_X)
        add a, (ix + SHIP_DX)
        ld (ix + SHIP_X), a
        ld a, (ix + SHIP_X + 1)
        adc a, (ix + SHIP_DX + 1)
        ld (ix + SHIP_X + 1), a
        ret
