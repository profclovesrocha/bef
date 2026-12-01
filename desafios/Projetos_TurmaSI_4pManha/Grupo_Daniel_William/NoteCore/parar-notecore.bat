@echo off
setlocal enabledelayedexpansion
title NoteCore - Encerrar Servidor

echo ============================================================
echo           NoteCore - Encerrar Servidor Local
echo ============================================================
echo.

set FOUND=0
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8080" ^| findstr "LISTENING"') do (
    set FOUND=1
    echo Finalizando processo do NoteCore PID %%a
    taskkill /F /PID %%a >nul 2>&1
)

if "!FOUND!"=="1" (
    echo.
    echo ============================================================
    echo   [SUCESSO] Servidor NoteCore encerrado com sucesso!
    echo   Porta 8080 e recursos de memoria foram liberados.
    echo ============================================================
) else (
    echo [INFO] Nenhum processo do NoteCore em execucao na porta 8080.
)

echo.
ping 127.0.0.1 -n 3 >nul
exit /b 0
