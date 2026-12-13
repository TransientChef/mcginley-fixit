// "Photo spots" layer: places in McGinley Square that look great on Instagram and TikTok.
// Data: data/photo-spots.json. A spot with "at" snaps to that business's pin if it's on the map; "until" hides seasonal spots after that date.
// Direct link: /map#photos   Public page: /photo-spots
{
const wait = setInterval(() => { if (window.SID) { clearInterval(wait); init(window.SID); } }, 50);

async function init({ map, addChip, esc }) {
  let spots = [];
  try { const r = await fetch("data/photo-spots.json?v=20261212"); spots = await r.json(); } catch { return; }
  const today = new Date().toISOString().slice(0, 10);
  spots = spots.filter((s) => !s.until || s.until >= today);
  let places = [];
  try { const r = await fetch("/api/places"); if (r.ok) places = await r.json(); } catch {}
  const fold = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const s of spots) {
    if (!s.at) continue;
    const hit = places.find((p) => p.lat && fold(p.name).startsWith(fold(s.at)));
    if (hit) { s.lat = hit.lat; s.lng = hit.lng; }
  }
  const COLOR = "#e1306c";
  const icon = L.divIcon({ className: "", iconSize: [32, 32], iconAnchor: [16, 16], popupAnchor: [0, -14],
    html: `<div style="width:32px;height:32px;border-radius:50%;background:${COLOR};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);display:grid;place-items:center"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="#fff"/></svg></div>` });
  const group = L.layerGroup();
  const bounds = [];
  for (const s of spots) {
    const dir = `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}&travelmode=walking`;
    L.marker([s.lat, s.lng], { icon, title: s.name }).bindPopup(
      `<b>${esc(s.name)}</b>${s.season ? ` <span style="background:${COLOR};color:#fff;border-radius:4px;padding:1px 6px;font-size:12px">${esc(s.season)}</span>` : ""}` +
      `<div style="color:#555;font-size:13px;margin:2px 0 6px">${esc(s.where || "")}</div>` +
      `<div><b>Best:</b> ${esc(s.best || "")}</div><p style="margin:6px 0">${esc(s.tip || "")}</p>` +
      `<div style="font-size:13px">Post it with <b>#McGinleySquare</b> · <a href="${dir}" target="_blank" rel="noopener">Walk here</a> · <a href="/photo-spots#${esc(s.id)}">All photo spots</a></div>`,
      { maxWidth: 280 }).addTo(group);
    bounds.push([s.lat, s.lng]);
  }
  if (!spots.length) return;
  addChip(`Photo spots (${spots.length})`, COLOR, group);
  if (location.hash === "#photos") {
    document.querySelectorAll("#bar .chip").forEach((c) => { if (c.textContent.trim().startsWith("Photo spots") && c.getAttribute("aria-pressed") !== "true") c.click(); });
    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 18 });
  }
}
}
