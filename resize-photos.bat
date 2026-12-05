@echo off
cd /d "%~dp0"
where python >nul 2>&1
if %errorlevel%==0 (set PY=python) else (set PY=py)
echo Installing helpers...
%PY% -m pip install pillow
%PY% -m pip install pillow-heif
echo.
if not exist originals (
  echo Could not find a folder named originals next to this file.
  echo Put your photos in originals, then double-click this file again.
  pause
  exit /b
)
%PY% tools\resize.py
echo.
pause
