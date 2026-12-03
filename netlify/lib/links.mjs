import { getStore } from "@netlify/blobs";

// One-time fixes to business listings: real websites, online ordering pages, corrected addresses and categories.
// fill = only set when the field is empty (so later edits from the map win); force = correct a wrong value.
const FIXES = [
  { m: /^caf[eé] alyce/i, fill: { website: "https://www.cafealyce.com", order: "https://www.toasttab.com/local/order/cafealyce" } },
  { m: /^one world pizza/i, fill: { order: "https://www.toasttab.com/local/order/one-world-pizza-49-baldwin-avenue" } },
  { m: /^prince of pizza/i, fill: { order: "https://slicelife.com/restaurants/nj/jersey-city/07306/prince-of-pizza/menu", address: "763 Bergen Ave" } },
  { m: /^santa maria/i, fill: { order: "https://slicelife.com/restaurants/nj/jersey-city/07306/santa-maria-s-brick-oven-pizza/menu", address: "390 Summit Ave" } },
  { m: /^guac time/i, fill: { website: "https://guactimeusa.com" }, force: { address: "725 Bergen Ave" } },
  { m: /^elzaeem/i, force: { category: "Grocery & market", address: "911 Bergen Ave", blurb: "Middle Eastern grocery and butcher." } },
  { m: /^wonder bagels/i, fill: { address: "729 Bergen Ave" } },
  { m: /^(paparazzi|la brujer)/i, force: { name: "La Brujeria", address: "200 Summit Ave", blurb: "Mexican, open late: tacos, birria, burritos, breakfast burritos.", instagram: "labrujeria_jc",
      order: "https://www.toasttab.com/local/order/la-brujeria/r-7c3b5109-aa86-409e-b92c-261fe1a9516a" } },
  { m: /^our hero/i, fill: { blurb: "Old-school sub shop. Cash only." } },
];

export async function linksOnce() {
  const meta = getStore("meta");
  if (await meta.get("seed-links-v2")) return;
  const store = getStore("places");
  const { blobs } = await store.list();
  const now = new Date().toISOString();
  for (const { key } of blobs) {
    const p = await store.get(key, { type: "json" });
    if (!p || p.kind !== "business") continue;
    const fx = FIXES.find((f) => f.m.test(p.name || ""));
    if (!fx) continue;
    let changed = false;
    for (const [k, v] of Object.entries(fx.fill || {})) if (!p[k] || (k === "address" && /^mcginley square$/i.test(p[k]))) { p[k] = v; changed = true; }
    for (const [k, v] of Object.entries(fx.force || {})) if (p[k] !== v) { p[k] = v; changed = true; }
    if (changed) { p.updatedAt = now; await store.setJSON(key, p); }
  }
  await meta.set("seed-links-v2", now);
}
