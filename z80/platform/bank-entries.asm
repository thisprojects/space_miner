; A stub in bank 2 for each routine the game calls in a bank, in the order of banks.asm. The game and
; the recorded games of the Fuse tests include this, so they call a bank the same way. Needs bank.asm
; (the macro) before it, banks.asm (the addresses) and screen_port.
        BANK_ENTRY enemyrocket_update_all, 0, ENEMYROCKET_UPDATE_ALL_AT
        BANK_ENTRY turret_collide_all, 0, TURRET_COLLIDE_ALL_AT
        BANK_ENTRY turret_blast_all, 0, TURRET_BLAST_ALL_AT
        BANK_ENTRY turret_update_all, 0, TURRET_UPDATE_ALL_AT
        BANK_ENTRY turret_arrive_all, 0, TURRET_ARRIVE_ALL_AT
