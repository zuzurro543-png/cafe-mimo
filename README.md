# ☕ Café Mimo · Kiosco de autocobro

```
cafe-mimo/
├── backend/     API en Python (Flask): menú, pedidos, recibos y notificaciones
└── frontend/    Pantallas del kiosco (HTML/CSS/JS) + servidor estático en Python
```

## Pagos
- **Tarjeta:** formulario con validación real (Luhn, vencimiento, CVV). Está en *modo demostración*: aprueba cualquier tarjeta válida (prueba con `4242 4242 4242 4242`); `4000 0000 0000 0002` simula un rechazo. Para cobrar dinero real conecta tu procesador (Mercado Pago, Stripe, Clip…) dentro de `charge_card()` en `backend/payments.py`.
- **Transferencia:** el kiosco muestra CLABE, referencia y monto. El pedido queda pendiente hasta que tú pulses **"Ya llegó el dinero"** en el Panel del dueño.
- **Tus datos:** edita `backend/config.json` con el Bloc de notas (banco, beneficiario, **tu CLABE**, clave de API).

## Panel del dueño (solo tú)
Los clientes no ven ningún enlace al panel. Entra desde tu computadora o desde otra de la red a `http://IP_DEL_KIOSCO:8000/admin.html` y escribe tu clave de API (`backend/config.json`).
- **Notificaciones:** solo salen las que tú envías; no hay avisos automáticos ni aleatorios.
- **Productos:** marca cada uno como *Agotado* (aparece gris en el menú), *Descontinuado* (desaparece del menú) o vuelve a ponerlo *Disponible*. El kiosco se actualiza solo y el estado se guarda en `backend/estado.json`.
- **Transferencias:** confirma con "Ya llegó el dinero".
- **Por consola:** `python send_notification.py --server http://IP:5000 --producto latte --estado descontinuado`

## Abrirlo como aplicación (lo más fácil)
Doble clic en **`Iniciar Cafe Mimo.bat`**. Instala Flask la primera vez, enciende todo y abre Café Mimo en su propia ventana. Al cerrar la ventana, se apaga.
Para pantalla completa tipo kiosco: en una terminal, `set CAFE_KIOSK=1` y luego `python launcher.py` (salir con Alt+F4).

**Crear un .exe** (doble clic y sin Python en la otra PC): doble clic en **`Crear EXE.bat`**; el resultado queda en `dist\CafeMimo.exe`.

---
## Modo manual (dos terminales)
**1. Backend** (terminal 1)
```
cd backend
pip install -r requirements.txt
python app.py
```
**2. Frontend** (terminal 2)
```
cd frontend
python server.py
```
Abre **http://localhost:8000** → pantalla de inicio → menú → pago → recibo.

## Enviar notificaciones desde otra computadora
Las dos computadoras deben estar en la misma red. Al iniciar, el backend muestra su IP (ej. `192.168.1.50`).
Si no conecta, permite los puertos 5000 y 8000 en el firewall.

**Opción A – Panel web:** desde la otra computadora abre `http://IP_DEL_KIOSCO:8000/admin.html`.
**Opción B – Script** (copia solo `send_notification.py`, no requiere instalar nada):
```
python send_notification.py --server http://192.168.1.50:5000 --productos
python send_notification.py --server http://192.168.1.50:5000 --tipo agotado --producto latte
python send_notification.py --server http://192.168.1.50:5000 --tipo info --mensaje "Cerramos en 10 min"
```
**Clave de API:** por defecto `mimo-2026`. Cámbiala con la variable `CAFE_API_KEY` antes de iniciar el backend.

## Si el backend está en otra máquina
Edita `frontend/config.js` y pon `API_URL: "http://IP:5000"`.
