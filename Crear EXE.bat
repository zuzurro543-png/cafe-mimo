@echo off
cd /d "%~dp0"
python -m pip install pyinstaller flask
python -m PyInstaller --noconfirm --onefile --noconsole --name CafeMimo --paths backend --add-data "backend;backend" --add-data "frontend;frontend" launcher.py
copy /y backend\config.json dist\config.json >nul
echo.
echo Listo: tu aplicacion esta en dist\CafeMimo.exe
echo Deja config.json junto al .exe: ahi cambias tu CLABE y tu clave.
pause
