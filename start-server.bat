@echo off
chcp 65001 >nul
title Kowloon Chaos - Dev Server (close this window to stop)

rem  Usage:
rem    start-server.bat          -> serves kowloon-chaos on port 8765
rem    start-server.bat 3000     -> serves kowloon-chaos on port 3000
rem  The server runs in THIS window: logs stay visible,
rem  and closing the window (or Ctrl+C) kills the server.

set "PORT=8765"
if not "%~1"=="" set "PORT=%~1"

rem  Node.js: use PATH if present, else this local install.
set "NODE_DIR=J:\AI\env\node-v26.13.0-win-x64"
set "PATH=%NODE_DIR%;%PATH%"

cd /d "%~dp0kowloon-chaos"
if not exist "server.mjs" (
    echo [ERROR] server.mjs not found next to the "kowloon-chaos" folder.
    pause
    exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] node.exe not found in PATH and not at %NODE_DIR%.
    pause
    exit /b 1
)

for /f "delims=" %%v in ('node --version 2^>nul') do set "NODEVER=%%v"

echo.
echo  ================================================
echo    Kowloon Chaos - static dev server
echo  ================================================
echo.
echo    Root : %CD%
echo    Port : %PORT%
echo    Node : %NODEVER%
echo    URL  : http://127.0.0.1:%PORT%
echo.
echo    Server runs in this window.
echo    Close the window - or press Ctrl+C - to stop it.
echo  -----------------------------------------------
echo.

node server.mjs

echo.
echo  -----------------------------------------------
echo  Server exited.
echo.
pause