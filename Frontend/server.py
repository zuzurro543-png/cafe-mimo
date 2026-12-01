"""
Café Mimo · FRONTEND
Sirve los archivos estáticos de esta carpeta.   Ejecutar:  python server.py
  Kiosco ........ http://localhost:8000
  Panel remoto .. http://localhost:8000/admin.html
"""
import os
import socket
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get("CAFE_WEB_PORT", "8000"))
ROOT = os.path.dirname(os.path.abspath(__file__))


def lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except OSError:
        return "127.0.0.1"


if __name__ == "__main__":
    handler = partial(SimpleHTTPRequestHandler, directory=ROOT)
    ip = lan_ip()
    print("\n  ☕  Café Mimo · Frontend")
    print(f"  Kiosco ........ http://localhost:{PORT}")
    print(f"  Panel remoto .. http://{ip}:{PORT}/admin.html   (desde otra computadora)\n")
    ThreadingHTTPServer(("0.0.0.0", PORT), handler).serve_forever()
