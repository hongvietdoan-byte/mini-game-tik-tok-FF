@echo off
rem Chay game o che do CINEMA (C-0735, 17/12). Giong CHAY_GAME.cmd, chi bat san QUIZ_CINEMA_ENABLED=1.
rem WS push de mac dinh (tat) cho toi khi coordinator chot.
set "QUIZ_CINEMA_ENABLED=1"
rem 'py -3' tren may nay tro toi Python 3.15 da bi xoa (dang ky cu trong registry); ep dung 3.12.
if not defined PY_PYTHON3 set "PY_PYTHON3=3.12"
echo [quiz] Che do CINEMA: BAT
call "%~dp0CHAY_GAME.cmd" %*
