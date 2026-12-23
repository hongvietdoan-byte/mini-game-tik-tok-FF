@echo off
>>"%FAKE_EDGE_LOG%" echo %*
start "" "%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -WindowStyle Hidden -File "%~dp0fake-edge-window.ps1" %*
exit /b 0
