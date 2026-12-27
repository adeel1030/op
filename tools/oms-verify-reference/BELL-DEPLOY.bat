@echo off
title M A Products INDIA - Office Pro ki ghanti (officeBell) deploy
cd /d "%~dp0"
echo ==========================================================
echo   M A Products INDIA - Office Pro ki ghanti
echo   4 naye functions: officeBell, bellOrders, bellWork, bellCopy
echo   + Realtime Database ke rules (sab band).
echo   Baaki functions aur Firestore ke rules waise hi rahenge.
echo ==========================================================
echo.
where firebase >nul 2>nul
if errorlevel 1 (
  echo Firebase tool nahi mila. Pehle Command Prompt mein chalao:
  echo     npm install -g firebase-tools
  goto :fail
)
echo [0/4] Firebase login check... (browser khule to apne Google account se login karo)
call firebase login
if errorlevel 1 goto :fail
echo.
echo [1/4] Files ki jaanch aur backup...
node BELL-SETUP.js
if errorlevel 1 goto :stop
echo.
echo [2/4] Packages check ho rahe hain (1-2 minute)...
cd functions
call npm install --no-audit --no-fund
if errorlevel 1 goto :fail
cd ..
echo.
echo [3/4] Database ke rules deploy ho rahe hain...
call firebase deploy --only database
if errorlevel 1 goto :fail
echo.
echo [4/4] Functions deploy ho rahe hain (3-5 minute)...
echo      PURANE functions DELETE karne ka sawaal aaye to N dabao (kabhi Y nahi)!
echo      Koi API enable karne ka sawaal aaye to Y dabao.
echo.
call firebase deploy --only functions:verify:officeBell,functions:verify:bellOrders,functions:verify:bellWork,functions:verify:bellCopy
if errorlevel 1 goto :retry
echo.
echo ==========================================================
echo   SAB HO GAYA (DONE)
echo   Is window ka screenshot Claude ko bhej do.
echo ==========================================================
pause
exit /b 0
:retry
echo.
echo ***** Functions deploy nahi hue. *****
echo   5 minute ruk kar YAHI file dobara chalao.
echo   Phir bhi na ho to is window ka screenshot Claude ko bhejo.
pause
exit /b 1
:fail
echo.
echo ***** KUCH GADBAD HUI - is window ka screenshot Claude ko bhejo *****
:stop
pause
exit /b 1
