; The stubs for the banked routines that only the mothership and a new game call. The game puts them in
; the slow block, which is always paged in, so they take no room in bank 2. Needs bank.asm (the macro),
; banks.asm (the addresses) and screen_port.
        IN_SLOW_RAM
        BANK_ENTRY mothership_deliver_cargo, 0, MOTHERSHIP_DELIVER_CARGO_AT
        BANK_ENTRY mothership_free_fuel, 0, MOTHERSHIP_FREE_FUEL_AT
        BANK_ENTRY mothership_buy_fuel, 0, MOTHERSHIP_BUY_FUEL_AT
        BANK_ENTRY mothership_buy_repair, 0, MOTHERSHIP_BUY_REPAIR_AT
        BANK_ENTRY buildings_reset, 0, BUILDINGS_RESET_AT
        BANK_ENTRY buildings_add_stock, 0, BUILDINGS_ADD_STOCK_AT
        BANK_ENTRY buildings_total, 0, BUILDINGS_TOTAL_AT
        BANK_ENTRY buildings_paid_points, 0, BUILDINGS_PAID_POINTS_AT
        BANK_ENTRY buildings_level_at, 0, BUILDINGS_LEVEL_AT_AT
        BANK_ENTRY buildings_next, 0, BUILDINGS_NEXT_AT
        BANK_ENTRY buildings_update, 0, BUILDINGS_UPDATE_AT
        IN_FAST_RAM
