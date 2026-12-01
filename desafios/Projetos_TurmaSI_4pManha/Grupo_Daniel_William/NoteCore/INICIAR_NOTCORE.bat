@echo off
setlocal enabledelayedexpansion
title NoteCore - Inicializador

echo ============================================================
echo           NoteCore - Inicializacao Automatica
echo ============================================================
echo.

set "SCRIPT_DIR=%~dp0"

:: 1. Evitar multiplas instancias: verifica se a porta 8080 ja esta em uso
netstat -ano | findstr ":8080" | findstr "LISTENING" >nul 2>&1
if %errorlevel% equ 0 (
    echo [INFO] O servidor NoteCore ja esta em execucao na porta 8080!
    echo Abrindo o navegador diretamente em http://localhost:8080 ...
    start http://localhost:8080
    ping 127.0.0.1 -n 3 >nul
    exit /b 0
)

:: 2. Verifica se o Java esta instalado no sistema
where java >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERRO] O Java nao foi encontrado no seu computador.
    echo Certifique-se de que o JDK 21 ou superior esta instalado e no PATH do sistema.
    echo.
    echo Pressione qualquer tecla para sair...
    pause >nul
    exit /b 1
)

:: 3. Inicia o back-end utilizando o Maven Wrapper existente (mvnw.cmd)
echo [1/3] Iniciando o back-end Spring Boot via Maven Wrapper (mvnw.cmd)...
echo       Uma janela com os logs do servidor sera aberta: NoteCore Server
start "NoteCore Server" /D "%SCRIPT_DIR%back-end" cmd /k "mvnw.cmd spring-boot:run"

:: 4. Aguarda a inicializacao do servidor antes de abrir o navegador
echo [2/3] Aguardando a inicializacao completa do servidor na porta 8080...
echo       (Isso pode levar de 10 a 30 segundos dependendo da maquina)
echo.

set /a ATTEMPTS=0
set /a MAX_ATTEMPTS=60

:WAIT_SERVER
set /a ATTEMPTS+=1

powershell -NoProfile -Command "try { $r = [System.Net.WebRequest]::Create('http://localhost:8080/index.html').GetResponse(); exit 0 } catch { exit 1 }" >nul 2>&1
if %errorlevel% equ 0 goto SERVER_READY

if %ATTEMPTS% geq %MAX_ATTEMPTS% goto TIMEOUT_FAIL

<nul set /p=.
ping 127.0.0.1 -n 2 >nul
goto WAIT_SERVER

:SERVER_READY
echo.
echo.
echo ============================================================
echo   [3/3] SUCESSO! NoteCore iniciado com sucesso na porta 8080!
echo         Abrindo seu navegador em: http://localhost:8080
echo ============================================================
echo.
start http://localhost:8080
echo ============================================================
echo Mantenha a janela NoteCore Server aberta durante o uso.
echo Para encerrar o NoteCore, basta fechar a janela do servidor
echo ou clicar duas vezes no arquivo parar-notecore.bat.
echo ============================================================
echo.
ping 127.0.0.1 -n 5 >nul
exit /b 0

:TIMEOUT_FAIL
echo.
echo.
echo ============================================================
echo   [ERRO] O servidor nao respondeu dentro de 60 segundos.
echo ============================================================
echo Causas comuns:
echo  1. A porta 8080 pode ter sido bloqueada por outro programa.
echo  2. O Maven Wrapper ainda pode estar compilando o projeto pela primeira vez.
echo.
echo Por favor, verifique a janela NoteCore Server aberta para acompanhar o log.
echo.
echo Pressione qualquer tecla para sair...
pause >nul
exit /b 1
