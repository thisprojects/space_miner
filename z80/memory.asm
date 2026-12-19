; Where things are assembled. Play runs from bank 2 at 0x8000, which is not contended. What
; only runs when there is time to spare (start-up, the title, the mothership, the end of a
; game) goes in the slow block at 0x6000, which is. Put such code or data between IN_SLOW_RAM
; and IN_FAST_RAM. Each carries on from where it last was.
;
; The Fuse test programs define both macros as nothing, and keep everything in bank 2.

SLOW_START      EQU 0x6000              ; below are the system variables and the BASIC loader
HIGH_START      EQU 0xDB00              ; bank 7, above screen B (0xC000-0xDAFF): contended, always paged in
slow_at         DEFL SLOW_START
high_at         DEFL HIGH_START
fast_at         DEFL 0
in_section      DEFL 0                  ; 0 fast, 1 slow, 2 high: sections cannot be nested or left open

; The Fuse test programs define HIGH_IN_SLOW, to put the high block's contents in the slow one:
; bank 7 above 0xDC00 is where their results go.
        IFNDEF HIGH_IN_SLOW
HIGH_IN_SLOW    EQU 0
        ENDIF

IN_SLOW_RAM     MACRO
        IF in_section
        .ERROR IN_SLOW_RAM inside another section
        ENDIF
in_section      DEFL 1
fast_at         DEFL $
        ORG slow_at
        ENDM

IN_HIGH_RAM     MACRO
        IF in_section
        .ERROR IN_HIGH_RAM inside another section
        ENDIF
        IF HIGH_IN_SLOW
in_section      DEFL 1
fast_at         DEFL $
        ORG slow_at
        ELSE
in_section      DEFL 2
fast_at         DEFL $
        ORG high_at
        ENDIF
        ENDM

IN_FAST_RAM     MACRO
        IF in_section = 0
        .ERROR IN_FAST_RAM outside a section
        ENDIF
        IF in_section = 1
slow_at         DEFL $
        IF slow_at > 0x8000
        .ERROR the slow block runs into bank 2 at 0x8000
        ENDIF
        ELSE
high_at         DEFL $
        ENDIF
in_section      DEFL 0
        ORG fast_at
        ENDM
