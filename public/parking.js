// "Where can I park?" layer. Colors every curb in the neighborhood by what a visitor can do there at a chosen time.
// Sources: ParkMobile public zone map (metered block faces + lots), Jersey City Open Data parking-zones0 (permit rules, 2020),
// OpenStreetMap streets (geometry, fetched live like the bus stops). Direct link: /map#parking
{
const wait = setInterval(() => { if (window.SID) { clearInterval(wait); init(window.SID); } }, 50);

function init({ map, addChip, esc }) {
  // Hidden from the public until curbs are verified; staff only.
  let staffKey = ""; try { staffKey = sessionStorage.getItem("sidKey") || ""; } catch {}
  if (!/#staff/.test(location.hash) && !staffKey) return;
  const group = L.layerGroup();
  const AREA = { s: 40.7203, n: 40.7322, w: -74.0768, e: -74.0598 };
  const C = { free: "#16a34a", open: "#64748b", pay: "#2563eb", limit: "#d97706", no: "#dc2626" };
  const WORD = { free: "Park free", open: "Unverified: no rule on record, check signs", pay: "Pay the meter (2 hr max)", limit: "2-hour limit", no: "No visitor parking" };
  const TIMES = [
    ["now", "Right now"], ["wkn", "Weeknight 7pm"], ["wkd", "Weekday noon"], ["sat", "Saturday"], ["sun", "Sunday"],
  ];
  let when = "now";
  const at = () => {
    if (when === "now") { const d = new Date(); return { dow: d.getDay(), h: d.getHours() + d.getMinutes() / 60 }; }
    return { wkn: { dow: 3, h: 19 }, wkd: { dow: 3, h: 12 }, sat: { dow: 6, h: 19 }, sun: { dow: 0, h: 13 } }[when];
  };
  const weekday = t => t.dow >= 1 && t.dow <= 5;

  // ---- rules → status for the chosen time
  function status(rule, t) {
    if (!rule) return "open";
    if (rule.t === "nopark") return "no";
    if (rule.t === "meter") return (t.dow >= 1 && t.dow <= 6 && t.h >= 9 && t.h < 18) ? "pay" : "free";
    if (rule.t === "z2") return (weekday(t) && t.h >= 8 && t.h < 17) ? "limit" : "free";
    if (rule.t === "z11") return (weekday(t) && t.h >= 15 && t.h < 21) ? "no" : "free";
    return "open";
  }
  function ruleText(rule) {
    if (!rule) return "No permit zone or meter on the city's record for this curb. Usually open parking; watch for street cleaning, hydrants and posted signs.";
    if (rule.t === "meter") return `Metered (ParkMobile zone <b>${esc(rule.zone)}</b>). Typically Mon to Sat 9am to 6pm, 2 hours max; free outside those hours. Check the meter.`;
    if (rule.t === "z2") return `Permit Zone 2: visitors limited to 2 hours, 8am to 5pm Mon to Fri (except holidays). No limit nights and weekends.`;
    if (rule.t === "z11") return `Permit Zone 11: residents only 3pm to 9pm Mon to Fri.${rule.boot ? " <b>Ticket and boot on first offense.</b>" : ""} Open to visitors other times.`;
    return "";
  }

  // ---- geometry helpers (meters on a local plane)
  const K = Math.cos(40.726 * Math.PI / 180) * 111320, KY = 110540;
  const xy = ([lng, lat]) => [lng * K, lat * KY];
  const ll = ([x, y]) => [y / KY, x / K]; // → [lat,lng]
  function distSeg(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
    let u = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2; u = Math.max(0, Math.min(1, u));
    const qx = a[0] + u * dx, qy = a[1] + u * dy;
    return { d: Math.hypot(p[0] - qx, p[1] - qy), side: Math.sign(dx * (p[1] - a[1]) - dy * (p[0] - a[0])) };
  }
  function near(p, line) { let best = { d: 1e9, side: 0 }; for (let i = 1; i < line.length; i++) { const r = distSeg(p, line[i - 1], line[i]); if (r.d < best.d) best = r; } return best; }
  function offset(line, m) { // m>0 = left of travel direction
    return line.map((p, i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      return [p[0] - dy / L * m, p[1] + dx / L * m];
    });
  }
  const len = l => l.reduce((s, p, i) => i ? s + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0, 0);
  const mid = l => l[Math.floor(l.length / 2)];
  const norm = s => String(s || "").toLowerCase().replace(/john f\.? kennedy|kennedy|jfk/g, "jfk").replace(/west ?side/g, "westside")
    .replace(/^(n|s|e|w) side\s+/, "").replace(/[^a-z ]/g, " ").trim().split(/\s+/)[0];

  // ---- data
  const OVQ = `[out:json][timeout:40];way["highway"~"^(primary|secondary|tertiary|residential|unclassified|living_street)$"]["name"](${AREA.s - .002},${AREA.w - .002},${AREA.n + .002},${AREA.e + .002});out geom;`;
  async function streets() {
    try { const c = JSON.parse(localStorage.getItem("osmStreets") || "null"); if (c && Date.now() - c.t < 7 * 864e5) return c.w; } catch {}
    try {
      const r = await fetch("/api/streets");
      if (r.ok) { const w = await r.json(); if (w.length) { try { localStorage.setItem("osmStreets", JSON.stringify({ t: Date.now(), w })); } catch {} return w; } }
    } catch {}
    for (const h of ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter"]) {
      try {
        const r = await fetch(h, { method: "POST", body: "data=" + encodeURIComponent(OVQ), headers: { "Content-Type": "application/x-www-form-urlencoded" } });
        const t = await r.text(); if (!t.trim().startsWith("{")) continue;
        const w = JSON.parse(t).elements.map(e => [e.tags.name, e.geometry.map(p => [p.lon, p.lat])]);
        try { localStorage.setItem("osmStreets", JSON.stringify({ t: Date.now(), w })); } catch {}
        return w;
      } catch {}
    }
    return [];
  }
  Promise.all([streets(), fetch("data/parking-zones.geojson").then(r => r.json()), fetch("data/parking-meters.geojson").then(r => r.json()),
    fetch("data/parking-overrides.json").then(r => r.json()).catch(() => [])])
    .then(([ways, zones, meters, fixes]) => { build(ways, zones, meters); corrections(fixes); }).catch(e => console.warn("parking", e));

  // Local corrections (field knowledge beats the city's 2020 data): drawn on top of the curb they fix.
  function corrections(fixes) {
    fixes.forEach(fx => {
      const line = fx.line.map(xy), A = offset(line, 4.5), B = offset(line, -4.5);
      const ma = mid(A), mb = mid(B);
      const useA = { east: ma[0] > mb[0], west: ma[0] < mb[0], north: ma[1] > mb[1], south: ma[1] < mb[1] }[fx.side];
      const curb = (useA ? A : B).map(ll);
      const sd = { name: fx.street, rule: { t: fx.rule, note: fx.note }, latlngs: curb, fix: true };
      sd.layer = L.polyline(curb, { weight: 7, opacity: 1, lineCap: "butt" }).addTo(group);
      sd.layer.bindPopup(() => `<div class="pop"><h3>${esc(fx.street)}</h3><p style="font-weight:700;color:${C.no}">No parking</p><p>${esc(fx.note)}</p><p class="muted" style="font-size:12px">Always check posted signs.</p></div>`);
      sides.push(sd);
    });
    restyle();
  }

  const sides = []; // {latlngs, rule, name, layer}
  function build(ways, zones, meters) {
    // split streets into blocks at shared nodes (intersections)
    const key = p => p[0].toFixed(5) + "," + p[1].toFixed(5), cnt = {};
    ways.forEach(([, g]) => g.forEach((p, i) => { const k = key(p); cnt[k] = (cnt[k] || 0) + (i === 0 || i === g.length - 1 ? 2 : 1); }));
    const blocks = [];
    ways.forEach(([name, g]) => {
      let cur = [g[0]];
      for (let i = 1; i < g.length; i++) { cur.push(g[i]); if (cnt[key(g[i])] > 1 || i === g.length - 1) { blocks.push({ name, g: cur }); cur = [g[i]]; } }
    });
    // city zone lines
    const zl = zones.features.map(f => {
      const p = f.properties, s = p.street, sm = /\b(north|south|east|west) side\b(?!\s*av)/i.exec(s);
      return { n: norm(s.replace(/^Montgomery South side/i, "Montgomery")), lines: f.geometry.coordinates.map(l => l.map(xy)),
        rule: { t: p.zone === "Zone 2" ? "z2" : "z11", boot: /boot/i.test(p.visitor_rule) }, side: sm ? sm[1].toLowerCase() : null };
    });
    const mp = meters.features.filter(f => f.properties.kind === "meter").map(f => ({ p: xy(f.geometry.coordinates), n: norm(f.properties.where), zone: f.properties.zone }));

    blocks.forEach(b => {
      const line = b.g.map(xy), m = xy(mid(b.g));
      const [mlat, mlng] = ll(m);
      if (mlat < AREA.s || mlat > AREA.n || mlng < AREA.w || mlng > AREA.e || len(line) < 18) return;
      const bn = norm(b.name);
      const Lft = offset(line, 4.5), Rgt = offset(line, -4.5);
      const rules = { 1: null, "-1": null };
      // permit zones (both sides unless the rule names a side)
      zl.forEach(z => {
        if (z.n !== bn) return;
        if (!z.lines.some(zz => near(m, zz).d < 18)) return;
        if (!z.side) { rules[1] = rules[1] || z.rule; rules[-1] = rules[-1] || z.rule; return; }
        const pa = mid(Lft), pc = mid(Rgt);
        const leftIs = { south: pa[1] < pc[1], north: pa[1] > pc[1], west: pa[0] < pc[0], east: pa[0] > pc[0] }[z.side];
        if (leftIs) rules[1] = z.rule; else rules[-1] = z.rule;
      });
      // meters override on their side
      mp.forEach(q => {
        const r = near(q.p, line); if (r.d > 30) return;
        if (q.n !== bn && r.d > 12) return;
        rules[r.side >= 0 ? 1 : -1] = { t: "meter", zone: q.zone };
      });
      [[1, Lft], [-1, Rgt]].forEach(([s, ln]) => sides.push({ name: b.name, rule: rules[s], latlngs: ln.map(ll) }));
    });
    sides.forEach(sd => {
      sd.layer = L.polyline(sd.latlngs, { weight: 5, opacity: .9, lineCap: "butt" }).addTo(group);
      sd.layer.bindPopup(() => {
        const st = status(sd.rule, at());
        const pay = sd.rule && sd.rule.t === "meter" ? `<p><a class="btn" style="display:block;text-align:center" href="https://app.parkmobile.io/zone/304${encodeURIComponent(sd.rule.zone)}" target="_blank" rel="noopener">Pay in ParkMobile (zone ${esc(sd.rule.zone)})</a></p>` : "";
        return `<div class="pop"><h3>${esc(sd.name)}</h3><p style="font-weight:700;color:${C[st]}">${TIMES.find(x => x[0] === when)[1]}: ${WORD[st]}</p><p>${ruleText(sd.rule)}</p>${pay}<p class="muted" style="font-size:12px">Always check posted signs. Rules from the city (2020) and ParkMobile.</p></div>`;
      });
    });
    restyle();
    // lots
    meters.features.filter(f => f.properties.kind !== "meter").forEach(f => {
      const p = f.properties, [lng, lat] = f.geometry.coordinates, priv = p.kind === "private-lot";
      const name = priv ? "Private lot" : p.where.replace(/\s*\(.*$/, "").replace(/;.*$/, "");
      const icon = L.divIcon({ className: "", iconSize: null, iconAnchor: [14, 14], html: `<div style="display:flex;align-items:center;gap:5px;white-space:nowrap;font:700 12px Inter,sans-serif"><span style="background:${priv ? C.no : "#1d4ed8"};color:#fff;width:26px;height:26px;border-radius:7px;display:grid;place-items:center;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4)">${priv ? "✕" : "P"}</span><span style="background:#fff;padding:2px 6px;border-radius:6px;box-shadow:0 1px 3px rgba(0,0,0,.25)">${esc(priv ? "Private, don't park" : name)}</span></div>` });
      L.marker([lat, lng], { icon, title: name, zIndexOffset: 500 }).bindPopup(`<div class="pop"><h3>${esc(name)}</h3>` + (priv ? `<p><b>Private lot. Don't park here.</b></p>` : `<p class="muted">${esc(p.where)}</p><p><a class="btn" style="display:block;text-align:center" href="https://app.parkmobile.io/zone/304${encodeURIComponent(p.zone)}" target="_blank" rel="noopener">Pay in ParkMobile (zone ${esc(p.zone)})</a></p>`) + `</div>`).addTo(group);
    });
  }
  function restyle() {
    const t = at();
    sides.forEach(sd => { const st = status(sd.rule, t); sd.layer && sd.layer.setStyle({ color: C[st], dashArray: st === "open" ? "6 5" : null }); });
    if (panelEl) panelEl.querySelectorAll("button[data-w]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.w === when)));
  }

  // ---- panel: time switch + legend
  let panelEl = null;
  const panel = L.control({ position: "bottomleft" });
  panel.onAdd = () => {
    const d = panelEl = L.DomUtil.create("div");
    L.DomEvent.disableClickPropagation(d);
    d.style.cssText = "background:#fff;border-radius:12px;padding:10px 12px;font:500 13px/1.45 Inter,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.25);max-width:270px";
    const row = (c, w, dash) => `<div style="display:flex;align-items:center;gap:8px"><span style="width:26px;height:0;border-top:5px ${dash ? "dashed" : "solid"} ${c}"></span>${w}</div>`;
    d.innerHTML = `<div style="font-weight:700;font-size:15px;margin-bottom:6px">Where can I park?</div>` +
      `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px">${TIMES.map(([k, l]) => `<button data-w="${k}" class="chip" style="min-height:28px;padding:0 9px;font-size:12px">${l}</button>`).join("")}</div>` +
      row(C.free, "Park free") + row(C.open, "Unverified, check signs", true) + row(C.pay, "Pay the meter") + row(C.limit, "2-hour limit") + row(C.no, "No visitor parking") +
      `<div class="muted" style="font-size:11px;margin-top:6px">Tap any curb for the rules. Always check posted signs.</div>`;
    d.querySelectorAll("button[data-w]").forEach(b => b.onclick = () => { when = b.dataset.w; restyle(); });
    setTimeout(restyle, 0);
    return d;
  };
  const sync = () => map.hasLayer(group) ? panel.addTo(map) : panel.remove();
  map.on("layeradd layerremove", sync);
  const chip = addChip("Parking", C.free, group);
  if (location.hash === "#parking") {
    setTimeout(() => { group.addTo(map); chip.setAttribute("aria-pressed", "true"); map.setView([40.7253, -74.0680], 17); sync(); }, 60);
    // Parking link opens clean: hide business pins (they load later, so check for a few seconds)
    let tries = 0; const t = setInterval(() => {
      document.querySelectorAll("#bar .chip").forEach(b => { if (/^Businesses/.test(b.textContent) && b.getAttribute("aria-pressed") === "true") b.click(); });
      if (++tries > 16) clearInterval(t);
    }, 500);
  }
  setInterval(() => { if (when === "now" && map.hasLayer(group)) restyle(); }, 5 * 60e3);
}
}
