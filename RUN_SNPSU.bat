@echo off
setlocal EnableDelayedExpansion
title SNPSU Analytics Launcher
cd /d "%~dp0"

set "APP_URL=http://localhost:4000"
set "APP_PORT=4000"
set "PORT=4000"
set "MONGO_SERVICE=MongoDB"
set "MONGO_PORT=27017"

echo ==================================================
echo  SNPSU Student Performance Analytics
echo ==================================================
echo.

if not exist "logs" mkdir "logs"
if not exist ".data\mongodb" mkdir ".data\mongodb"

set "MONGO_READY=0"
set "MONGOD_EXE="

echo [1/4] Checking MongoDB...
sc query "%MONGO_SERVICE%" >nul 2>nul
if errorlevel 1 goto CHECK_MONGOD_BINARY

sc query "%MONGO_SERVICE%" | findstr /i "RUNNING" >nul
if not errorlevel 1 (
    echo MongoDB service is already running.
    set "MONGO_READY=1"
    goto MONGO_STATUS
)

echo Starting MongoDB service...
net start "%MONGO_SERVICE%" >nul 2>nul
if not errorlevel 1 (
    echo MongoDB service started.
    set "MONGO_READY=1"
    goto MONGO_STATUS
)
echo WARNING: Could not start the MongoDB service. Trying a local mongod.exe instead...

:CHECK_MONGOD_BINARY
if exist ".tools\mongodb\bin\mongod.exe" set "MONGOD_EXE=%CD%\.tools\mongodb\bin\mongod.exe"
if not defined MONGOD_EXE (
    where mongod >nul 2>nul
    if not errorlevel 1 set "MONGOD_EXE=mongod"
)
if not defined MONGOD_EXE if exist "C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe" set "MONGOD_EXE=C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe"
if not defined MONGOD_EXE if exist "C:\Program Files\MongoDB\Server\8.2\bin\mongod.exe" set "MONGOD_EXE=C:\Program Files\MongoDB\Server\8.2\bin\mongod.exe"
if not defined MONGOD_EXE if exist "C:\Program Files\MongoDB\Server\8.0\bin\mongod.exe" set "MONGOD_EXE=C:\Program Files\MongoDB\Server\8.0\bin\mongod.exe"
if not defined MONGOD_EXE if exist "C:\Program Files\MongoDB\Server\7.0\bin\mongod.exe" set "MONGOD_EXE=C:\Program Files\MongoDB\Server\7.0\bin\mongod.exe"
if not defined MONGOD_EXE if exist "C:\Program Files\MongoDB\Server\6.0\bin\mongod.exe" set "MONGOD_EXE=C:\Program Files\MongoDB\Server\6.0\bin\mongod.exe"
if not defined MONGOD_EXE if exist "C:\Program Files\MongoDB\Server\5.0\bin\mongod.exe" set "MONGOD_EXE=C:\Program Files\MongoDB\Server\5.0\bin\mongod.exe"
if not defined MONGOD_EXE if exist "C:\Program Files\MongoDB\Server\4.4\bin\mongod.exe" set "MONGOD_EXE=C:\Program Files\MongoDB\Server\4.4\bin\mongod.exe"
if not defined MONGOD_EXE goto MONGO_MISSING

echo Starting MongoDB from: !MONGOD_EXE!
start "SNPSU MongoDB" /MIN cmd /c ""!MONGOD_EXE!" --dbpath "%CD%\.data\mongodb" --bind_ip 127.0.0.1 --port %MONGO_PORT% --logpath "%CD%\logs\mongod.log" --logappend"

set /a TRIES=0
:WAIT_MONGO
netstat -ano | findstr ":%MONGO_PORT%" | findstr "LISTENING" >nul
if not errorlevel 1 (
    echo MongoDB is ready.
    set "MONGO_READY=1"
    goto MONGO_STATUS
)
set /a TRIES+=1
if !TRIES! GEQ 30 goto MONGO_START_FAILED
ping -n 2 127.0.0.1 >nul
goto WAIT_MONGO

:MONGO_START_FAILED
echo WARNING: MongoDB did not become ready on port %MONGO_PORT%. See logs\mongod.log.
goto MONGO_STATUS

:MONGO_MISSING
echo WARNING: MongoDB was not found. The app will run in limited mode without database features.
echo If you want full functionality, install MongoDB or keep a portable copy at .tools\mongodb\bin\mongod.exe.

:MONGO_STATUS
if "!MONGO_READY!"=="0" (
    echo.
    echo WARNING: Continuing without MongoDB. The launcher will still start the web app.
)

echo.
echo [2/4] Checking the SNPSU web app...
netstat -ano | findstr ":%APP_PORT%" | findstr "LISTENING" >nul
if not errorlevel 1 (
    echo SNPSU app is already running on port %APP_PORT%.
    goto OPEN_BROWSER
)

where python >nul 2>nul
if not errorlevel 1 (
    echo Starting Flask app with python...
    start "SNPSU Flask App" cmd /c "python app.py & echo. & pause"
    goto WAIT_APP
)

where py >nul 2>nul
if not errorlevel 1 (
    echo Starting Flask app with py -3...
    start "SNPSU Flask App" cmd /c "py -3 app.py & echo. & pause"
    goto WAIT_APP
)

echo ERROR: Python was not found on PATH.
pause
exit /b 1

:WAIT_APP
echo Waiting for the app on port %APP_PORT%...
set /a TRIES=0
:WAIT_APP_LOOP
netstat -ano | findstr ":%APP_PORT%" | findstr "LISTENING" >nul
if not errorlevel 1 goto APP_READY
set /a TRIES+=1
if !TRIES! GEQ 30 (
    echo ERROR: The Flask app did not start. Check the "SNPSU Flask App" window.
    pause
    exit /b 1
)
ping -n 2 127.0.0.1 >nul
goto WAIT_APP_LOOP
:APP_READY
echo SNPSU app is ready.

:OPEN_BROWSER
echo.
echo [3/4] Opening browser: %APP_URL%
start "" "%APP_URL%"

echo.
echo [4/4] Done.
echo Keep the "SNPSU Flask App" window open while using the application.
echo MongoDB runs in its own minimized window or as a service.
echo.
pause
exit /b 0
