@echo off
rem Dois cliques abrem o menu. Tambem da para arrastar JARs para cima deste arquivo.
chcp 65001 >nul
cd /d "%~dp0"
set PY=python
where py >nul 2>nul && set PY=py -3
%PY% pacote.py %*
pause
