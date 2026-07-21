@echo off
chcp 65001 >nul
echo ==========================================
echo   AELAM Real-Time Auction Server
echo ==========================================
echo.
echo Loading SMTP settings from .env ...
echo.
node server.mjs
pause
