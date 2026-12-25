; The whole-game timing tests have no room for the password's code (the test programs put the high block's contents
; in the slow block, which is full with the ships' tables and the pictures), and no recorded game uses a password.
; These give the names the game and its drawing call, and do nothing.
TITLE_NEW           EQU 0
TITLE_PASSWORD      EQU 1
TITLE_ENTRY         EQU 2
password_clear:
password_recall:
password_hold:
password_entry:
password_encode:
password_decode:
password_entry_words:
password_title_values:
password_code_page:
victory_draw:               ; the victory page is not on any recorded game's screen
        xor a
        ret
