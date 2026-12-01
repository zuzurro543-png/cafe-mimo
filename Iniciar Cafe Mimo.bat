@echo off
cd /d "%~dp0"
python -c "import flask" 2>nul || python -m pip install -r backend\requirements.txt
where pythonw >nul 2>nul && (start "" pythonw launcher.py) || (python launcher.py)
