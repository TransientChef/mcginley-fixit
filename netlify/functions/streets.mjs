// Street centerlines around McGinley Square (OpenStreetMap), cached in Blobs for the parking layer.
// Overpass is slow and flaky, so the response never waits on it when a cached copy exists.
import { getStore } from "@netlify/blobs";

const A = { s: 40.7183, w: -74.0788, n: 40.7342, e: -74.0578 };
const Q = `[out:json][timeout:40];way["highway"~"^(primary|secondary|tertiary|residential|unclassified|living_street)$"]["name"](${A.s},${A.w},${A.n},${A.e});out geom;`;
const KEY = "osm-streets-v2";

async function fetchStreets() {
  for (const host of ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter"]) {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 30000);
      const r = await fetch(host, { method: "POST", signal: ctl.signal, body: "data=" + encodeURIComponent(Q),
        headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "McGinley Square neighborhood map (mcginleysq.com)" } });
      clearTimeout(t);
      const j = await r.json();
      if (!Array.isArray(j.elements) || !j.elements.length) continue;
      const r5 = (x) => Math.round(x * 1e5) / 1e5;
      return j.elements.map((e) => [e.tags.name, e.geometry.map((p) => [r5(p.lon), r5(p.lat)]), e.tags.highway, e.tags.width || "", e.tags.oneway || "", e.id]);
    } catch {}
  }
  return null;
}

export default async (req, context) => {
  const meta = getStore("meta");
  let c = await meta.get(KEY, { type: "json" });
  if (!c) {
    const w = await fetchStreets();
    if (w) { c = { at: Date.now(), w }; await meta.setJSON(KEY, c); }
  } else if (Date.now() - c.at > 30 * 864e5) {
    context.waitUntil(fetchStreets().then((w) => w && meta.setJSON(KEY, { at: Date.now(), w })));
  }
  if (!c) { // fall back to the older cache (no road class) rather than nothing
    const old = await meta.get("osm-streets-v1", { type: "json" });
    if (old) { c = old; context.waitUntil(fetchStreets().then((w) => w && meta.setJSON(KEY, { at: Date.now(), w }))); }
  }
  if (!c) return new Response("[]", { status: 503, headers: { "content-type": "application/json" } });
  return new Response(JSON.stringify(c.w), {
    headers: { "content-type": "application/json", "netlify-cdn-cache-control": "public, max-age=86400, stale-while-revalidate=604800", "cache-control": "public, max-age=3600" },
  });
};

export const config = { path: "/api/streets" };
