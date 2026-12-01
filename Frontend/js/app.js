(() => {
  const API = (window.CAFE_CONFIG || {}).API_URL;
  const $ = (s) => document.querySelector(s);
  const mxn = (n) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const TINTS = ["#FFE4EC", "#FFF0B8", "#CDEEDD", "#E6DCFA", "#FFE0CC", "#D6ECFA"];
  const TITLES = { cafe: "Cafés", postre: "Postres" };

  const state = { menu: [], cart: {}, tab: "cafe", lastId: null, menuV: null };
  let audioCtx = null;

  async function api(path, opts) {
    const res = await fetch(API + path, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || "Error del servidor"), { status: res.status, data });
    return data;
  }

  function show(id) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
    window.scrollTo(0, 0);
  }

  const tintOf = (id) => TINTS[state.menu.findIndex((p) => p.id === id) % TINTS.length];
  const byId = (id) => state.menu.find((p) => p.id === id);

  function setOnline(ok) {
    const el = $("#status");
    el.className = "status " + (ok ? "ok" : "bad");
    el.querySelector("span").textContent = ok ? "En línea" : "Sin conexión";
  }

  /* ---------------------------------------------------------------- menú */
  async function loadMenu() {
    try {
      state.menu = await api("/api/menu");
      setOnline(true);
    } catch (e) {
      setOnline(false);
      if (!state.menu.length) {
        $("#grid").innerHTML = `<div class="msg"><p>No pudimos conectar con el servidor.<br>Revisa que el backend esté encendido.</p><button class="btn btn-primary" id="retry">Reintentar</button></div>`;
        $("#retry").onclick = loadMenu;
      }
      return [];
    }
    const removed = [];
    Object.keys(state.cart).forEach((id) => {
      const p = byId(id);
      if (!p || !p.available) { removed.push(p ? p.name : id); delete state.cart[id]; }
    });
    renderGrid();
    renderCart();
    return removed;
  }

  function renderGrid() {
    const items = state.menu.filter((p) => p.category === state.tab);
    $("#cat-title").textContent = TITLES[state.tab];
    $("#grid").innerHTML = items.map((p) => `
      <article class="card ${p.available ? "" : "off"}" style="--tint:${tintOf(p.id)}">
        ${p.available ? "" : '<span class="ribbon">Agotado</span>'}
        <div class="art">${ART[p.id]}</div>
        <h3>${esc(p.name)}</h3>
        <p>${esc(p.desc)}</p>
        <div class="row">
          <span class="price">${mxn(p.price)} <small>MXN</small></span>
          <button class="add" data-add="${p.id}" ${p.available ? "" : "disabled"}>${p.available ? "Agregar" : "Sin stock"}</button>
        </div>
      </article>`).join("");
  }

  /* ------------------------------------------------------------- carrito */
  const cartTotal = () => Object.entries(state.cart).reduce((t, [id, q]) => t + byId(id).price * q, 0);

  function renderCart() {
    const entries = Object.entries(state.cart);
    $("#lines").innerHTML = entries.length
      ? entries.map(([id, q]) => {
          const p = byId(id);
          return `<li class="line" style="--tint:${tintOf(id)}">
            <div class="mini">${ART[id]}</div>
            <div><div class="n">${esc(p.name)}</div>
              <div class="qty"><button data-dec="${id}" aria-label="Quitar uno">−</button><b>${q}</b><button data-inc="${id}" aria-label="Agregar uno">+</button></div></div>
            <div class="amt">${mxn(p.price * q)}</div></li>`;
        }).join("")
      : `<li class="empty">Tu pedido está vacío.<br>Toca “Agregar” en lo que se te antoje.</li>`;
    $("#total").textContent = mxn(cartTotal());
    $("#pay").disabled = $("#clear").disabled = !entries.length;
  }

  function change(id, d) {
    const q = (state.cart[id] || 0) + d;
    if (q <= 0) delete state.cart[id]; else state.cart[id] = Math.min(q, 10);
    renderCart();
  }

  /* ---------------------------------------------------------------- pago */
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function openModal(html) { $("#modal-body").innerHTML = html; $("#modal").hidden = false; }
  function closeModal() { stopTransferPolling(); $("#modal").hidden = true; }
  const spinnerView = (title, sub) => `<div class="spinner"></div><h2 id="modal-title">${title}</h2><p class="sum">${sub}</p>`;

  function openPayment() {
    openModal(`
      <h2 id="modal-title">¿Cómo quieres pagar?</h2>
      <p class="sum">Total a pagar <b>${mxn(cartTotal())}</b></p>
      <div class="methods">
        <button class="method" data-pay="tarjeta"><b>Tarjeta de crédito o débito</b><span>Visa, Mastercard o American Express</span></button>
        <button class="method" data-pay="transferencia"><b>Transferencia</b><span>SPEI desde tu app del banco</span></button>
        <button class="method" data-pay="efectivo"><b>Efectivo</b><span>Paga en caja al recoger</span></button>
      </div>
      <button class="btn btn-ghost btn-block" data-close>Volver al menú</button>`);
  }

  const orderItems = () => Object.entries(state.cart).map(([id, qty]) => ({ id, qty }));
  const postOrder = (body) => api("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items: orderItems(), ...body }) });

  async function finish(receipt) {
    state.cart = {};
    closeModal();
    renderCart();
    showReceipt(receipt);
  }

  async function failOrder(e) {
    closeModal();
    toast({ type: "agotado", title: "No se pudo completar el pedido", message: e.message });
    await loadMenu();
  }

  /* ----- Efectivo */
  async function payCash() {
    openModal(spinnerView("Registrando tu pedido…", "Un momentito, por favor."));
    try {
      const [receipt] = await Promise.all([postOrder({ payment_method: "efectivo" }), wait(1200)]);
      finish(receipt);
    } catch (e) { failOrder(e); }
  }

  /* ----- Tarjeta */
  function openCardForm() {
    openModal(`
      <h2 id="modal-title">Pago con tarjeta</h2>
      <p class="sum">Total a pagar <b>${mxn(cartTotal())}</b></p>
      <div class="form">
        <label for="c-num">Número de tarjeta</label>
        <input id="c-num" inputmode="numeric" autocomplete="off" placeholder="0000 0000 0000 0000" maxlength="23">
        <label for="c-name">Nombre en la tarjeta</label>
        <input id="c-name" autocomplete="off" placeholder="Como aparece en la tarjeta">
        <div class="two">
          <div><label for="c-exp">Vence (MM/AA)</label><input id="c-exp" inputmode="numeric" autocomplete="off" placeholder="MM/AA" maxlength="5"></div>
          <div><label for="c-cvv">CVV</label><input id="c-cvv" type="password" inputmode="numeric" autocomplete="off" placeholder="•••" maxlength="4"></div>
        </div>
        <p class="form-err" id="c-err" role="alert"></p>
        <button class="btn btn-primary btn-block" id="c-submit" data-submit-card>Pagar ${mxn(cartTotal())}</button>
        <button class="btn btn-ghost btn-block" data-back>Cambiar método</button>
      </div>`);
    $("#c-num").focus();
  }

  async function submitCard() {
    const card = { number: $("#c-num").value, name: $("#c-name").value, exp: $("#c-exp").value, cvv: $("#c-cvv").value };
    const err = $("#c-err"), btn = $("#c-submit");
    if (!card.number.trim() || !card.name.trim() || !card.exp.trim() || !card.cvv.trim()) {
      err.textContent = "Completa todos los datos de la tarjeta."; return;
    }
    err.textContent = ""; btn.disabled = true; btn.textContent = "Procesando pago…";
    try {
      const [receipt] = await Promise.all([postOrder({ payment_method: "tarjeta", card }), wait(1500)]);
      finish(receipt);
    } catch (e) {
      if (e.status === 402 || e.status === 400) { err.textContent = e.message; btn.disabled = false; btn.textContent = `Pagar ${mxn(cartTotal())}`; }
      else failOrder(e);
    }
  }

  /* ----- Transferencia */
  let transferTimer = null, transferId = null;
  function stopTransferPolling() { clearTimeout(transferTimer); transferTimer = null; }

  async function startTransfer() {
    openModal(spinnerView("Generando tus datos de pago…", "Un momentito, por favor."));
    try {
      const t = await postOrder({ payment_method: "transferencia" });
      transferId = t.payment_id;
      openModal(`
        <h2 id="modal-title">Pago por transferencia</h2>
        <p class="sum">Transfiere exactamente <b>${mxn(t.amount)}</b></p>
        <dl class="bank">
          <div><dt>Banco</dt><dd>${esc(t.bank)}</dd></div>
          <div><dt>Beneficiario</dt><dd>${esc(t.beneficiary)}</dd></div>
          <div><dt>CLABE</dt><dd>${esc(t.clabe)} <button class="copy" data-copy="${esc(t.clabe)}">Copiar</button></dd></div>
          <div><dt>Referencia</dt><dd>${esc(t.reference)} <button class="copy" data-copy="${esc(t.reference)}">Copiar</button></dd></div>
          <div><dt>Concepto</dt><dd>${esc(t.concept)}</dd></div>
        </dl>
        <div class="waiting"><span class="spinner small"></span><span id="t-status">Esperando la confirmación de tu pago…</span></div>
        <button class="btn btn-ghost btn-block" data-cancel-transfer>Cancelar pago</button>`);
      pollTransfer();
    } catch (e) { failOrder(e); }
  }

  async function pollTransfer() {
    try {
      const t = await api(`/api/orders/${transferId}`);
      if (t.status === "confirmada") return finish(t.receipt);
      if (t.status !== "pendiente") {
        const msg = { rechazada: "No pudimos confirmar tu transferencia.", expirada: "El tiempo para pagar terminó.", cancelada: "Cancelaste el pago." }[t.status];
        closeModal();
        return toast({ type: "agotado", title: "Pago no completado", message: msg + " Puedes intentarlo de nuevo." });
      }
    } catch (_) { /* reintenta */ }
    transferTimer = setTimeout(pollTransfer, 2000);
  }

  async function cancelTransfer() {
    stopTransferPolling();
    try { await api(`/api/orders/${transferId}/cancel`, { method: "POST" }); } catch (_) {}
    closeModal();
  }

  function choose(method) {
    if (method === "tarjeta") openCardForm();
    else if (method === "transferencia") startTransfer();
    else payCash();
  }

  /* -------------------------------------------------------------- recibo */
  function showReceipt(r) {
    $("#ticket").innerHTML = `
      <div class="head">${ART.mascot}<h2>Café Mimo</h2><div class="muted">Café y postres hechos con cariño</div></div>
      <hr>
      <div class="meta"><span>Folio ${esc(r.folio)}</span><span>${esc(r.date)}</span></div>
      <div class="meta muted"><span>${esc(r.kiosk)}</span><span>Pago: ${esc(r.payment_method)}</span></div>
      ${r.payment_detail ? `<div class="meta muted"><span>${esc(r.payment_detail)}</span><span>${r.auth_code ? "Aut. " + esc(r.auth_code) : ""}</span></div>` : ""}
      <hr>
      ${r.lines.map((l) => `<div class="item"><span>${l.qty}x</span><span>${esc(l.name)}</span><span>${mxn(l.amount)}</span></div>`).join("")}
      <hr>
      <div class="sumrow"><span>Subtotal</span><span>${mxn(r.subtotal)}</span></div>
      <div class="sumrow"><span>IVA 16%</span><span>${mxn(r.iva)}</span></div>
      <div class="sumrow grand"><span>TOTAL</span><span>${mxn(r.total)} MXN</span></div>
      <hr>
      <div class="thanks">¡Gracias por tu visita!</div>
      <div class="muted" style="text-align:center">Recoge tu pedido en el mostrador</div>`;
    show("receipt");
  }

  /* ------------------------------------------------------ notificaciones */
  function chime() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      [660, 880].forEach((f, i) => {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain(), t = audioCtx.currentTime + i * 0.14;
        o.type = "sine"; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.15, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.connect(g).connect(audioCtx.destination); o.start(t); o.stop(t + 0.4);
      });
    } catch (_) { /* el audio es opcional */ }
  }

  function toast(n, silent) {
    const icon = { agotado: "!", disponible: "✓", info: "i" }[n.type] || "i";
    const el = document.createElement("div");
    el.className = "toast " + (n.type || "info");
    el.setAttribute("role", "status");
    el.innerHTML = `<div class="ic">${icon}</div><div><b>${esc(n.title)}</b><span>${esc(n.message)}</span></div><button aria-label="Cerrar">×</button>`;
    const close = () => el.remove();
    el.querySelector("button").onclick = close;
    $("#toasts").appendChild(el);
    setTimeout(close, 9000);
    if (!silent) chime();
  }

  async function poll() {
    try {
      const d = await api(state.lastId === null ? "/api/notifications" : `/api/notifications?after=${state.lastId}`);
      state.lastId = d.last_id;
      const menuChanged = state.menuV !== null && d.menu_version !== state.menuV;
      state.menuV = d.menu_version;
      setOnline(true);
      if (d.notifications.length || menuChanged) {
        const removed = await loadMenu();
        d.notifications.forEach((n) => toast(n));
        if (removed.length) toast({ type: "info", title: "Actualizamos tu pedido", message: `Quitamos de tu carrito: ${removed.join(", ")}.` }, true);
      }
    } catch (_) { setOnline(false); }
    setTimeout(poll, 2000);
  }

  /* -------------------------------------------------------------- eventos */
  document.addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.add) change(t.dataset.add, 1);
    else if (t.dataset.inc) change(t.dataset.inc, 1);
    else if (t.dataset.dec) change(t.dataset.dec, -1);
    else if (t.dataset.pay) choose(t.dataset.pay);
    else if ("submitCard" in t.dataset) submitCard();
    else if ("back" in t.dataset) openPayment();
    else if ("cancelTransfer" in t.dataset) cancelTransfer();
    else if (t.dataset.copy) { navigator.clipboard && navigator.clipboard.writeText(t.dataset.copy).catch(() => {}); t.textContent = "Copiado"; }
    else if ("close" in t.dataset) closeModal();
    else if (t.classList.contains("tab")) {
      state.tab = t.dataset.tab;
      document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b === t));
      renderGrid();
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "c-num") {
      const d = e.target.value.replace(/\D/g, "").slice(0, 19);
      e.target.value = d.replace(/(.{4})/g, "$1 ").trim();
    } else if (e.target.id === "c-exp") {
      const d = e.target.value.replace(/\D/g, "").slice(0, 4);
      e.target.value = d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d;
    } else if (e.target.id === "c-cvv") e.target.value = e.target.value.replace(/\D/g, "");
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.closest(".form")) submitCard(); });
  $("#start").onclick = () => { chime(); show("menu"); loadMenu(); };
  $("#pay").onclick = openPayment;
  $("#clear").onclick = () => { state.cart = {}; renderCart(); };
  $("#print").onclick = () => window.print();
  $("#again").onclick = () => { state.tab = "cafe"; document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === "cafe")); show("intro"); };

  $("#intro-art").innerHTML = ART.mascot;
  $("#brand-art").innerHTML = ART.mascot;
  loadMenu().then(poll);
})();
