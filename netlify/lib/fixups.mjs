import { getStore } from "@netlify/blobs";

// One-time corrections to records already seeded from listings (seeds only write new records).
export const FIXUPS = [
  { key: "fix-14vroom-v1", id: "found-14vroomst", set: {
    headline: "1,400 sq ft corner storefront: open front room, separate back room and restroom, windows on two sides",
    sqft: "1,400", asking: "$3,000/mo, NNN (CAM about $3.86/sq ft/yr)",
    contact: "Danoly Mathelier, Compass New Jersey (NJ lic. #1222706)",
    outreach: "Listing updated Dec 1 2026 (Compass via Corcoran/Realmo): 1,400 sq ft, not 1,764. $3,000/mo NNN is about $25.71/sq ft/yr base, roughly 22% under the Jersey City retail average. On the market since Oct 28." } },
  // Tory, Dec 26 2026: photographed the lease signs on the building next to Sky Realty. Sign says 1,900 sq ft, zoning NC-1, call or text 917-365-0296.
  { key: "fix-648montgomery-v1", id: "found-648montgomeryst", set: {
    listed: true, status: "leasing",
    headline: "1,900 sq ft ground-floor storefront on Montgomery, zoned NC-1",
    sqft: "1,900", asking: "Call for pricing",
    contact: "Call or text 917-365-0296",
    link: "",
    outreach: "Confirmed available Dec 26 2026 from the lease signs on the doors (Tory's photo): 1,900 sq ft, zoning NC-1, call or text 917-365-0296. Replaces the undated Showcase listing (2,000 sq ft at $45/SF/yr)." } },
  { key: "fix-648montgomery-pin-v1", id: "found-648montgomeryst", set: { lat: 40.72409, lng: -74.06448,
    outreach: "Pin moved Dec 26 2026 to the north side of Montgomery, the building just west of Sky Realty (646)." } },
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

