; Where things are assembled. Play runs from bank 2 at 0x8000, which is not contended. What
; only runs when there is time to spare (start-up, the title, the mothership, the end of a
; game) goes in the slow block at 0x6000, which is. Put such code or data between IN_SLOW_RAM
; and IN_FAST_RAM. Each carries on from where it last was.
;
; The Fuse test programs define both macros as nothing, and keep everything in bank 2.

SLOW_START      EQU 0x6000              ; below are the system variables and the BASIC loader
slow_at         DEFL SLOW_START
fast_at         DEFL 0
in_slow         DEFL 0                  ; so that sections cannot be nested or left open

IN_SLOW_RAM     MACRO
        IF in_slow
        .ERROR IN_SLOW_RAM inside a slow section
        ENDIF
in_slow         DEFL 1
fast_at         DEFL $
        ORG slow_at
        ENDM

IN_FAST_RAM     MACRO
        IF in_slow = 0
        .ERROR IN_FAST_RAM outside a slow section
        ENDIF
in_slow         DEFL 0
slow_at         DEFL $
        ORG fast_at
        ENDM
