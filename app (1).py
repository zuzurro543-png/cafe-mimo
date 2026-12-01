"""
Café Mimo · BACKEND (API REST)

Ejecutar:   python app.py
Escucha en 0.0.0.0:5000, así que otras computadoras de la red pueden enviarle
notificaciones usando la clave de API (variable CAFE_API_KEY).
"""
import hmac
import json
import os
import socket
import sys
import threading
import time
import uuid
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP

from flask import Flask, jsonify, request

import payments
from menu import MENU


def data_dir():
    """Carpeta donde viven config.json y estado.json (junto al .exe si lo hay)."""
    if getattr(sys, "frozen", False):
        return os.path.dirname(sys.executable)
    return os.path.dirname(os.path.abspath(__file__))


def load_json(name, default):
    try:
        with open(os.path.join(data_dir(), name), encoding="utf-8") as f:
            return {**default, **json.load(f)}
    except (OSError, ValueError):
        return dict(default)


CONFIG = load_json("config.json", {"api_key": "mimo-2026", "banco": "BBVA México",
                                    "beneficiario": "Café Mimo", "clabe": "012345678901234567"})
API_KEY = os.environ.get("CAFE_API_KEY", CONFIG["api_key"])
PORT = int(os.environ.get("CAFE_PORT", "5000"))
AUTOCONFIRM = float(os.environ.get("CAFE_AUTOCONFIRM_SECONDS", "0"))  # solo para demos
TRANSFER_TTL = 15 * 60
IVA = Decimal("0.16")
PAYMENT_METHODS = {"tarjeta": "Tarjeta", "efectivo": "Efectivo", "transferencia": "Transferencia"}

app = Flask(__name__)
lock = threading.RLock()
PRODUCTS = {p["id"]: p for p in MENU}
notifications = []        # historial de notificaciones
pending = {}              # transferencias esperando confirmación
counters = {"folio": 1000, "nid": 0, "menu_v": 0}
STATUSES = ("disponible", "agotado", "descontinuado")
estados = {pid: st for pid, st in load_json("estado.json", {}).items()
           if pid in PRODUCTS and st in STATUSES}


def save_estados():
    try:
        with open(os.path.join(data_dir(), "estado.json"), "w", encoding="utf-8") as f:
            json.dump(estados, f, ensure_ascii=False, indent=2)
    except OSError:
        pass  # carpeta de solo lectura: el estado vale mientras el programa esté abierto


def status_of(pid):
    return estados.get(pid, "disponible")


def set_status(pid, status):
    with lock:
        if status == "disponible":
            estados.pop(pid, None)
        else:
            estados[pid] = status
        counters["menu_v"] += 1
        save_estados()


# ---------------------------------------------------------------- utilidades
def money(value: Decimal) -> Decimal:
    return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def publish(kind, title, message, product_id=None):
    with lock:
        counters["nid"] += 1
        note = {
            "id": counters["nid"],
            "type": kind,
            "title": title,
            "message": message,
            "product_id": product_id,
            "timestamp": datetime.now().isoformat(timespec="seconds"),
        }
        notifications.append(note)
        del notifications[:-200]
        return note


def authorized() -> bool:
    key = request.headers.get("X-API-Key", "")
    return hmac.compare_digest(key.encode(), API_KEY.encode())


def check_notification(kind, pid, message):
    """Devuelve un mensaje de error o None si la notificación es válida."""
    if kind not in ("info", "agotado", "disponible"):
        return "El tipo debe ser info, agotado o disponible."
    if kind == "info":
        return None if message.strip() else "Escribe un mensaje."
    return None if pid in PRODUCTS else "Elige un producto."


def emit(kind, pid, message):
    """Publica una notificación (y actualiza el stock si aplica)."""
    message = str(message or "").strip()[:200]
    error = check_notification(kind, pid, message)
    if error:
        return None, error
    if kind == "info":
        return publish("info", "Aviso de la cafetería", message), None
    name = PRODUCTS[pid]["name"]
    with lock:
        if kind == "agotado":
            set_status(pid, "agotado")
            return publish("agotado", "Producto agotado",
                           message or f"Se acabó {name} por falta de ingredientes.", pid), None
        set_status(pid, "disponible")
        return publish("disponible", "Producto disponible",
                       message or f"{name} ya está disponible de nuevo.", pid), None


def lan_ip() -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except OSError:
        return "127.0.0.1"


# ---------------------------------------------------------------------- CORS
@app.after_request
def add_cors(resp):
    resp.headers["Access-Control-Allow-Origin"] = "*"
    resp.headers["Access-Control-Allow-Headers"] = "Content-Type, X-API-Key"
    resp.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    return resp


# ----------------------------------------------------------------- pedidos
def parse_items(raw):
    """Devuelve ({id: qty}, None) o (None, (json, status))."""
    if not isinstance(raw, list) or not raw:
        return None, (jsonify(error="El pedido está vacío."), 400)
    merged = {}
    for it in raw:
        try:
            pid, qty = it["id"], int(it["qty"])
        except (KeyError, TypeError, ValueError):
            return None, (jsonify(error="Formato de pedido inválido."), 400)
        if pid not in PRODUCTS or not 1 <= qty <= 20:
            return None, (jsonify(error="Producto o cantidad inválidos."), 400)
        merged[pid] = merged.get(pid, 0) + qty
    return merged, None


def build_lines(merged):
    lines, total = [], Decimal("0")
    for pid, qty in merged.items():
        p = PRODUCTS[pid]
        amount = Decimal(p["price"]) * qty
        total += amount
        lines.append({"id": pid, "name": p["name"], "qty": qty,
                      "unit_price": p["price"], "amount": float(amount)})
    return lines, total


def next_folio():
    with lock:
        counters["folio"] += 1
        return f"MIMO-{counters['folio']:05d}"


def complete_order(folio, lines, total, method, **extra):
    """Genera el recibo del pedido."""
    subtotal = money(total / (1 + IVA))
    receipt = {
        "folio": folio,
        "date": datetime.now().strftime("%d/%m/%Y %H:%M"),
        "lines": lines,
        "subtotal": float(subtotal),
        "iva": float(total - subtotal),
        "total": float(total),
        "payment_method": PAYMENT_METHODS[method],
        "kiosk": "Autocobro 01",
        **extra,
    }
    return receipt


@app.post("/api/orders")
def create_order():
    data = request.get_json(silent=True) or {}
    merged, err = parse_items(data.get("items"))
    if err:
        return err
    method = data.get("payment_method", "efectivo")
    if method not in PAYMENT_METHODS:
        return jsonify(error="Método de pago inválido."), 400

    with lock:
        sin_stock = [PRODUCTS[p]["name"] for p in merged if status_of(p) != "disponible"]
    if sin_stock:
        return jsonify(error="Ya no hay: " + ", ".join(sin_stock) + ".", agotados=sin_stock), 409

    lines, total = build_lines(merged)

    if method == "tarjeta":
        result = payments.charge_card(data.get("card"), float(total))
        if not result["approved"]:
            return jsonify(error=result["reason"]), 402
        receipt = complete_order(next_folio(), lines, total, "tarjeta",
                                 payment_detail=f"{result['brand']} ****{result['last4']}",
                                 auth_code=result["auth_code"])
        return jsonify(receipt), 201

    if method == "efectivo":
        return jsonify(complete_order(next_folio(), lines, total, "efectivo",
                                      payment_detail="Pago en caja")), 201

    # Transferencia: queda pendiente hasta que el dueño confirme que llegó el dinero.
    folio = next_folio()
    pid = uuid.uuid4().hex[:12]
    with lock:
        pending[pid] = {"id": pid, "folio": folio, "lines": lines, "total": total,
                        "status": "pendiente", "created": time.time(), "receipt": None}
    if AUTOCONFIRM > 0:
        t = threading.Timer(AUTOCONFIRM, lambda: set_transfer(pid, "confirmada"))
        t.daemon = True
        t.start()
    return jsonify(transfer_payload(pending[pid])), 202


def transfer_payload(p):
    return {
        "payment_id": p["id"], "status": p["status"], "folio": p["folio"],
        "amount": float(p["total"]), "reference": p["folio"].replace("-", ""),
        "concept": f"Pedido {p['folio']}", "bank": CONFIG["banco"],
        "beneficiary": CONFIG["beneficiario"], "clabe": CONFIG["clabe"],
        "expires_in": max(0, int(TRANSFER_TTL - (time.time() - p["created"]))),
        "receipt": p["receipt"],
    }


def set_transfer(pid, status):
    """Cambia el estado de una transferencia pendiente. Devuelve el pago o None."""
    with lock:
        p = pending.get(pid)
        if not p or p["status"] != "pendiente":
            return None
        p["status"] = status
        if status == "confirmada":
            p["receipt"] = complete_order(p["folio"], p["lines"], p["total"], "transferencia",
                                          payment_detail=f"Ref. {p['folio'].replace('-', '')}")
        return p


@app.get("/api/orders/<pid>")
def order_status(pid):
    with lock:
        p = pending.get(pid)
        if not p:
            return jsonify(error="Pedido no encontrado."), 404
        if p["status"] == "pendiente" and time.time() - p["created"] > TRANSFER_TTL:
            p["status"] = "expirada"
        return jsonify(transfer_payload(p))


@app.post("/api/orders/<pid>/cancel")
def cancel_order(pid):
    p = set_transfer(pid, "cancelada")
    return jsonify(status="cancelada") if p else (jsonify(error="No se puede cancelar."), 404)


@app.get("/api/payments/pending")
def list_pending():
    if not authorized():
        return jsonify(error="Clave de API incorrecta."), 401
    with lock:
        rows = []
        for p in pending.values():
            if p["status"] == "pendiente" and time.time() - p["created"] > TRANSFER_TTL:
                p["status"] = "expirada"
            if p["status"] == "pendiente":
                rows.append({"payment_id": p["id"], "folio": p["folio"], "total": float(p["total"]),
                             "reference": p["folio"].replace("-", ""),
                             "items": ", ".join(f"{l['qty']}x {l['name']}" for l in p["lines"]),
                             "time": datetime.fromtimestamp(p["created"]).strftime("%H:%M")})
        return jsonify(payments=rows)


@app.post("/api/payments/<pid>/<action>")
def resolve_payment(pid, action):
    if not authorized():
        return jsonify(error="Clave de API incorrecta."), 401
    if action not in ("confirm", "reject"):
        return jsonify(error="Acción inválida."), 400
    p = set_transfer(pid, "confirmada" if action == "confirm" else "rechazada")
    if not p:
        return jsonify(error="Ese pago ya no está pendiente."), 404
    return jsonify(status=p["status"])


# ------------------------------------------------------------ notificaciones
@app.get("/api/notifications")
def get_notifications():
    """Sin 'after' devuelve solo el último id; con 'after' devuelve lo nuevo."""
    after = request.args.get("after", type=int)
    with lock:
        last_id, ver = counters["nid"], counters["menu_v"]
        if after is None:
            return jsonify(notifications=[], last_id=last_id, menu_version=ver)
        return jsonify(notifications=[n for n in notifications if n["id"] > after],
                       last_id=last_id, menu_version=ver)


@app.post("/api/notifications")
def send_notification():
    """Para enviar desde el panel o desde OTRA computadora (requiere X-API-Key)."""
    if not authorized():
        return jsonify(error="Clave de API incorrecta."), 401
    data = request.get_json(silent=True) or {}
    note, error = emit(data.get("type", "info"), data.get("product_id") or None, data.get("message", ""))
    return (jsonify(error=error), 400) if error else (jsonify(note), 201)


@app.post("/api/restock")
def restock():
    if not authorized():
        return jsonify(error="Clave de API incorrecta."), 401
    with lock:
        for pid in [p for p, st in estados.items() if st == "agotado"]:
            set_status(pid, "disponible")
    return jsonify(publish("disponible", "Menú completo",
                           "Ya llegaron los ingredientes: todo el menú está disponible."))


@app.get("/api/admin/menu")
def admin_menu():
    """Menú completo con el estado de cada producto (solo el dueño)."""
    if not authorized():
        return jsonify(error="Clave de API incorrecta."), 401
    with lock:
        return jsonify([{**p, "status": status_of(p["id"])} for p in MENU])


@app.post("/api/products/<pid>/status")
def product_status(pid):
    """Cambia un producto a disponible, agotado o descontinuado (solo el dueño)."""
    if not authorized():
        return jsonify(error="Clave de API incorrecta."), 401
    status = (request.get_json(silent=True) or {}).get("status")
    if pid not in PRODUCTS or status not in STATUSES:
        return jsonify(error="Producto o estado inválido."), 400
    set_status(pid, status)
    return jsonify(id=pid, status=status)


@app.get("/api/health")
def health():
    return jsonify(status="ok", cafe="Café Mimo")


@app.get("/api/menu")
def get_menu():
    """Menú público: los productos descontinuados no aparecen."""
    with lock:
        return jsonify([{**p, "available": status_of(p["id"]) == "disponible"}
                        for p in MENU if status_of(p["id"]) != "descontinuado"])


if __name__ == "__main__":
    ip = lan_ip()
    print("\n  Café Mimo · Backend")
    print(f"  API local ........ http://127.0.0.1:{PORT}/api/menu")
    print(f"  API en tu red .... http://{ip}:{PORT}   (úsala desde otra computadora)")
    print(f"  Clave de API ..... {API_KEY}\n")
    app.run(host="0.0.0.0", port=PORT, threaded=True)
