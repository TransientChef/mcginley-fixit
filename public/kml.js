// KML reader for Google My Maps exports (unzipped KMZ: doc.kml + images/).
// Each My Maps layer is a <Folder>; custom icons come from <Style>/<StyleMap>.
window.loadSidKml = async function (url) {
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) throw new Error("No asset file at " + url);
  const base = url.slice(0, url.lastIndexOf("/") + 1);
  const doc = new DOMParser().parseFromString(await res.text(), "application/xml");
  const kid = (el, tag) => [...el.children].find((c) => c.localName === tag);
  const txt = (el, tag) => el.getElementsByTagName(tag)[0]?.textContent.trim() || "";
  const coords = (s) =>
    s.trim().split(/\s+/).map((p) => { const [lng, lat] = p.split(",").map(Number); return [lat, lng]; })
     .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));

  // style id -> { icon, scale, color }
  const styles = {};
  for (const st of doc.getElementsByTagName("Style")) {
    const id = st.getAttribute("id"); if (!id) continue;
    const href = txt(st, "href");
    const scale = parseFloat(txt(st.getElementsByTagName("IconStyle")[0] || st, "scale")) || 1;
    const lc = st.getElementsByTagName("LineStyle")[0];
    let color = null;
    if (lc) { const c = txt(lc, "color"); if (c.length === 8) color = "#" + c.slice(6, 8) + c.slice(4, 6) + c.slice(2, 4); }
    styles[id] = { icon: href ? (/^https?:/.test(href) ? href : base + href) : null, scale, color };
  }
  for (const sm of doc.getElementsByTagName("StyleMap")) {
    const id = sm.getAttribute("id");
    const pair = [...sm.getElementsByTagName("Pair")].find((p) => txt(p, "key") === "normal");
    if (id && pair) styles[id] = styles[txt(pair, "styleUrl").replace("#", "")] || {};
  }

  const layers = [];
  [...doc.getElementsByTagName("Folder")].forEach((f, i) => {
    const raw = (kid(f, "name")?.textContent || `Layer ${i + 1}`).trim();
    const name = /^sid boundary$/i.test(raw) ? "Boundary" : raw;
    const items = [...f.getElementsByTagName("Placemark")].map((p) => {
      const point = p.getElementsByTagName("Point")[0];
      const line = p.getElementsByTagName("LineString")[0];
      const poly = p.getElementsByTagName("Polygon")[0];
      const style = styles[txt(p, "styleUrl").replace("#", "")] || {};
      const base = {
        name: txt(p, "name").replace(/ /g, " ").trim(),
        description: txt(p, "description").replace(/<[^>]*>/g, " ").trim(),
        style,
      };
      if (point) return { ...base, type: "point", latlng: coords(txt(point, "coordinates"))[0] };
      if (poly) return { ...base, type: "polygon", latlngs: coords(txt(poly, "coordinates")) };
      if (line) return { ...base, type: "line", latlngs: coords(txt(line, "coordinates")) };
      return null;
    }).filter(Boolean);
    if (items.length) layers.push({ name, items });
  });
  return layers;
};

// Fallback color by layer name, used when a layer has no custom icon.
window.layerStyle = function (name) {
  const n = name.toLowerCase();
  if (/boundary|sid/.test(n)) return { color: "#d6342b" };
  if (/light|lamp/.test(n)) return { color: "#f2b705" };
  if (/note|observ|out/.test(n)) return { color: "#d62d20" };
  if (/camera|cctv|safety/.test(n)) return { color: "#2b6cff" };
  if (/trash|can|litter|bin/.test(n)) return { color: "#1f9d55" };
  if (/beaut|planter|tree|banner|mural|art|bench/.test(n)) return { color: "#d6408b" };
  if (/graffiti/.test(n)) return { color: "#333" };
  return { color: "#5b4b8a" };
};
