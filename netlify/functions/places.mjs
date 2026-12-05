import { getStore } from "@netlify/blobs";
import { linksOnce } from "../lib/links.mjs";
import FOUND from "../seed/listings.json";
import FOUND2 from "../seed/listings-2.json";
import FOUND3 from "../seed/listings-3.json";

// Lease listings found online: look up each address once (max ~5 per visit, 1 per second) and add it.
// One-time cleanup: the OpenStreetMap import ran twice (once before the staff key worked), leaving
// duplicate pending copies. Keep the osm-* copy, drop the twin, and publish the OSM listings.
async function osmCleanupOnce(store) {
  const meta = getStore("meta");
  if (await meta.get("cleanup-osm-v1")) return;
  const { blobs } = await store.list();
  const all = (await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })))).filter(Boolean);
  const osm = all.filter((p) => p.kind === "business" && p.id.startsWith("osm-"));
  const near = (a, b) => Math.abs(a.lat - b.lat) < 2e-5 && Math.abs(a.lng - b.lng) < 2e-5;
  for (const p of all) {
    if (p.kind !== "business" || p.id.startsWith("osm-") || p.status !== "pending") continue;
    const twin = osm.find((o) => o.name === p.name && near(o, p));
    if (twin) await store.delete(p.id);
    else if (p.source === "Owner submitted" && !p.submitter) { // came from the first OSM run, no twin: adopt it
      p.source = "OpenStreetMap"; p.status = "active"; await store.setJSON(p.id, p);
    }
  }
  for (const o of osm) if (o.status === "pending") { o.status = "active"; await store.setJSON(o.id, o); }
  await meta.set("cleanup-osm-v1", new Date().toISOString());
}

// Tory's own three concepts at 641 Montgomery St. Cafe Alyce came from OpenStreetMap; the other two were missing.
async function ownConceptsOnce(store) {
  const meta = getStore("meta");
  if (await meta.get("seed-own-v1")) return;
  const { blobs } = await store.list();
  const all = (await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })))).filter(Boolean);
  const alyce = all.find((p) => p.kind === "business" && /alyce/i.test(p.name || ""));
  const lat = alyce ? alyce.lat : 40.72375, lng = alyce ? alyce.lng : -74.06435;
  const now = new Date().toISOString();
  const base = { kind: "business", status: "active", address: "641 Montgomery St", source: "Staff", createdAt: now };
  if (alyce) {
    Object.assign(alyce, { name: "Café Alyce", category: "Food", address: "641 Montgomery St", blurb: "Global comfort food, brunch through dinner.", hours: "Closed Tuesdays", updatedAt: now });
    await store.setJSON(alyce.id, alyce);
  } else {
    await store.setJSON("own-cafe-alyce", { ...base, id: "own-cafe-alyce", name: "Café Alyce", category: "Food", blurb: "Global comfort food, brunch through dinner.", hours: "Closed Tuesdays", lat, lng }, { onlyIfNew: true });
  }
  await store.setJSON("own-the-wanderer", { ...base, id: "own-the-wanderer", name: "The Wanderer", category: "Bar & nightlife",
    blurb: "Local dive bar with kitchen & cocktail chops. $1 oysters Thursdays, trivia Wednesdays 7 to 9pm.",
    hours: "Opens 10am. Late-night happy hour 11pm to close (Tue from 10pm).", website: "https://wandererjc.com", instagram: "thewanderer_jerseycity",
    lat: lat + 0.00006, lng: lng + 0.00008 }, { onlyIfNew: true });
  await store.setJSON("own-one-world-pizza", { ...base, id: "own-one-world-pizza", name: "One World Pizza", category: "Food",
    blurb: "Globally inspired pizza, served at The Wanderer.", hours: "Pizza 5pm to 10:30pm",
    lat: lat - 0.00006, lng: lng + 0.00008 }, { onlyIfNew: true });
  await meta.set("seed-own-v1", now);
}


// One-time corrections to records already seeded from listings (seeds only write new records).
const FIXUPS = [
  { key: "fix-14vroom-v1", id: "found-14vroomst", set: {
    headline: "1,400 sq ft corner storefront: open front room, separate back room and restroom, windows on two sides",
    sqft: "1,400", asking: "$3,000/mo, NNN (CAM about $3.86/sq ft/yr)",
    contact: "Danoly Mathelier, Compass New Jersey (NJ lic. #1222706)",
    outreach: "Listing updated Dec 1 2026 (Compass via Corcoran/Realmo): 1,400 sq ft, not 1,764. $3,000/mo NNN is about $25.71/sq ft/yr base, roughly 22% under the Jersey City retail average. On the market since Oct 28." } },
];
async function fixupsOnce(store) {
  const meta = getStore("meta");
  for (const f of FIXUPS) {
    if (await meta.get(f.key)) continue;
    const cur = await store.get(f.id, { type: "json" });
    if (cur) await store.setJSON(f.id, { ...cur, ...f.set, outreach: [f.set.outreach, cur.outreach].filter(Boolean).join(" | ") });
    await meta.set(f.key, new Date().toISOString());
  }
}

async function listingsOnce(store, list = FOUND, key = "seed-listings-v1") {
  const meta = getStore("meta");
  if (await meta.get(key)) return;
  let looked = 0;
  for (const x of list) {
    const id = "found-" + x.address.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (await store.get(id)) continue;
    if (x.lat) {
      const p = build({ ...x, kind: "vacancy" });
      Object.assign(p, { id, source: "Found online", status: x.status || "leasing", listed: !!x.listed, createdAt: new Date().toISOString() });
      await store.setJSON(id, p, { onlyIfNew: true }); continue;
    }
    if (looked >= 5) return; // finish on a later visit
    if (looked) await new Promise((r) => setTimeout(r, 1100));
    looked++;
    try {
      const r = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=" + encodeURIComponent(x.address + ", Jersey City, NJ 07306"),
        { headers: { "User-Agent": "McGinley Square neighborhood map (mcginley-fixit-live.netlify.app)" } });
      const g = (await r.json())[0];
      const p = build({ ...x, kind: "vacancy", lat: g ? +g.lat : 40.7255, lng: g ? +g.lon : -74.0668 });
      if (!g) p.outreach = (p.outreach || "") + " Address lookup failed: drag the pin to the right spot.";
      Object.assign(p, { id, source: "Found online", status: x.status || "leasing", listed: !!x.listed, createdAt: new Date().toISOString() });
      await store.setJSON(id, p, { onlyIfNew: true });
    } catch { return; }
  }
  await meta.set(key, new Date().toISOString());
}

// Storefront businesses (Shop Local directory) and vacant storefronts (leasing tracker).
const CATEGORIES = ["Food", "Café & bakery", "Bar & nightlife", "Shopping", "Grocery & market", "Services", "Health & beauty", "Fitness", "Community", "Other"];
const VAC_STATUS = ["vacant", "outreach", "leasing", "filled"];
const USES = ["Retail", "Restaurant", "Office", "Mixed", "Other"];
const PTYPES = ["Storefront", "Restaurant-ready", "Office / upper floor", "Lot / development", "Other"];

const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json" } });
const clip = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const url = (v) => { const s = clip(v, 200); return /^https:\/\//i.test(s) ? s : s && !/\s/.test(s) && s.includes(".") ? "https://" + s.replace(/^http:\/\//i, "") : ""; };
const isAdmin = (req) => !!process.env.ADMIN_KEY && (req.headers.get("x-admin-key") || "").trim().toLowerCase() === process.env.ADMIN_KEY.trim().toLowerCase();

// What the public sees: active businesses, and only the vacancies the SID chose to advertise.
function publicView(p) {
  if (p.kind === "business") return p.status === "active" ? p : null;
  if (!p.listed || p.status === "filled") return null;
  const { landlord, outreach, ...rest } = p;
  return rest;
}

function build(b, existing = {}) {
  const kind = b.kind === "vacancy" ? "vacancy" : existing.kind || "business";
  const p = { ...existing, kind };
  const lat = Number(b.lat), lng = Number(b.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng)) { p.lat = Math.round(lat * 1e6) / 1e6; p.lng = Math.round(lng * 1e6) / 1e6; }
  const set = (k, v) => { if (b[k] !== undefined) p[k] = v; };
  set("address", clip(b.address, 120));
  set("note", clip(b.note, 500));
  if (kind === "business") {
    set("name", clip(b.name, 80));
    set("category", CATEGORIES.includes(b.category) ? b.category : "Other");
    set("blurb", clip(b.blurb, 300));
    set("hours", clip(b.hours, 160));
    set("phone", clip(b.phone, 30));
    set("website", url(b.website));
    set("order", url(b.order));                  // online ordering page (Toast, Slice...)
    set("instagram", clip(b.instagram, 40).replace(/^@/, "").replace(/[^a-z0-9._]/gi, ""));
  } else {
    set("sqft", clip(String(b.sqft ?? ""), 20));
    set("use", USES.includes(b.use) ? b.use : "Retail");
    set("ptype", PTYPES.includes(b.ptype) ? b.ptype : "Storefront");
    set("asking", clip(b.asking, 60));
    set("contact", clip(b.contact, 160));        // public leasing contact (broker / phone)
    set("landlord", clip(b.landlord, 200));      // private: owner name + how to reach them
    set("outreach", clip(b.outreach, 2000));     // private: SID outreach log
    set("headline", clip(b.headline, 120));      // public pitch line
    set("link", url(b.link));                    // the broker's own listing page
    if (b.listed !== undefined) p.listed = !!b.listed;
    if (VAC_STATUS.includes(b.status)) p.status = b.status;
  }
  return p;
}

export default async (req, context) => {
  const store = getStore("places");
  const photos = getStore("photos");
  const id = context.params?.id;
  const admin = isAdmin(req);
  const leads = getStore("leads");

  // Prospective tenant says "I'm interested" in a space. Stored privately for the SID.
  if (req.method === "POST" && id && context.params?.action === "interest") {
    const p = await store.get(id, { type: "json" });
    if (!p || p.kind !== "vacancy") return json({ error: "Not found" }, 404);
    const b = await req.json().catch(() => ({}));
    if (b.website2) return json({ ok: true });
    const lead = { id: id + "-" + Date.now().toString(36), placeId: id, name: clip(b.name, 80), contact: clip(b.contact, 120), business: clip(b.business, 200), message: clip(b.message, 1000), createdAt: new Date().toISOString() };
    if (!lead.name || !lead.contact) return json({ error: "Add your name and a phone or email" }, 400);
    await leads.setJSON(lead.id, lead);
    return json({ ok: true }, 201);
  }

  if (req.method === "GET") {
    await osmCleanupOnce(store);
    await ownConceptsOnce(store);
    await listingsOnce(store);
    await listingsOnce(store, FOUND2, "seed-listings-v2");
    await listingsOnce(store, FOUND3, "seed-listings-v4");
    await fixupsOnce(store);
    await linksOnce();
    const { blobs } = await store.list();
    const all = (await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })))).filter(Boolean);
    if (!admin) return json(all.map(publicView).filter(Boolean));
    const { blobs: lb } = await leads.list();
    const ls = (await Promise.all(lb.map((b) => leads.get(b.key, { type: "json" })))).filter(Boolean);
    for (const p of all) p.leads = ls.filter((l) => l.placeId === p.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return json(all);
  }

  if (req.method === "POST" && !id) {
    const b = await req.json().catch(() => null);
    if (!b) return json({ error: "Bad request" }, 400);
    if (b.website2) return json({ ok: true }); // honeypot
    // The public may only suggest a business; it waits for SID approval.
    if (!admin && b.kind !== "business") return json({ error: "Staff key required" }, 401);
    const importKey = admin && typeof b.importKey === "string" ? b.importKey.replace(/[^a-z0-9-]/gi, "").slice(0, 60) : "";
    if (importKey && (await store.get(importKey))) return json({ ok: true, skipped: true });
    const p = build(b);
    if (!Number.isFinite(p.lat)) return json({ error: "Pick the spot on the map" }, 400);
    if (Math.abs(p.lat - 40.725) > 0.03 || Math.abs(p.lng + 74.066) > 0.03) return json({ error: "That spot is outside McGinley Square" }, 400);
    if (p.kind === "business" && !p.name) return json({ error: "Business name is required" }, 400);
    p.id = importKey || (p.kind === "business" ? "b-" : "v-") + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    p.source = admin ? clip(b.source, 40) || "Staff" : "Owner submitted";
    if (p.kind === "business") p.status = admin ? (b.status === "pending" ? "pending" : "active") : "pending";
    else { p.status = p.status || "vacant"; p.listed = !!p.listed; }
    if (!admin) p.submitter = clip(b.submitter, 160); // who to call back; private
    if (typeof b.photo === "string" && b.photo.startsWith("data:image/jpeg;base64,")) {
      const buf = Buffer.from(b.photo.split(",")[1], "base64");
      if (buf.length > 2_500_000) return json({ error: "Photo too large" }, 413);
      p.photoId = p.id; await photos.set(p.id, buf);
    }
    p.createdAt = new Date().toISOString();
    await store.setJSON(p.id, p);
    return json(admin ? p : { ok: true, pending: true }, 201);
  }

  if (!admin) return json({ error: "Staff key required" }, 401);

  if (req.method === "PATCH" && id) {
    const p = await store.get(id, { type: "json" });
    if (!p) return json({ error: "Not found" }, 404);
    const b = await req.json().catch(() => ({}));
    delete b.leads; const next = build(b, p); delete next.leads;
    if (p.kind === "business" && ["active", "pending", "closed"].includes(b.status)) next.status = b.status;
    if (typeof b.photo === "string" && b.photo.startsWith("data:image/jpeg;base64,")) {
      const buf = Buffer.from(b.photo.split(",")[1], "base64");
      if (buf.length <= 2_500_000) { next.photoId = id; await photos.set(id, buf); }
    }
    next.updatedAt = new Date().toISOString();
    await store.setJSON(id, next);
    return json(next);
  }

  if (req.method === "DELETE" && id) {
    await store.delete(id); await photos.delete(id);
    return json({ ok: true });
  }
  return json({ error: "Method not allowed" }, 405);
};

export const config = { path: ["/api/places", "/api/places/:id", "/api/places/:id/:action"] };
