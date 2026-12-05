import { getStore } from "@netlify/blobs";

// One-time corrections to records already seeded from listings (seeds only write new records).
export const FIXUPS = [
  { key: "fix-14vroom-v1", id: "found-14vroomst", set: {
    headline: "1,400 sq ft corner storefront: open front room, separate back room and restroom, windows on two sides",
    sqft: "1,400", asking: "$3,000/mo, NNN (CAM about $3.86/sq ft/yr)",
    contact: "Danoly Mathelier, Compass New Jersey (NJ lic. #1222706)",
    outreach: "Listing updated Dec 1 2026 (Compass via Corcoran/Realmo): 1,400 sq ft, not 1,764. $3,000/mo NNN is about $25.71/sq ft/yr base, roughly 22% under the Jersey City retail average. On the market since Oct 28." } },
];
export async function fixupsOnce(store = getStore("places")) {
  const meta = getStore("meta");
  for (const f of FIXUPS) {
    if (await meta.get(f.key)) continue;
    const cur = await store.get(f.id, { type: "json" });
    if (cur) await store.setJSON(f.id, { ...cur, ...f.set, outreach: [f.set.outreach, cur.outreach].filter(Boolean).join(" | ") });
    await meta.set(f.key, new Date().toISOString());
  }
}

