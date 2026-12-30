@echo off
setlocal

cd /d "%~dp0"

set "SOURCE=%CD%\kowloon-chaos"
set "OUTPUT=%CD%\dist\kowloon-chaos"

echo Building Kowloon Chaos...

if not exist "%SOURCE%\index.html" (
    echo [ERROR] Source app not found: %SOURCE%
    exit /b 1
)

where robocopy >nul 2>nul
if errorlevel 1 (
    echo [ERROR] robocopy.exe was not found.
    exit /b 1
)

rem Preserve runtime leaderboard state outside the generated publish output.
if exist "%OUTPUT%\data\leaderboard.json" (
    if exist "%SOURCE%\data\leaderboard.json" (
        fc /b "%OUTPUT%\data\leaderboard.json" "%SOURCE%\data\leaderboard.json" >nul
        if errorlevel 1 (
            echo [ERROR] Source and publish leaderboard files differ.
            echo [ERROR] Resolve the data conflict before rebuilding.
            exit /b 1
        )
    ) else (
        if not exist "%SOURCE%\data" mkdir "%SOURCE%\data"
        if errorlevel 1 (
            echo [ERROR] Could not create the runtime data folder.
            exit /b 1
        )
        copy /b "%OUTPUT%\data\leaderboard.json" "%SOURCE%\data\leaderboard.json" >nul
        if errorlevel 1 (
            echo [ERROR] Could not preserve the existing leaderboard data.
            exit /b 1
        )
        echo [INFO] Preserved existing leaderboard data outside the publish output.
    )
)

if exist "%CD%\dist" rmdir /s /q "%CD%\dist"

mkdir "%OUTPUT%"

copy /y "%SOURCE%\index.html" "%OUTPUT%\index.html" >nul
if errorlevel 1 (
    echo [ERROR] Failed to copy index.html.
    exit /b 1
)

copy /y "%SOURCE%\styles.css" "%OUTPUT%\styles.css" >nul
if errorlevel 1 (
    echo [ERROR] Failed to copy styles.css.
    exit /b 1
)

copy /y "%SOURCE%\Start-Server.hta" "%OUTPUT%\Start-Server.hta" >nul
if errorlevel 1 (
    echo [ERROR] Failed to copy Start-Server.hta.
    exit /b 1
)

copy /y "%SOURCE%\server.mjs" "%OUTPUT%\server.mjs" >nul
if errorlevel 1 (
    echo [ERROR] Failed to copy server.mjs.
    exit /b 1
)
copy /y "%SOURCE%\robots.txt" "%OUTPUT%\robots.txt" >nul
copy /y "%SOURCE%\sitemap.xml" "%OUTPUT%\sitemap.xml" >nul

robocopy "%SOURCE%\src" "%OUTPUT%\src" /E
set "BUILD_RESULT=%ERRORLEVEL%"
if %BUILD_RESULT% geq 8 (
    echo [ERROR] Build failed with robocopy exit code %BUILD_RESULT%.
    exit /b %BUILD_RESULT%
)

echo.
echo [OK] Static build created in %OUTPUT%
exit /b 0
