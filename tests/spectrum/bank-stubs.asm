; For the recorded games (budget.fuse.js, replay.fuse.js), whose programs carry a recording and have no
; room for the code that is in bank 0 in the game. None of their games has a turret or an enemy rocket,
; so game_play never calls these; if one did, the records would differ from JavaScript's. The real
; routines are tested by turret.fuse.js, enemyrocket.fuse.js, states.fuse.js and tape.fuse.js.
enemyrocket_update_all:
turret_collide_all:
turret_blast_all:
turret_update_all:
        or a                            ; no crash
        ret
