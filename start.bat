@echo off
cd /d "%~dp0"
echo Starting MJ Trading Hub on http://localhost:3000 ...
start "" "http://localhost:3000"
node server.js
