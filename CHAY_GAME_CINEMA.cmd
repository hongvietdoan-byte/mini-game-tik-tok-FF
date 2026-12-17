@echo off
rem Chay game o che do CINEMA (C-0735, 17/12). Giong CHAY_GAME.cmd, chi bat san QUIZ_CINEMA_ENABLED=1.
rem WS push de mac dinh (tat) cho toi khi coordinator chot.
set "QUIZ_CINEMA_ENABLED=1"
echo [quiz] Che do CINEMA: BAT
call "%~dp0CHAY_GAME.cmd" %*
