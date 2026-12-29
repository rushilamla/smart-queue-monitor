@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" goto setup
if not exist "dist\index.html" goto setup
echo QueueIQ local preview at http://127.0.0.1:8719
".venv\Scripts\python.exe" -m uvicorn server:app --host 127.0.0.1 --port 8719
if errorlevel 1 pause
exit /b
:setup
echo Follow the setup instructions in README.md first.
pause
