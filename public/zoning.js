// Zoning districts and the historic district, read live from the City of Jersey City's own zoning map service.
// Loaded only when someone turns the layer on. Direct links: /map#zoning and /map#historic
{
const SVC = "https://services2.arcgis.com/UXbywc7dSkfgdPp4/arcgis/rest/services/";
const ZURL = SVC + "Zoning_Districts/FeatureServer/0/query?where=1%3D1&geometry=-74.0775,40.7195,-74.0615,40.7305&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=ZONE,NAME,REPLAN,LINK&outSR=4326&geometryPrecision=6&f=geojson";
const HURL = SVC + "Historic_Districts/FeatureServer/1/query?where=OBJECTID%3D5&outFields=Name&outSR=4326&geometryPrecision=6&f=geojson";
const CODE = "https://library.municode.com/nj/jersey_city/codes/code_of_ordinances?nodeId=CH345ZO";
const FOOT = `<p style="margin:8px 0;font-size:12px;color:#555">Lines come from the City's zoning map. The use lists are a plain-English summary of the zoning code and the code changes, so confirm your address with the Division of Zoning before you sign a lease.</p>`;

// What each zone means for someone opening a storefront. [color, short label, plain-English summary]
const Z = {
  "NC-1": ["#e03131", "Neighborhood Commercial 1", "The main storefront zone. Shops, salons and other services, offices, banks, sit-down and counter-service restaurants, caf\u00e9s, bars, gyms, daycares, medical offices, theaters. Apartments go upstairs."],
  "NC-3": ["#c2255c", "Neighborhood Commercial 3", "Shops and services, offices, hotels, restaurants, banks, theaters, medical offices, daycares and colleges. Bars are not on this zone's list."],
  "R-3": ["#f08c00", "Multi-Unit Mid-Rise", "Apartments, with storefronts allowed on the ground floor: shops and services, offices, medical offices, caf\u00e9s and restaurants. Bars are not on the list."],
  "R-4": ["#e8b800", "Multi-Unit High-Rise", "Apartment buildings. Retail and offices are allowed. Restaurants and bars are not on the list."],
  "R-1": ["#74b816", "Neighborhood Housing", "Houses. A storefront is allowed only where one already stood in the City's 1930s tax photo, or on a corner where another corner already has a business (caf\u00e9, laundromat, shop, office or medical office, with conditions)."],
  "RH-1": ["#2f9e44", "Residential Housing 1", "Houses. No new storefronts."],
  "RH-2": ["#37b24d", "Residential Housing 2", "Houses. No new storefronts."],
  "U": ["#7048e8", "University", "Saint Peter's University. College buildings, dorms and meeting halls."],
  "C": ["#868e96", "Cemetery", "Cemetery."],
  "P/O": ["#0ca678", "Parks / Open Space", "Park land."],
  "I": ["#495057", "Industrial", "Industrial uses."],
  "C/A": ["#adb5bd", "Commercial / Automotive", "Shops, offices, banks, all kinds of restaurants including drive-throughs, car sales and repair."]
};
const RDP = {
  "McGinley Square": "The McGinley Square East Redevelopment Plan replaces the regular zoning here. It allows shops and services, offices and medical offices, banks, sit-down and counter-service restaurants, bars and night clubs, theaters, galleries, hotels, schools and daycares, with apartments. Sidewalk caf\u00e9s are allowed. No drive-throughs, gas stations or auto repair. It has its own sign and storefront rules."
};

const wait = setInterval(() => { if (window.SID) { clearInterval(wait); init(window.SID); } }, 50);
function init({ map, addChip, esc }) {
  layer({ label: "Zoning", color: "#e03131", hash: "#zoning", url: ZURL, build: gj => L.geoJSON(gj, {
    style: f => { const p = f.properties, z = String(p.ZONE || "").trim(), plan = p.REPLAN === "Yes";
      const c = plan ? "#1971c2" : (Z[z] ? Z[z][0] : "#868e96");
      return { color: c, weight: 1.5, fillColor: c, fillOpacity: 0.28, dashArray: plan ? "5 4" : null }; },
    onEachFeature: (f, l) => { const p = f.properties, z = String(p.ZONE || "").trim(), plan = p.REPLAN === "Yes";
      const link = /^https:\/\//.test(p.LINK || "") ? p.LINK : CODE;
      const body = plan
        ? `<b>${esc(p.NAME || z)} Redevelopment Plan</b><p style="margin:8px 0">${RDP[z] || "This area has its own redevelopment plan, which replaces the regular zoning. Read the plan or ask the Division of City Planning what it allows."}</p>`
        : `<b>${esc(z)}: ${esc(Z[z] ? Z[z][1] : (p.NAME || ""))}</b><p style="margin:8px 0">${Z[z] ? Z[z][2] : "See the zoning code for what this zone allows."}</p>`;
      l.bindPopup(`<div style="max-width:280px">${body}${FOOT}<a href="${esc(link)}" target="_blank" rel="noopener">${plan ? "City zoning record" : "This zone in the city code"}</a> &middot; <a href="/open-a-business/money#zoning">More on zoning here</a></div>`); }
  }) });

  layer({ label: "Historic district", color: "#6f2da8", hash: "#historic", url: HURL, build: gj => L.featureGroup([
    L.geoJSON(gj, { interactive: false, style: { color: "#ffffff", weight: 9, opacity: 0.9, fill: false } }),
    L.geoJSON(gj, { style: { color: "#6f2da8", weight: 4, opacity: 1, dashArray: "10 7", fillColor: "#6f2da8", fillOpacity: 0.16 } })
  ]).bindPopup(`<div style="max-width:280px"><b>West Bergen-East Lincoln Park Historic District</b>
    <p style="margin:8px 0">Inside this line, work on the outside of a building needs sign-off from the City's Historic Preservation Commission before it starts, even when no construction permit is needed. That includes signs, storefronts, windows, doors and awnings.</p>
    <p style="margin:8px 0">Small jobs get a Certificate of No Effect from staff. Bigger ones need a Certificate of Appropriateness. You apply through the city permit portal.</p>
    <p style="margin:8px 0;font-size:12px;color:#555">Boundary from the City of Jersey City. It is the only one of the city's five historic districts near McGinley Square.</p>
    <a href="https://www.jerseycitynj.gov/CityHall/HousingAndDevelopment/cityplanning/historicpreservation" target="_blank" rel="noopener">Historic Preservation at the City</a></div>`) });

  function layer({ label, color, hash, url, build }) {
    const group = L.layerGroup();
    const chip = addChip(label, color, group);
    let state = 0; // 0 not loaded, 1 loading, 2 loaded
    const load = fit => { if (state) return; state = 1;
      fetch(url).then(r => r.json()).then(gj => {
        if (!gj.features || !gj.features.length) throw new Error("empty");
        const shape = build(gj); shape.addTo(group); state = 2;
        if (fit) map.fitBounds(hash === "#zoning" ? [[40.7205, -74.0760], [40.7295, -74.0630]] : shape.getBounds(), { padding: [20, 20] });
      }).catch(() => { state = 0; chip.title = "The City's map service didn't answer. Try again."; }); };
    chip.addEventListener("click", () => load(false));
    // addChip switches new layers off on the next tick, so open the linked layer after that.
    if (location.hash === hash) setTimeout(() => { group.addTo(map); chip.setAttribute("aria-pressed", "true"); load(true); }, 60);
  }
}
}
