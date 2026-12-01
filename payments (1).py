"""
Pagos de Café Mimo.

charge_card() valida la tarjeta (Luhn, vigencia, CVV) y la "cobra" en modo
DEMOSTRACIÓN. Para cobrar dinero real, reemplaza el cuerpo de charge_card()
por la llamada a tu procesador (Mercado Pago, Stripe, Clip, Conekta...):
el resto del sistema no necesita cambios.

El número completo y el CVV nunca se guardan ni se imprimen.
"""
import random
import re
import string
from datetime import date

# Tarjetas de prueba que el banco "rechaza"
TEST_DECLINES = {
    "4000000000000002": "El banco rechazó la tarjeta.",
    "4000000000009995": "Fondos insuficientes.",
}


def luhn_ok(number: str) -> bool:
    total, flip = 0, False
    for ch in reversed(number):
        d = int(ch)
        if flip:
            d = d * 2 - 9 if d * 2 > 9 else d * 2
        total += d
        flip = not flip
    return total % 10 == 0


def brand_of(number: str) -> str:
    if number.startswith("4"):
        return "Visa"
    if re.match(r"^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))", number):
        return "Mastercard"
    if number[:2] in ("34", "37"):
        return "American Express"
    return "Tarjeta"


def validate_card(card):
    """Devuelve (datos_limpios, None) o (None, mensaje_de_error)."""
    if not isinstance(card, dict):
        return None, "Faltan los datos de la tarjeta."
    number = re.sub(r"[\s-]", "", str(card.get("number", "")))
    if not number.isdigit() or not 13 <= len(number) <= 19 or not luhn_ok(number):
        return None, "El número de tarjeta no es válido."
    if len(str(card.get("name", "")).strip()) < 3:
        return None, "Escribe el nombre como aparece en la tarjeta."
    m = re.match(r"^(\d{1,2})\s*/\s*(\d{2}|\d{4})$", str(card.get("exp", "")).strip())
    if not m or not 1 <= int(m.group(1)) <= 12:
        return None, "La fecha de vencimiento no es válida (MM/AA)."
    year = int(m.group(2)) + (2000 if len(m.group(2)) == 2 else 0)
    month = int(m.group(1))
    today = date.today()
    if (year, month) < (today.year, today.month):
        return None, "La tarjeta está vencida."
    cvv = str(card.get("cvv", ""))
    need = 4 if brand_of(number) == "American Express" else 3
    if not cvv.isdigit() or len(cvv) != need:
        return None, f"El CVV debe tener {need} dígitos."
    return {"number": number, "last4": number[-4:], "brand": brand_of(number)}, None


def charge_card(card, amount):
    clean, error = validate_card(card)
    if error:
        return {"approved": False, "reason": error}
    if clean["number"] in TEST_DECLINES:
        return {"approved": False, "reason": TEST_DECLINES[clean["number"]]}
    auth = "".join(random.choices(string.ascii_uppercase + string.digits, k=6))
    return {"approved": True, "last4": clean["last4"], "brand": clean["brand"], "auth_code": auth}
