// Restaurant Overlay Zone layer. Boundary is the City's own zoning map polygon (data/restaurant-overlay.geojson).
// Direct link: /map#restaurant-zone
{
const wait = setInterval(() => { if (window.SID) { clearInterval(wait); init(window.SID); } }, 50);
function init({ map, addChip }) {
  const group = L.layerGroup();
  const chip = addChip("Restaurant zone", "#e8590c", group);
  const POP = `<div style="max-width:270px"><b>Restaurant Overlay Zone</b>
    <p style="margin:8px 0">Restaurants, bars and sidewalk caf\u00e9s are already allowed on the commercial blocks here. Inside this line there's one more thing: counter-service places can also get a city entertainment license for live music, which is normally limited to sit-down restaurants.</p>
    <p style="margin:8px 0">With that license a restaurant can stay open until 1 AM Sunday through Thursday and 2 AM on Friday and Saturday.</p>
    <p style="margin:8px 0">The Planning Board voted on Dec 8, 2026 to recommend making this zone bigger. The City Council hasn't voted yet, so this is the zone as it stands today.</p>
    <p style="margin:8px 0;font-size:12px;color:#555">Boundary from the City of Jersey City zoning map. Confirm any address with the City before you sign a lease.</p>
    <a href="/open-a-business/money#zoning">What this means for opening here</a></div>`;
  let shape = null;
  fetch("data/restaurant-overlay.geojson").then(r => r.json()).then(gj => {
    shape = L.geoJSON(gj, { style: { color: "#e8590c", weight: 3, dashArray: "8 6", fillColor: "#e8590c", fillOpacity: 0.14 } }).bindPopup(POP);
    shape.addTo(group);
    if (location.hash === "#restaurant-zone") show();
  }).catch(() => {});
  function show() {
    group.addTo(map); chip.setAttribute("aria-pressed", "true");
    if (shape) { map.fitBounds(shape.getBounds(), { padding: [30, 30] }); shape.openPopup(); }
  }
}
}
