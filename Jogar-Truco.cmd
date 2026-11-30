@echo off
setlocal
cd /d "%~dp0" || goto :falha

where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo Instale o Node.js 20 ou mais recente para jogar.
    echo https://nodejs.org/
    pause
    exit /b 1
)

if not exist "node_modules\.bin\tsc.cmd" (
    call npm.cmd ci --no-audit --no-fund
    if errorlevel 1 goto :falha
)

call npm.cmd run build
if errorlevel 1 goto :falha

echo Deixe esta janela aberta enquanto joga.
call npm.cmd start -- --abrir-navegador
if errorlevel 1 goto :falha
exit /b 0

:falha
echo Nao foi possivel iniciar o jogo. Confira a mensagem acima.
pause
exit /b 1
