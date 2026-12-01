(() => {
  const $ = (s) => document.querySelector(s);
  const mxn = (n) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get: (k) => { try { return localStorage.getItem(k) || ""; } catch (_) { return ""; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} },
  };
  $("#server").value = store.get("mimo-server") || window.CAFE_CONFIG.API_URL;
  $("#key").value = store.get("mimo-key");

  const base = () => $("#server").value.trim().replace(/\/$/, "");
  const say = (id, msg, ok) => { const f = $(id); f.textContent = msg; f.className = "feedback " + (ok ? "ok" : "err"); };
  const remember = () => { store.set("mimo-server", $("#server").value); store.set("mimo-key", $("#key").value); };

  async function call(path, opts = {}) {
    const res = await fetch(base() + path, {
      ...opts, headers: { "Content-Type": "application/json", "X-API-Key": $("#key").value, ...(opts.headers || {}) },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Error del servidor");
    return data;
  }
  const post = (path, body) => call(path, { method: "POST", body: JSON.stringify(body || {}) });

  const LABEL = { disponible: "Disponible", agotado: "Agotado", descontinuado: "Descontinuado" };
  async function loadProducts() {
    try {
      const menu = await call("/api/admin/menu");
      const keep = $("#product").value;
      $("#product").innerHTML = menu.filter((p) => p.status !== "descontinuado")
        .map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
      if (keep) $("#product").value = keep;
      $("#products").innerHTML = menu.map((p) => {
        const acts = p.status === "disponible"
          ? `<button class="btn btn-ghost" data-id="${p.id}" data-status="agotado">Agotar</button><button class="btn btn-ghost" data-id="${p.id}" data-status="descontinuado">Descontinuar</button>`
          : p.status === "agotado"
          ? `<button class="btn btn-primary" data-id="${p.id}" data-status="disponible">Disponible</button><button class="btn btn-ghost" data-id="${p.id}" data-status="descontinuado">Descontinuar</button>`
          : `<button class="btn btn-primary" data-id="${p.id}" data-status="disponible">Reactivar</button>`;
        return `<div class="prod-row ${p.status === "descontinuado" ? "gone" : ""}"><div class="info"><b>${esc(p.name)}</b><span class="badge ${p.status}">${LABEL[p.status]}</span></div><div class="acts">${acts}</div></div>`;
      }).join("");
    } catch (e) { say("#feedback", e.message === "Clave de API incorrecta." ? e.message : "No se pudo conectar con el servidor.", false); }
  }

  async function loadHistory() {
    try {
      const d = await call("/api/notifications?after=0");
      $("#history").innerHTML = d.notifications.slice().reverse().map((n) =>
        `<li><b>${esc(n.title)}</b><br>${esc(n.message)}<small>${esc(n.timestamp.replace("T", " "))}</small></li>`).join("")
        || '<li class="empty">Aún no hay notificaciones.</li>';
    } catch (_) {}
  }

  async function loadPending() {
    try {
      const d = await call("/api/payments/pending");
      $("#pending").innerHTML = d.payments.map((p) => `
        <div class="pay-row">
          <div><b>${mxn(p.total)}</b> · ${esc(p.folio)}<br><small>${esc(p.items)}<br>Referencia ${esc(p.reference)} · ${esc(p.time)}</small></div>
          <div class="acts">
            <button class="btn btn-primary" data-confirm="${p.payment_id}">Ya llegó el dinero</button>
            <button class="btn btn-ghost" data-reject="${p.payment_id}">Rechazar</button>
          </div></div>`).join("") || '<p class="empty">No hay transferencias pendientes.</p>';
    } catch (e) { $("#pending").innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
  }

  const syncSend = () => { $("#product-box").hidden = $("#type").value === "info"; };
  $("#type").onchange = syncSend;

  $("#send").onclick = async () => {
    remember();
    const type = $("#type").value;
    try {
      await post("/api/notifications", { type, message: $("#message").value, product_id: type === "info" ? null : $("#product").value });
      say("#feedback", "Notificación enviada al kiosco.", true);
      $("#message").value = ""; loadProducts(); loadHistory();
    } catch (e) { say("#feedback", e.message, false); }
  };
  $("#restock").onclick = async () => {
    remember();
    try { await post("/api/restock"); say("#feedback", "Menú reabastecido.", true); loadProducts(); loadHistory(); }
    catch (e) { say("#feedback", e.message, false); }
  };
  $("#products").addEventListener("click", async (e) => {
    const b = e.target.closest("button[data-status]"); if (!b) return;
    try { await post(`/api/products/${b.dataset.id}/status`, { status: b.dataset.status }); say("#feedback", "Producto actualizado.", true); }
    catch (err) { say("#feedback", err.message, false); }
    loadProducts();
  });
  $("#pending").addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const id = b.dataset.confirm || b.dataset.reject;
    try { await post(`/api/payments/${id}/${b.dataset.confirm ? "confirm" : "reject"}`); } catch (err) { alert(err.message); }
    loadPending(); loadHistory();
  });
  $("#server").onchange = $("#key").onchange = () => { remember(); loadProducts(); loadHistory(); loadPending(); };

  syncSend(); loadProducts(); loadHistory(); loadPending();
  setInterval(() => { loadHistory(); loadPending(); }, 2500);
})();
