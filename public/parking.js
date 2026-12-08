// "Where can I park?" layer. Each curb (one line per side of each block) is colored by what a visitor can do at a chosen time.
// Honest by default: a curb is green only if it's metered (ParkMobile) or verified by staff. Everything else is grey until checked.
// Sources: ParkMobile public zone map (meters, lots), Jersey City Open Data parking-zones0 (permit rules, 2020),
// OpenStreetMap streets via /api/streets, staff verifications via /api/curbs, fixed corrections in data/parking-overrides.json.
// Direct link: /map#parking   Staff marking: /map#staff (then Parking chip, tap a curb)
{
const PUBLIC = true;
const wait = setInterval(() => { if (window.SID) { clearInterval(wait); init(window.SID); } }, 50);

function init({ map, addChip, esc }) {
  let key = ""; try { key = sessionStorage.getItem("sidKey") || ""; } catch {}
  const staff = /#staff/.test(location.hash) || !!key;
  if (!PUBLIC && !staff) return;

  const group = L.layerGroup();
  const AREA = { s: 40.7203, n: 40.7322, w: -74.0768, e: -74.0598 };
  const C = { free: "#16a34a", pay: "#2563eb", limit: "#d97706", no: "#d9534f", unk: "#8a94a6" };
  const WORD = { free: "Park free", pay: "Pay the meter (2 hr max)", limit: "2-hour limit", no: "No parking for visitors", unk: "Not verified yet: check signs" };
  const TIMES = [["now", "Right now"], ["wkn", "Weeknight 7pm"], ["wkd", "Weekday noon"], ["sat", "Saturday"], ["sun", "Sunday"]];
  let when = "now";
  const at = () => {
    if (when === "now") { const d = new Date(); return { dow: d.getDay(), h: d.getHours() + d.getMinutes() / 60 }; }
    return { wkn: { dow: 3, h: 19 }, wkd: { dow: 3, h: 12 }, sat: { dow: 6, h: 19 }, sun: { dow: 0, h: 13 } }[when];
  };
  const weekday = t => t.dow >= 1 && t.dow <= 5;
  const meterOn = t => t.dow >= 1 && t.dow <= 6 && t.h >= 9 && t.h < 18;
  const zoneHit = (z, t) => !z ? null : z.t === "z2" ? (weekday(t) && t.h >= 8 && t.h < 17 ? "limit" : null) : (weekday(t) && t.h >= 15 && t.h < 21 ? "no" : null);

  function status(sd, t) {
    const v = sd.verified || sd.fix;
    if (v && v.status === "nopark") return "no";
    if ((v && v.status === "meter") || sd.meter) return meterOn(t) ? "pay" : "free";
    const z = zoneHit(sd.zone, t);
    if (z) return z;
    if (v && v.status === "legal") return "free";
    return "unk";
  }
  function ruleText(sd) {
    const out = [], v = sd.verified || sd.fix;
    if (v && v.status === "nopark") out.push(`<b>No parking on this curb.</b>${v.note ? " " + esc(v.note) : ""}`);
    if (v && v.status === "legal") out.push(`Verified legal parking.${v.note ? " " + esc(v.note) : ""}`);
    if (sd.meter || (v && v.status === "meter")) out.push(`Metered${sd.meter ? ` (ParkMobile zone <b>${esc(sd.meter)}</b>)` : ""}. Typically Mon to Sat 9am to 6pm, 2 hours max; free outside those hours. Check the meter.`);
    if (sd.zone && sd.zone.t === "z2") out.push("Permit Zone 2: visitors limited to 2 hours, 8am to 5pm Mon to Fri.");
    if (sd.zone && sd.zone.t === "z11") out.push(`Permit Zone 11: residents only 3pm to 9pm Mon to Fri.${sd.zone.boot ? " <b>Ticket and boot on first offense.</b>" : ""}`);
    if (!v && !sd.meter) out.push("This curb hasn't been checked yet. The city's records don't list no-parking signs, hydrants or bus stops, so read the posted signs.");
    return out.map(x => `<p>${x}</p>`).join("");
  }

  // ---- geometry (meters on a local plane)
  const K = Math.cos(40.726 * Math.PI / 180) * 111320, KY = 110540;
  const xy = ([lng, lat]) => [lng * K, lat * KY];
  const ll = ([x, y]) => [y / KY, x / K];
  function distSeg(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
    let u = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2; u = Math.max(0, Math.min(1, u));
    return { d: Math.hypot(p[0] - (a[0] + u * dx), p[1] - (a[1] + u * dy)), side: Math.sign(dx * (p[1] - a[1]) - dy * (p[0] - a[0])) };
  }
  function near(p, line) { let best = { d: 1e9, side: 0 }; for (let i = 1; i < line.length; i++) { const r = distSeg(p, line[i - 1], line[i]); if (r.d < best.d) best = r; } return best; }
  function offset(line, m) {
    return line.map((p, i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      return [p[0] - dy / L * m, p[1] + dx / L * m];
    });
  }
  const len = l => l.reduce((s, p, i) => i ? s + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0, 0);
  function trim(line, a, b) { // cut a meters off the start and b off the end
    const total = len(line); if (total - a - b < 6) return null;
    const cut = (l, m) => { const out = []; let acc = 0;
      for (let i = 1; i < l.length; i++) { const s = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
        if (!out.length && acc + s >= m) { const u = (m - acc) / (s || 1); out.push([l[i - 1][0] + u * (l[i][0] - l[i - 1][0]), l[i - 1][1] + u * (l[i][1] - l[i - 1][1])]); }
        if (out.length) out.push(l[i]); acc += s; }
      return out; };
    let r = cut(line, a); r = cut(r.slice().reverse(), b).reverse(); return r;
  }
  function midOf(l) { const total = len(l); let acc = 0;
    for (let i = 1; i < l.length; i++) { const s = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
      if (acc + s >= total / 2) { const u = (total / 2 - acc) / (s || 1); return [l[i - 1][0] + u * (l[i][0] - l[i - 1][0]), l[i - 1][1] + u * (l[i][1] - l[i - 1][1])]; } acc += s; }
    return l[0]; }
  const norm = s => String(s || "").toLowerCase().replace(/john f\.? kennedy|kennedy|jfk/g, "jfk").replace(/west ?side/g, "westside")
    .replace(/^(n|s|e|w) side\s+/, "").replace(/[^a-z ]/g, " ").trim().split(/\s+/)[0];
  function halfWidth(name, cls, width) {
    const w = parseFloat(width); if (w > 4) return Math.max(2.5, w / 2 - 1.2);
    if (/\b(lane|place|pl|court|ct|terrace|terr|alley|way)\b/i.test(name)) return 3;
    return { living_street: 2.8, residential: 4.2, unclassified: 4.2, tertiary: 5, secondary: 5.6, primary: 6.5 }[cls] || 4.2;
  }

  // ---- data
  async function streets() {
    try { const c = JSON.parse(localStorage.getItem("osmStreets2") || "null"); if (c && Date.now() - c.t < 7 * 864e5) return c.w; } catch {}
    try { const r = await fetch("/api/streets"); if (r.ok) { const w = await r.json(); if (w.length) { try { localStorage.setItem("osmStreets2", JSON.stringify({ t: Date.now(), w })); } catch {} return w; } } } catch {}
    return [];
  }
  const getJSON = (u, d) => fetch(u, { cache: "no-store" }).then(r => r.ok ? r.json() : d).catch(() => d);
  const sides = [];
  let verifications = [];
  Promise.all([streets(), getJSON("data/parking-zones.geojson", { features: [] }), getJSON("data/parking-meters.geojson", { features: [] }),
    getJSON("data/parking-overrides.json", []), getJSON("/api/curbs", [])])
    .then(([ways, zones, meters, fixes, curbs]) => { verifications = curbs; build(ways, zones, meters, fixes); assignMeters(meters); lots(meters); applyVerified(); restyle(); })
    .catch(e => console.warn("parking", e));

  function build(ways, zones, meters, fixes) {
    // a node is an intersection when streets with different names meet there
    const keyOf = p => p[0].toFixed(5) + "," + p[1].toFixed(5), names = {};
    ways.forEach(w => w[1].forEach(p => { const k = keyOf(p); (names[k] = names[k] || new Set()).add(norm(w[0])); }));
    const isX = p => (names[keyOf(p)] || { size: 0 }).size > 1;
    const blocks = [], seen = new Set();
    ways.forEach(([name, g, cls, width, oneway, id]) => {
      let cur = [g[0]];
      for (let i = 1; i < g.length; i++) {
        cur.push(g[i]);
        if (isX(g[i]) || i === g.length - 1) {
          const sig = [keyOf(cur[0]), keyOf(cur[cur.length - 1])].sort().join("|");
          if (!seen.has(sig)) { seen.add(sig); blocks.push({ name, g: cur, cls, width, oneway, id, startX: isX(cur[0]), endX: isX(cur[cur.length - 1]) }); }
          cur = [g[i]];
        }
      }
    });
    blocks.forEach(b => { b.line = b.g.map(xy); b.mid = midOf(b.line); b.n = norm(b.name); });
    const zl = zones.features.map(f => {
      const p = f.properties, s = p.street, sm = /\b(north|south|east|west) side\b(?!\s*av)/i.exec(s);
      return { n: norm(s.replace(/^Montgomery South side/i, "Montgomery")), lines: f.geometry.coordinates.map(l => l.map(xy)),
        rule: { t: p.zone === "Zone 2" ? "z2" : "z11", boot: /boot/i.test(p.visitor_rule) }, side: sm ? sm[1].toLowerCase() : null };
    });
    const mp = meters.features.filter(f => f.properties.kind === "meter").map(f => ({ p: xy(f.geometry.coordinates), n: norm(f.properties.where), zone: f.properties.zone }));
    const fx = fixes.map(f => ({ ...f, n: norm(f.street), line: f.line.map(xy) }));
    const dirOk = (dir, sideMid, centerMid) => ({ east: sideMid[0] > centerMid[0], west: sideMid[0] < centerMid[0], north: sideMid[1] > centerMid[1], south: sideMid[1] < centerMid[1] })[dir];

    blocks.forEach(b => {
      const [mlat, mlng] = ll(b.mid);
      if (mlat < AREA.s || mlat > AREA.n || mlng < AREA.w || mlng > AREA.e || len(b.line) < 15) return;
      // divided road: a same-name carriageway runs parallel within 25 m → only draw the outer curb
      const partner = blocks.find(o => o !== b && o.n === b.n && o.id !== b.id && near(b.mid, o.line).d < 25 && near(b.mid, o.line).d > 3);
      const hw = partner ? 3.2 : halfWidth(b.name, b.cls, b.width);
      const T = 7.6; // 25 ft: NJ no-parking distance from a crosswalk at an intersection
      [1, -1].forEach(s => {
        const off = offset(b.line, s * hw);
        if (partner && near(midOf(off), partner.line).d < near(b.mid, partner.line).d) return; // median side
        const cut = trim(off, b.startX ? T : 0, b.endX ? T : 0); if (!cut) return;
        const sm = midOf(cut);
        const sd = { name: b.name, latlngs: cut.map(ll), mid: ll(sm), zone: null, meter: null, fix: null, verified: null };
        zl.forEach(z => {
          if (z.n !== b.n || !z.lines.some(zz => near(b.mid, zz).d < 18)) return;
          if (!z.side || dirOk(z.side, sm, b.mid)) sd.zone = sd.zone || z.rule;
        });
        sd.n = b.n; sd.line = cut;
        fx.forEach(f => { if (f.n === b.n && near(b.mid, f.line).d < 14 && dirOk(f.side, sm, b.mid)) sd.fix = { status: f.rule, note: f.note }; });
        sd.layer = L.polyline(sd.latlngs, { weight: 6, opacity: .95, lineCap: "butt", interactive: false }).addTo(group);
        // wide invisible tap target so thin and dashed curbs are easy to tap on a phone
        sd.hit = L.polyline(sd.latlngs, { weight: 22, opacity: 0, lineCap: "butt" }).addTo(group);
        sd.hit.bindPopup(() => popup(sd), { minWidth: 230 });
        sides.push(sd);
      });
    });
  }
  function assignMeters(meters) {
    meters.features.filter(f => f.properties.kind === "meter").forEach(f => {
      const p = xy(f.geometry.coordinates), n = norm(f.properties.where);
      let best = null, bd = 22;
      sides.forEach(sd => { if (sd.n !== n) return; const d = near(p, sd.line).d; if (d < bd) { bd = d; best = sd; } });
      if (best) best.meter = f.properties.zone;
    });
  }
  function applyVerified() {
    sides.forEach(sd => { sd.verified = null; });
    verifications.forEach(v => {
      let best = null, bd = 9;
      const p = xy([v.mid[1], v.mid[0]]);
      sides.forEach(sd => { const d = Math.hypot(...xy([sd.mid[1], sd.mid[0]]).map((c, i) => c - p[i])); if (d < bd) { bd = d; best = sd; } });
      if (best) best.verified = v;
    });
  }

  function popup(sd) {
    const st = status(sd, at());
    const d = document.createElement("div"); d.className = "pop";
    const pay = sd.meter ? `<p><a class="btn" style="display:block;text-align:center" href="https://app.parkmobile.io/zone/304${encodeURIComponent(sd.meter)}" target="_blank" rel="noopener">Pay in ParkMobile (zone ${esc(sd.meter)})</a></p>` : "";
    d.innerHTML = `<h3>${esc(sd.name)}</h3><p style="font-weight:700;color:${C[st]}">${TIMES.find(x => x[0] === when)[1]}: ${WORD[st]}</p>${ruleText(sd)}${pay}<p class="muted" style="font-size:12px">Always check posted signs.</p>`;
    if (staff) {
      const v = sd.verified;
      const box = document.createElement("div");
      box.style.cssText = "border-top:1px solid #e5e7eb;margin-top:8px;padding-top:8px";
      box.innerHTML = `<b style="font-size:13px">Staff: what is this curb?</b>${v ? `<div class="muted" style="font-size:12px">Marked ${esc(v.status)} ${v.at ? "on " + esc(v.at.slice(0, 10)) : ""}</div>` : ""}
        <input placeholder="Note (sign text, hours, hydrant...)" maxlength="300" style="width:100%;margin:6px 0;padding:6px;border:1px solid #ccc;border-radius:6px" value="${v ? esc(v.note || "") : ""}">
        <div style="display:flex;gap:4px;flex-wrap:wrap">
          <button data-s="legal" class="chip" style="min-height:30px;border-color:${C.free}">Legal</button>
          <button data-s="nopark" class="chip" style="min-height:30px;border-color:${C.no}">No parking</button>
          <button data-s="meter" class="chip" style="min-height:30px;border-color:${C.pay}">Metered</button>
          ${v ? `<button data-s="clear" class="chip" style="min-height:30px">Clear</button>` : ""}
        </div><div class="muted" data-msg style="font-size:12px"></div>`;
      const getKey = () => { try { return sessionStorage.getItem("sidKey") || ""; } catch { return ""; } };
      if (!getKey()) {
        const kr = document.createElement("div");
        kr.innerHTML = `<input type="password" data-key placeholder="Staff key (same as the Report Desk)" style="width:100%;margin:6px 0 0;padding:6px;border:1px solid #ccc;border-radius:6px">`;
        box.insertBefore(kr, box.querySelector("button[data-s]").parentNode);
      }
      box.querySelectorAll("button[data-s]").forEach(btn => btn.onclick = async () => {
        const msg = box.querySelector("[data-msg]");
        const kf = box.querySelector("[data-key]");
        const k = (kf ? kf.value : getKey()).trim();
        if (!k) { msg.style.color = C.no; msg.textContent = "Type the staff key first."; return; }
        msg.style.color = ""; msg.textContent = "Saving...";
        const h = { "content-type": "application/json", "x-admin-key": k };
        let r;
        try {
          r = btn.dataset.s === "clear"
            ? await fetch(`/api/curbs/${encodeURIComponent(v.id)}`, { method: "DELETE", headers: h })
            : await fetch("/api/curbs", { method: "POST", headers: h, body: JSON.stringify({ id: v && v.id, street: sd.name, status: btn.dataset.s, note: box.querySelector("input:not([data-key])").value, mid: sd.mid }) });
        } catch { msg.style.color = C.no; msg.textContent = "No connection. Try again."; return; }
        if (r.status === 401) { try { sessionStorage.removeItem("sidKey"); } catch {} msg.style.color = C.no; msg.textContent = "That staff key didn't work. Use the key from the Report Desk (/admin.html)."; if (!kf) map.closePopup(); return; }
        if (!r.ok) { msg.style.color = C.no; msg.textContent = "Didn't save. Try again."; return; }
        try { sessionStorage.setItem("sidKey", k); } catch {}
        msg.style.color = C.free; msg.textContent = "Saved ✓";
        // update locally right away (the stored list can lag a few seconds behind a save)
        if (btn.dataset.s === "clear") verifications = verifications.filter(x => x.id !== v.id);
        else { const rec = await r.json().catch(() => null); if (rec) verifications = verifications.filter(x => x.id !== rec.id).concat(rec); }
        applyVerified(); restyle();
        setTimeout(() => map.closePopup(), 700);
      });
      d.appendChild(box);
    }
    return d;
  }

  function lots(meters) {
    meters.features.filter(f => f.properties.kind !== "meter").forEach(f => {
      const p = f.properties, [lng, lat] = f.geometry.coordinates, priv = p.kind === "private-lot";
      const name = priv ? "Private lot" : p.where.replace(/\s*\(.*$/, "").replace(/;.*$/, "");
      const icon = L.divIcon({ className: "", iconSize: null, iconAnchor: [14, 14], html: `<div style="display:flex;align-items:center;gap:5px;white-space:nowrap;font:700 12px Inter,sans-serif"><span style="background:${priv ? C.no : "#1d4ed8"};color:#fff;width:26px;height:26px;border-radius:7px;display:grid;place-items:center;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4)">${priv ? "✕" : "P"}</span><span style="background:#fff;padding:2px 6px;border-radius:6px;box-shadow:0 1px 3px rgba(0,0,0,.25)">${esc(priv ? "Private, don't park" : name)}</span></div>` });
      L.marker([lat, lng], { icon, title: name, zIndexOffset: 500 }).bindPopup(`<div class="pop"><h3>${esc(name)}</h3>` + (priv ? `<p><b>Private lot. Don't park here.</b></p>` : `<p class="muted">${esc(p.where)}</p><p><a class="btn" style="display:block;text-align:center" href="https://app.parkmobile.io/zone/304${encodeURIComponent(p.zone)}" target="_blank" rel="noopener">Pay in ParkMobile (zone ${esc(p.zone)})</a></p>`) + `</div>`).addTo(group);
    });
  }

  function restyle() {
    const t = at();
    // Where you CAN park gets the bold line. No-parking is thinner; unverified is a faint dash.
    sides.forEach(sd => { const st = status(sd, t); sd.layer.setStyle({ color: C[st], dashArray: st === "unk" ? "3 7" : null, weight: st === "unk" ? 2.5 : st === "no" ? 3 : 5, opacity: st === "unk" ? .55 : st === "no" ? .75 : .95 }); });
    if (panelEl) panelEl.querySelectorAll("button[data-w]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.w === when)));
  }

  let panelEl = null;
  const panel = L.control({ position: "bottomleft" });
  panel.onAdd = () => {
    const d = panelEl = L.DomUtil.create("div");
    L.DomEvent.disableClickPropagation(d);
    d.style.cssText = "background:#fff;border-radius:12px;padding:10px 12px;font:500 13px/1.45 Inter,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.25);max-width:270px";
    const row = (c, w, dash) => `<div style="display:flex;align-items:center;gap:8px"><span style="width:26px;height:0;border-top:${dash ? 4 : 6}px ${dash ? "dashed" : "solid"} ${c}"></span>${w}</div>`;
    d.innerHTML = `<div style="font-weight:700;font-size:15px;margin-bottom:6px">Where can I park?</div>` +
      `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px">${TIMES.map(([k, l]) => `<button data-w="${k}" class="chip" style="min-height:28px;padding:0 9px;font-size:12px">${l}</button>`).join("")}</div>` +
      row(C.free, "Park free") + row(C.pay, "Pay the meter") + row(C.limit, "2-hour limit") + row(C.no, "No parking for visitors") + row(C.unk, "Not verified yet, check signs", true) +
      `<div class="muted" style="font-size:11px;margin-top:6px">Tap any curb for the rules. Always check posted signs.${staff ? "<br><b>Staff:</b> tap a curb to mark it." : ""}</div>`;
    d.querySelectorAll("button[data-w]").forEach(b => b.onclick = () => { when = b.dataset.w; restyle(); });
    setTimeout(restyle, 0);
    return d;
  };
  const sync = () => map.hasLayer(group) ? panel.addTo(map) : panel.remove();
  map.on("layeradd layerremove", sync);
  const chip = addChip("Parking", C.free, group);
  if (chip.getAttribute("aria-pressed") === "true") { group.addTo(map); sync(); } // staff mode starts layers on
  if (location.hash === "#parking") {
    setTimeout(() => { if (window.SID.setMode) window.SID.setMode("park"); else { group.addTo(map); chip.setAttribute("aria-pressed", "true"); } map.setView([40.7253, -74.0680], 17); sync(); }, 60);
    let tries = 0; const t = setInterval(() => { if (window.SID.setMode) window.SID.setMode("park"); if (++tries > 8) clearInterval(t); }, 700);
  }
  setInterval(() => { if (when === "now" && map.hasLayer(group)) restyle(); }, 5 * 60e3);
}
}
