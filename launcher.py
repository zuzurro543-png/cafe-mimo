"""
Café Mimo · Lanzador de escritorio
Enciende el backend (puerto 5000) y el frontend (puerto 8000) y abre el kiosco
en su propia ventana de aplicación. Al cerrar la ventana, todo se apaga.
Las carpetas backend/ y frontend/ siguen siendo independientes.
"""
import logging
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from werkzeug.serving import make_server

BASE = getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__)))
BACKEND_DIR = os.path.join(BASE, "backend")
FRONTEND_DIR = os.path.join(BASE, "frontend")
sys.path.insert(0, BACKEND_DIR)

import app as backend  # noqa: E402  (backend/app.py)

logging.getLogger("werkzeug").setLevel(logging.ERROR)
API_PORT, WEB_PORT = backend.PORT, int(os.environ.get("CAFE_WEB_PORT", "8000"))
URL = f"http://localhost:{WEB_PORT}"


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def start_servers():
    api = make_server("0.0.0.0", API_PORT, backend.app, threaded=True)
    web = ThreadingHTTPServer(("0.0.0.0", WEB_PORT), partial(QuietHandler, directory=FRONTEND_DIR))
    for srv in (api, web):
        threading.Thread(target=srv.serve_forever, daemon=True).start()


def wait_ready(timeout=15):
    end = time.time() + timeout
    while time.time() < end:
        try:
            urllib.request.urlopen(f"http://127.0.0.1:{API_PORT}/api/health", timeout=1)
            urllib.request.urlopen(URL, timeout=1)
            return True
        except OSError:
            time.sleep(0.2)
    return False


def find_browser():
    roots = [os.environ.get(v, "") for v in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA")]
    rel = [r"Microsoft\Edge\Application\msedge.exe", r"Google\Chrome\Application\chrome.exe"]
    for root in roots:
        for r in rel:
            path = os.path.join(root, r)
            if root and os.path.exists(path):
                return path
    return shutil.which("msedge") or shutil.which("chrome") or shutil.which("google-chrome") or shutil.which("chromium")


def open_window():
    exe = find_browser()
    if exe:
        profile = os.path.join(tempfile.gettempdir(), "cafe-mimo-ventana")
        args = [exe, f"--app={URL}", f"--user-data-dir={profile}", "--window-size=1366,860", "--no-first-run"]
        if os.environ.get("CAFE_KIOSK") == "1":
            args.append("--kiosk")
        subprocess.Popen(args).wait()      # espera hasta que cierres la ventana
    else:
        webbrowser.open(URL)
        input("Café Mimo está abierto en tu navegador. Presiona Enter para apagarlo…")


if __name__ == "__main__":
    start_servers()
    if not wait_ready():
        sys.exit("No se pudo iniciar Café Mimo (¿los puertos 5000 u 8000 están ocupados?).")
    if os.environ.get("CAFE_HEADLESS") == "1":
        print("Servidores listos"); time.sleep(float(os.environ.get("CAFE_HEADLESS_SECS", "3")))
    else:
        open_window()
