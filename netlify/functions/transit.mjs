import { getStore } from "@netlify/blobs";

// Citi Bike docks (live bike counts) and bus stops around McGinley Square, for the map.
// Citi Bike: public GBFS feed. Bus stops: OpenStreetMap via Overpass, cached for a week in Blobs.
const BOX = { s: 40.7155, w: -74.0790, n: 40.7345, e: -74.0545 };
const BUS = { s: 40.7185, w: -74.0745, n: 40.7310, e: -74.0580 };
const inBox = (lat, lng) => lat >= BOX.s && lat <= BOX.n && lng >= BOX.w && lng <= BOX.e;

const GBFS = ["https://gbfs.citibikenyc.com/gbfs/2.3/gbfs.json", "https://gbfs.lyft.com/gbfs/2.3/bkn/gbfs.json", "https://gbfs.citibikenyc.com/gbfs/gbfs.json"];
const getJSON = async (url, opts = {}) => {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(opts.ms || 8000) });
  if (!r.ok) throw new Error(url + " " + r.status);
  return r.json();
};

async function bikes() {
  for (const root of GBFS) {
    try {
      const g = await getJSON(root);
      const feeds = (g.data.en || Object.values(g.data)[0]).feeds;
      const url = (n) => feeds.find((f) => f.name === n)?.url;
      const [info, status] = await Promise.all([getJSON(url("station_information")), getJSON(url("station_status"))]);
      const st = new Map(status.data.stations.map((s) => [s.station_id, s]));
      return info.data.stations.filter((s) => inBox(s.lat, s.lon)).map((s) => {
        const x = st.get(s.station_id) || {};
        return { name: s.name, lat: s.lat, lng: s.lon, bikes: x.num_bikes_available ?? null, ebikes: x.num_ebikes_available ?? null,
          docks: x.num_docks_available ?? null, open: x.is_renting !== 0 && x.is_renting !== false };
      });
    } catch (e) { console.warn("gbfs", root, e.message); }
  }
  return [];
}

async function readBuses() {
  const cached = await getStore("meta").get("bus-stops-v2", { type: "json" });
  return { stops: cached ? cached.stops : [], fresh: !!(cached && Date.now() - cached.at < 7 * 864e5 && cached.stops.length) };
}
// Overpass is slow and flaky, so it never blocks a page load: refresh runs after the response is sent.
async function refreshBuses() {
  const meta = getStore("meta");
  const busy = await meta.get("bus-stops-busy");
  if (busy && Date.now() - Number(busy) < 120000) return;
  await meta.set("bus-stops-busy", String(Date.now()));
  const q = `[out:json][timeout:25];(node["highway"="bus_stop"](${BUS.s},${BUS.w},${BUS.n},${BUS.e});node["public_transport"="platform"]["bus"="yes"](${BUS.s},${BUS.w},${BUS.n},${BUS.e}););out body;` +
    `relation["type"="route"]["route"="bus"](bn);out tags;`;
  try {
    let j, err;
    for (const host of ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter"]) {
      try {
        j = await getJSON(host, { method: "POST", ms: 20000,
          headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "McGinley Square neighborhood map (mcginleysq.com)" },
          body: "data=" + encodeURIComponent(q) });
        if (j && Array.isArray(j.elements)) break;
      } catch (e) { err = e; j = null; }
    }
    if (!j) throw err || new Error("no overpass");
    const nodes = j.elements.filter((e) => e.type === "node" && e.lat >= BUS.s && e.lat <= BUS.n && e.lon >= BUS.w && e.lon <= BUS.e);
    const routes = new Map();
    for (const r of j.elements.filter((e) => e.type === "relation")) {
      const ref = r.tags?.ref; if (!ref) continue;
      for (const m of r.members || []) if (m.type === "node") { const s = routes.get(m.ref) || new Set(); s.add(ref); routes.set(m.ref, s); }
    }
    const seen = new Set();
    const stops = nodes.filter((n) => { const k = n.lat.toFixed(4) + "," + n.lon.toFixed(4); if (seen.has(k)) return false; seen.add(k); return true; })
      .map((n) => {
        const refs = new Set([...(routes.get(n.id) || []), ...String(n.tags?.route_ref || "").split(/[;,]\s*/).filter(Boolean)]);
        return { name: n.tags?.name || "Bus stop", lat: n.lat, lng: n.lon, routes: [...refs].sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b)) };
      });
    if (stops.length) await meta.setJSON("bus-stops-v2", { at: Date.now(), stops });
  } catch (e) {
    console.warn("overpass", e.message);
  }
}

export default async (req, context) => {
  const [b, bus] = await Promise.all([bikes(), readBuses()]);
  if (!bus.fresh) context.waitUntil(refreshBuses());
  const s = bus.stops;
  return new Response(JSON.stringify({ bikes: b, buses: s, at: new Date().toISOString() }), {
    headers: { "content-type": "application/json", "netlify-cdn-cache-control": "public, max-age=60, stale-while-revalidate=300", "cache-control": "public, max-age=30" },
  });
};

export const config = { path: ["/api/transit", "/transit.json"] };
