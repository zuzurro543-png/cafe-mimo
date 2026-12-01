"""
Envía una notificación al kiosco desde CUALQUIER computadora de la red.
Solo usa la biblioteca estándar de Python (no necesita instalar nada).

Ejemplos:
  python send_notification.py --server http://192.168.1.50:5000 --productos
  python send_notification.py --server http://192.168.1.50:5000 --tipo agotado --producto latte
  python send_notification.py --server http://192.168.1.50:5000 --tipo info --mensaje "Cerramos en 10 min"
  python send_notification.py --server http://192.168.1.50:5000 --producto latte --estado descontinuado
  (estados: disponible, agotado, descontinuado)
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.request


def call(url, payload=None, key=""):
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(url, data=data, headers={
        "Content-Type": "application/json", "X-API-Key": key})
    try:
        with urllib.request.urlopen(req, timeout=8) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"Error {e.code}: {json.load(e).get('error', 'desconocido')}")
    except urllib.error.URLError as e:
        sys.exit(f"No se pudo conectar con el kiosco: {e.reason}")


def main():
    ap = argparse.ArgumentParser(description="Enviar notificación al kiosco de Café Mimo")
    ap.add_argument("--server", default="http://127.0.0.1:5000", help="URL del backend")
    ap.add_argument("--key", default=os.environ.get("CAFE_API_KEY", "mimo-2026"))
    ap.add_argument("--tipo", choices=["info", "agotado", "disponible"], default="info")
    ap.add_argument("--producto", help="id del producto (ver --productos)")
    ap.add_argument("--mensaje", default="", help="texto de la notificación")
    ap.add_argument("--productos", action="store_true", help="lista los ids del menú y su estado")
    ap.add_argument("--estado", choices=["disponible", "agotado", "descontinuado"],
                    help="cambia el estado de --producto sin enviar notificación")
    a = ap.parse_args()
    base = a.server.rstrip("/")

    if a.productos:
        for p in call(f"{base}/api/admin/menu", key=a.key):
            print(f"{p['id']:<12} {p['name']:<24} {p['status']}")
        return
    if a.estado:
        if not a.producto:
            sys.exit("Indica el producto con --producto.")
        call(f"{base}/api/products/{a.producto}/status", {"status": a.estado}, a.key)
        print(f"Listo: {a.producto} ahora está {a.estado}.")
        return
    note = call(f"{base}/api/notifications",
                {"type": a.tipo, "product_id": a.producto, "message": a.mensaje}, a.key)
    print("Enviada ✔", note["message"])


if __name__ == "__main__":
    main()
