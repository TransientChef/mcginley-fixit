// Field assets (shown to everyone) + staff "Map assets" walk mode (staff key only).
{
const wait = setInterval(() => { if (window.SID) { clearInterval(wait); init(window.SID); } }, 50);

function init({ map, addChip, esc, nearestAddress }) {
  const TYPES = ["Trash can","Recycling bin","Compactor (Big Belly)","Planter","Tree pit","Bench","Bike rack","Banner pole","Street light","Camera","Mural / art","Other"];
  const CONDS = ["Good","Needs attention","Damaged","Missing"];
  const COND_COLOR = { "Good": "#1f9d55", "Needs attention": "#e07b00", "Damaged": "#d62d20", "Missing": "#6b645c" };
  // Reuse Tory's My Maps icons where they exist; simple drawn icons for the rest.
  const svg = (body, bg) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="${bg}" stroke="#fff" stroke-width="2"/>${body}</svg>`);
  const ICON = {
    "Trash can": svg('<path d="M10 11h12M13 11V9h6v2M11.5 11l1 12h7l1-12" stroke="#fff" stroke-width="2" fill="none" stroke-linejoin="round"/>', "#1f6f43"),
    "Recycling bin": svg('<path d="M10 11h12M11.5 11l1 12h7l1-12M14 15l2-2 2 2M16 13v6" stroke="#fff" stroke-width="2" fill="none"/>', "#1d5fbf"),
    "Compactor (Big Belly)": svg('<rect x="10" y="8" width="12" height="16" rx="2" stroke="#fff" stroke-width="2" fill="none"/><path d="M12 13h8" stroke="#fff" stroke-width="2"/>', "#14532d"),
    "Planter": "data/images/icon-5.png",
    "Tree pit": svg('<circle cx="16" cy="13" r="6" fill="#fff"/><path d="M16 19v6" stroke="#fff" stroke-width="2.5"/>', "#3f7d20"),
    "Bench": svg('<path d="M9 14h14M9 18h14M11 18v5M21 18v5" stroke="#fff" stroke-width="2"/>', "#7a5230"),
    "Bike rack": svg('<circle cx="11" cy="19" r="4" stroke="#fff" stroke-width="2" fill="none"/><circle cx="21" cy="19" r="4" stroke="#fff" stroke-width="2" fill="none"/><path d="M11 19l4-7h4l2 7M15 12l-1-2" stroke="#fff" stroke-width="2" fill="none"/>', "#0e7490"),
    "Banner pole": "data/images/icon-4.png",
    "Street light": "data/images/icon-1.png",
    "Camera": svg('<rect x="8" y="12" width="12" height="9" rx="1.5" fill="#fff"/><path d="M20 15l5-3v9l-5-3z" fill="#fff"/>', "#2b6cff"),
    "Mural / art": svg('<path d="M10 22l4-10 4 6 2-3 3 7z" fill="#fff"/>', "#9d2d6b"),
    "Other": svg('<circle cx="16" cy="16" r="4" fill="#fff"/>', "#5b4b8a"),
  };
  const iconFor = (a) => a.icon
    ? L.icon({ iconUrl: a.icon, iconSize: [33, 33], iconAnchor: [16, 33], popupAnchor: [0, -30], className: "aicon" })
    : L.icon({ iconUrl: ICON[a.type] || ICON.Other, iconSize: [28, 28], iconAnchor: [14, 28], popupAnchor: [0, -26], className: "aicon" });

  // ---------- Assets in the site database (walk-mapped + imported from My Maps) ----------
  let key = ""; try { key = sessionStorage.getItem("sidKey") || ""; } catch {}
  const staff = location.hash === "#staff" || !!key;
  const groups = {}, PLURAL = { "Street light": "Street lights", "Banner pole": "Banners", "Planter": "Planters", "Trash can": "Trash cans", "Bench": "Benches" };
  const MYMAPS = { "Street light": "Street Lights", "Banner pole": "Banners", "Planter": "Planters" };
  let assets = [];
  const popup = (a) => {
    const d = document.createElement("div"); d.className = "pop";
    d.innerHTML = `${a.photoId ? `<img src="/api/photo/${encodeURIComponent(a.photoId)}" alt="">` : ""}
    <h3>${esc(a.type)}</h3><p><span class="tag" style="background:${COND_COLOR[a.condition] || "#999"}">${esc(a.condition)}</span>${a.pole ? ` <span class="muted">Pole #${esc(a.pole)}</span>` : ""}</p>
    ${a.note ? `<p>${esc(a.note)}</p>` : ""}${a.address ? `<p class="muted">${esc(a.address)}</p>` : ""}`;
    if (staff) {
      const tools = document.createElement("div");
      tools.innerHTML = `<select class="ec" style="margin-bottom:6px">${CONDS.map((c) => `<option${c === a.condition ? " selected" : ""}>${c}</option>`).join("")}</select>
        <div style="display:flex;gap:6px"><button class="btn alt mv" style="flex:1">Move</button><button class="btn alt rm" style="flex:1;color:#d62d20">Remove</button></div><p class="muted st" style="margin:6px 0 0"></p>`;
      const say = (t) => { tools.querySelector(".st").textContent = t; };
      tools.querySelector(".ec").onchange = async (e) => { say("Saving…"); say((await save(a.id, { condition: e.target.value })) ? "Saved." : "Couldn't save. Check the staff key."); };
      tools.querySelector(".mv").onclick = () => {
        if (!a._m._map) { map.setView([a.lat, a.lng], 18, { animate: false }); syncLights(); }
        const m = a._m; map.closePopup(); m.dragging.enable(); m.setOpacity(.75);
        showToast("Drag the icon to its real spot. It saves when you let go.");
        m.once("dragend", async () => { m.dragging.disable(); m.setOpacity(1); const ll = m.getLatLng();
          showToast((await save(a.id, { lat: ll.lat, lng: ll.lng })) ? "Moved and saved." : "Move didn't save. Check the staff key."); });
      };
      tools.querySelector(".rm").onclick = async (e) => {
        if (e.target.dataset.armed !== "1") { e.target.dataset.armed = "1"; e.target.textContent = "Tap again"; return; }
        const r = await fetch("/api/assets/" + encodeURIComponent(a.id), { method: "DELETE", headers: { "x-admin-key": key } });
        if (r.ok) { map.closePopup(); loadAssets(); } else say("Couldn't remove. Check the staff key.");
      };
      d.appendChild(tools);
    }
    return d;
  };
  async function save(id, patch) {
    if (!key) { key = (prompt0() || ""); if (!key) return false; }
    const r = await fetch("/api/assets/" + encodeURIComponent(id), { method: "PATCH", headers: { "content-type": "application/json", "x-admin-key": key }, body: JSON.stringify(patch) });
    if (r.ok) { try { sessionStorage.setItem("sidKey", key); } catch {} return true; }
    if (r.status === 401) { key = ""; try { sessionStorage.removeItem("sidKey"); } catch {} }
    return false;
  }
  const prompt0 = () => { const k = document.getElementById("staffKey"); return k ? k.value.trim() : ""; };
  let toastT; const toast = document.createElement("div");
  toast.style.cssText = "position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:1200;background:#1d1a17;color:#fff;padding:10px 16px;border-radius:999px;font-weight:600;display:none;max-width:90vw;text-align:center";
  document.body.appendChild(toast);
  function showToast(t) { toast.textContent = t; toast.style.display = "block"; clearTimeout(toastT); toastT = setTimeout(() => toast.style.display = "none", 3500); }

  const lightCanvas = L.canvas({ padding: 0.3 });
  let lightList = [];
  function syncLights() {
    const z = map.getZoom(), g = groups["Street light"]; if (!g) return;
    const icons = z >= 18, r = z >= 17 ? 4 : z >= 16 ? 3 : 2;
    g.layer.clearLayers();
    if (z < 15) return;
    for (const a of lightList) { if (icons) a._m.addTo(g.layer); else { a._d.setRadius(r); a._d.addTo(g.layer); } }
  }
  map.on("zoomend", syncLights);

  async function loadAssets() {
    try { const r = await fetch("/api/assets"); if (!r.ok) return; assets = await r.json(); } catch { return; }
    Object.values(groups).forEach((g) => g.layer.clearLayers()); lightList = [];
    const counts = {};
    assets.forEach((a) => {
      if (!groups[a.type]) {
        const layer = L.layerGroup().addTo(map);
        groups[a.type] = { layer, chip: addChip(PLURAL[a.type] || a.type, "#1f6f43", layer, a.icon || ICON[a.type] || ICON.Other) };
      }
      counts[a.type] = (counts[a.type] || 0) + 1;
      if (/^street light$/i.test(a.type)) {
        // ~1,000 lights: draw them as small dots on one canvas, full icons only when zoomed all the way in.
        const out = a.condition && a.condition !== "Good";
        a._d = L.circleMarker([a.lat, a.lng], { renderer: lightCanvas, radius: 3, stroke: true, weight: 1, color: out ? "#7f1d1d" : "#5c4a00", fillColor: out ? "#ef4444" : "#facc15", fillOpacity: 1 }).bindPopup(() => popup(a));
        a._m = L.marker([a.lat, a.lng], { icon: iconFor(a), title: a.type }).bindPopup(() => popup(a));
        lightList.push(a);
        return;
      }
      a._m = L.marker([a.lat, a.lng], { icon: iconFor(a), title: a.type }).bindPopup(() => popup(a)).addTo(groups[a.type].layer);
    });
    syncLights();
    for (const [t, g] of Object.entries(groups)) {
      const n = counts[t] || 0, lbl = g.chip.lastChild; if (lbl && lbl.nodeType === 3) lbl.textContent = `${PLURAL[t] || t} (${n})`;
    }
    // Once My Maps items live in the database, hide the read-only copies from the file.
    await (window.SID.kmlReady || Promise.resolve());
    const imported = new Set(assets.filter((a) => a.source === "My Maps").map((a) => a.type));
    for (const [t, folder] of Object.entries(MYMAPS)) if (imported.has(t)) window.SID.hideKml(folder);
  }
  loadAssets();

  // ---------- Staff walk mode: open the site with #staff ----------
  if (!staff) return;

  const css = document.createElement("style");
  css.textContent = `#walkBtn{position:fixed;z-index:950;right:14px;bottom:calc(18px + env(safe-area-inset-bottom));background:#1f6f43;color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.3);min-height:56px;font-size:16px;padding:0 20px}
  #walkSheet .types{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
  #walkSheet .types button,#walkSheet .conds button{min-height:52px;border:1px solid var(--line);border-radius:10px;background:#fff;font:500 13px Inter;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:4px}
  #walkSheet .types img{width:24px;height:24px;object-fit:contain}
  #walkSheet .conds{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
  #walkSheet [aria-pressed=true]{outline:3px solid var(--ink);background:#f3efe9!important}
  #gpsStat{font-size:14px;font-weight:600}`;
  document.head.appendChild(css);

  const btn = document.createElement("button");
  btn.id = "walkBtn"; btn.className = "btn"; btn.textContent = "+ Map an asset";
  document.body.appendChild(btn);

  const sheet = document.createElement("section");
  sheet.className = "sheet"; sheet.id = "walkSheet";
  sheet.innerHTML = `<h2>Map an asset</h2>
    <div id="keyRow" ${key ? 'style="display:none"' : ""}><label for="staffKey">Staff key</label><input id="staffKey" type="password" autocomplete="off"></div>
    <p id="gpsStat" class="muted">Getting your location…</p>
    <p class="muted" style="margin:0">Stand next to the item. Drag the green pin if it's off.</p>
    <label>What is it?</label><div class="types">${TYPES.map((t) => `<button type="button" data-t="${esc(t)}" aria-pressed="false"><img src="${ICON[t]}" alt="">${esc(t)}</button>`).join("")}</div>
    <div id="poleRow" style="display:none"><label for="pole">PSE&amp;G pole # (optional: or just photograph the tag)</label><input id="pole" maxlength="30" inputmode="text" autocapitalize="characters"></div>
    <label>Condition</label><div class="conds">${CONDS.map((c) => `<button type="button" data-c="${c}" aria-pressed="${c === "Good"}">${c}</button>`).join("")}</div>
    <label for="aaddr">Nearest address (optional)</label><input id="aaddr" maxlength="120" placeholder="Fills in automatically">
    <label for="anote">Note (optional)</label><input id="anote" maxlength="300" placeholder="e.g. dented lid, no liner">
    <label for="aphoto">Photo (optional)</label><input type="file" id="aphoto" accept="image/*" capture="environment">
    <div class="err" id="aerr" role="alert"></div>
    <div class="row"><button type="button" class="btn alt" id="aclose">Done</button><button type="button" class="btn" id="asave">Save &amp; next</button></div>
    <p class="muted" id="acount"></p>`;
  document.body.appendChild(sheet);
  const q = (s) => sheet.querySelector(s);

  let type = null, cond = "Good", pos = null, acc = null, watchId = null, photo = null, saved = 0;
  try { type = localStorage.getItem("sidLastType"); } catch {}
  const pin = L.marker([0, 0], { draggable: true, icon: L.divIcon({ className: "", html: '<div style="width:22px;height:22px;border-radius:50%;background:#1f6f43;border:3px solid #fff;box-shadow:0 0 0 3px #1f6f43"></div>', iconSize: [22, 22] }) });
  pin.on("dragend", () => { pos = pin.getLatLng(); acc = null; q("#gpsStat").textContent = "Pin placed by hand."; q("#aaddr").dataset.auto = "1"; autoAddr(pos); });

  const setType = (t) => {
    type = t;
    sheet.querySelectorAll("[data-t]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.t === t)));
    q("#poleRow").style.display = t === "Street light" ? "block" : "none";
  };
  if (type) setType(type);
  q(".types").onclick = (e) => { const b = e.target.closest("[data-t]"); if (b) setType(b.dataset.t); };
  q(".conds").onclick = (e) => { const b = e.target.closest("[data-c]"); if (!b) return; cond = b.dataset.c; sheet.querySelectorAll("[data-c]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); };

  let lastGeo = 0;
  const autoAddr = (ll) => {
    const f = q("#aaddr"); if (f.value && f.dataset.auto !== "1") return;
    const now = Date.now(); if (now - lastGeo < 1500) return; lastGeo = now;
    nearestAddress(ll).then((a) => { if (a && (!f.value || f.dataset.auto === "1")) { f.value = "Near " + a; f.dataset.auto = "1"; } });
  };
  function startGps() {
    if (!navigator.geolocation) { q("#gpsStat").textContent = "No GPS on this device. Tap the map to place the pin."; return; }
    watchId = navigator.geolocation.watchPosition((p) => {
      if (pin._manual) return;
      pos = L.latLng(p.coords.latitude, p.coords.longitude); acc = p.coords.accuracy;
      pin.setLatLng(pos).addTo(map); autoAddr(pos);
      if (!map.getBounds().contains(pos) || map.getZoom() < 18) map.setView(pos, 19);
      q("#gpsStat").textContent = `Location locked (±${Math.round(acc)} m)` + (acc > 15 ? ". Weak signal: drag the pin to the exact spot." : "");
    }, () => { q("#gpsStat").textContent = "Couldn't get GPS. Tap the map to place the pin."; }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 });
  }
  pin.on("dragstart", () => { pin._manual = true; });
  map.on("click", (e) => { if (!sheet.classList.contains("open")) return; pin._manual = true; pos = e.latlng; acc = null; pin.setLatLng(pos).addTo(map); q("#gpsStat").textContent = "Pin placed by hand."; q("#aaddr").dataset.auto = "1"; autoAddr(pos); });

  btn.onclick = () => { document.querySelectorAll(".sheet.open").forEach((s) => s.classList.remove("open")); sheet.classList.add("open"); pin._manual = false; if (watchId == null) startGps(); };
  q("#aclose").onclick = () => { sheet.classList.remove("open"); map.removeLayer(pin); if (watchId != null) { navigator.geolocation.clearWatch(watchId); watchId = null; } };
  q("#aphoto").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const img = await createImageBitmap(f); const s = Math.min(1, 1400 / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); photo = c.toDataURL("image/jpeg", 0.75);
    } catch { q("#aerr").textContent = "Couldn't read that photo."; }
  };
  q("#asave").onclick = async () => {
    q("#aerr").textContent = "";
    if (!key) { key = q("#staffKey").value.trim(); if (!key) return void (q("#aerr").textContent = "Enter the staff key."); }
    if (!pos) return void (q("#aerr").textContent = "No location yet. Wait for GPS or tap the map.");
    if (!type) return void (q("#aerr").textContent = "Pick what it is.");
    q("#asave").disabled = true; q("#asave").textContent = "Saving…";
    try {
      const r = await fetch("/api/assets", { method: "POST", headers: { "content-type": "application/json", "x-admin-key": key },
        body: JSON.stringify({ type, condition: cond, lat: pos.lat, lng: pos.lng, accuracy: acc, note: q("#anote").value, address: q("#aaddr").value, pole: q("#pole").value, photo }) });
      const d = await r.json();
      if (r.status === 401) { key = ""; q("#keyRow").style.display = "block"; throw new Error("Staff key not accepted."); }
      if (!r.ok) throw new Error(d.error || "Save failed");
      try { sessionStorage.setItem("sidKey", key); localStorage.setItem("sidLastType", type); } catch {}
      q("#keyRow").style.display = "none";
      saved++; q("#acount").textContent = `${saved} saved this walk. Last: ${type}.`;
      q("#anote").value = ""; q("#aaddr").value = ""; q("#aaddr").dataset.auto = ""; lastGeo = 0; q("#pole").value = ""; q("#aphoto").value = ""; photo = null; pin._manual = false;
      cond = "Good"; sheet.querySelectorAll("[data-c]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.c === "Good")));
      loadAssets();
    } catch (err) { q("#aerr").textContent = err.message; }
    finally { q("#asave").disabled = false; q("#asave").textContent = "Save & next"; }
  };
}
}
