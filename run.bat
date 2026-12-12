@echo off
title THREAD Clothing Store
echo Starting THREAD Clothing Store...
start "" "http://localhost:8080/index.html"
if %ERRORLEVEL% NEQ 0 (
    start "" "%~dp0index.html"
)
exit

