// Parking: metered blocks and lots (ParkMobile public zone map) + permit-zone streets (Jersey City Open Data, rules as of 2020).
// Direct link: /map#parking
{
const wait = setInterval(() => { if (window.SID) { clearInterval(wait); init(window.SID); } }, 50);

function init({ map, addChip, esc }) {
  const group = L.layerGroup();
  const NOTE = `<p class="muted" style="font-size:12px">Always check the posted signs. Rules come from the city (2020) and ParkMobile; street cleaning is not shown yet.</p>`;
  const pm = (z) => `https://app.parkmobile.io/zone/304${encodeURIComponent(z)}`;
  const badge = (bg, txt, w = 22) => L.divIcon({ className: "", html: `<div style="background:${bg};color:#fff;font:700 11px/22px Inter,sans-serif;min-width:${w}px;height:22px;padding:0 4px;border-radius:6px;text-align:center;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.35)">${txt}</div>`, iconSize: [w, 22], iconAnchor: [w / 2, 11] });
  const COLORS = { amber: "#d97706", red: "#c81e1e" };

  // Permit-zone streets (drawn first so pins sit on top)
  const zones = fetch("data/parking-zones.geojson").then(r => r.json()).then(g => {
    L.geoJSON(g, {
      style: f => ({ color: COLORS[f.properties.color] || "#64748b", weight: 5, opacity: .75, lineCap: "round", dashArray: f.properties.color === "red" ? "10 7" : null }),
      onEachFeature: (f, l) => {
        const p = f.properties;
        l.bindPopup(`<div class="pop"><h3>${esc(p.street)}</h3><p class="muted">${esc(p.zone)} · ${esc(p.category)}</p><p><b>${esc(p.visitor_rule)}</b></p>${NOTE}</div>`);
        l.bindTooltip(esc(p.street), { sticky: true });
      }
    }).addTo(group);
  });

  // Meters and lots
  const meters = fetch("data/parking-meters.geojson").then(r => r.json()).then(g => {
    g.features.forEach(f => {
      const p = f.properties, [lng, lat] = f.geometry.coordinates;
      let icon, body;
      if (p.kind === "private-lot") {
        icon = badge(COLORS.red, "P✕", 30);
        body = `<h3>Private lot</h3><p><b>Private. Don't park here.</b></p><p class="muted">${esc(p.where)}</p>`;
      } else if (p.kind === "lot") {
        icon = badge("#1d4ed8", "P", 22);
        body = `<h3>${esc(p.where)}</h3><p class="muted">Parking lot · ParkMobile zone ${esc(p.zone)}</p><p><a class="btn" style="display:block;text-align:center" href="${pm(p.zone)}" target="_blank" rel="noopener">Pay in ParkMobile</a></p>`;
      } else {
        icon = badge("#15803d", "$", 22);
        body = `<h3>Metered parking</h3><p class="muted">${esc(p.where)}</p><p>ParkMobile zone <b>${esc(p.zone)}</b>. Pay at the meter or in the app. Time limit and hours are on the meter.</p><p><a class="btn" style="display:block;text-align:center" href="${pm(p.zone)}" target="_blank" rel="noopener">Pay in ParkMobile</a></p>`;
      }
      L.marker([lat, lng], { icon, title: p.where }).bindPopup(`<div class="pop">${body}${NOTE}</div>`).addTo(group);
    });
  });

  Promise.allSettled([zones, meters]).then(() => {
    const chip = addChip("Parking", "#15803d", group);
    // Small legend shown while the layer is on
    const legend = L.control({ position: "bottomleft" });
    legend.onAdd = () => {
      const d = L.DomUtil.create("div");
      d.style.cssText = "background:#fff;border-radius:10px;padding:8px 10px;font:500 12px/1.5 Inter,sans-serif;box-shadow:0 1px 4px rgba(0,0,0,.25);max-width:230px";
      d.innerHTML = `<b>Parking</b><br>` +
        `<span style="color:#15803d">■</span> $ Metered (pay with ParkMobile)<br>` +
        `<span style="color:#1d4ed8">■</span> P Public lot<br>` +
        `<span style="color:${COLORS.amber}">━</span> 2 hrs, 8am to 5pm weekdays. Free nights &amp; weekends<br>` +
        `<span style="color:${COLORS.red}">╍</span> Residents only 3pm to 9pm weekdays<br>` +
        `<span style="color:${COLORS.red}">■</span> Private lot, don't park<br>` +
        `<span class="muted">Always check posted signs.</span>`;
      return d;
    };
    const sync = () => map.hasLayer(group) ? legend.addTo(map) : legend.remove();
    map.on("layeradd layerremove", sync);
    if (location.hash === "#parking") {
      setTimeout(() => { group.addTo(map); chip.setAttribute("aria-pressed", "true"); map.setView([40.7256, -74.0685], 17); sync(); }, 50);
    }
  });
}
}
