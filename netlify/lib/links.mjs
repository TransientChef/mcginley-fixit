import { getStore } from "@netlify/blobs";

// One-time fixes to business listings: real websites, online ordering pages, corrected addresses and categories.
// fill = only set when the field is empty (so later edits from the map win); force = correct a wrong value.
const FIXES = [
  { m: /^caf[eé] alyce/i, fill: { website: "https://www.cafealyce.com", order: "https://www.toasttab.com/local/order/cafealyce" } },
  { m: /^one world pizza/i, fill: { order: "https://www.toasttab.com/local/order/one-world-pizza-49-baldwin-avenue" } },
  { m: /^prince of pizza/i, fill: { order: "https://slicelife.com/restaurants/nj/jersey-city/07306/prince-of-pizza/menu", address: "763 Bergen Ave" } },
  { m: /^santa maria/i, fill: { order: "https://slicelife.com/restaurants/nj/jersey-city/07306/santa-maria-s-brick-oven-pizza/menu", address: "390 Summit Ave" } },
  { m: /^guac time/i, fill: { website: "https://guactimeusa.com" }, force: { address: "293 Fairmount Ave", phone: "(908) 933-0055" } },
  { m: /^elzaeem/i, force: { category: "Grocery & market", address: "911 Bergen Ave", blurb: "Middle Eastern grocery and butcher." } },
  { m: /^wonder bagels/i, fill: { address: "729 Bergen Ave" } },
  { m: /^(paparazzi|la brujer)/i, force: { name: "La Brujeria", address: "200 Summit Ave", blurb: "Mexican, open late: tacos, birria, burritos, breakfast burritos.", instagram: "labrujeria_jc",
      order: "https://www.toasttab.com/local/order/la-brujeria/r-7c3b5109-aa86-409e-b92c-261fe1a9516a" } },
  { m: /^(carvao|champs|paparazzi)/i, force: { status: "closed" } },
  { m: /^the wanderer/i, force: { address: "53 Baldwin Ave", lat: 40.7236038, lng: -74.064489 } },
  { m: /^one world pizza/i, force: { address: "49 Baldwin Ave", lat: 40.7235207, lng: -74.0645296 } },
  { m: /^our hero/i, fill: { blurb: "Old-school sub shop. Cash only." }, force: { phone: "(862) 703-9841" } },
  // Checked against Google Maps, Dec 3 2026
  { m: /^anita/i, force: { status: "closed" } },
  { m: /^santa maria/i, force: { status: "closed" } },
  { m: /^sip /i, force: { status: "closed" } },
  { m: /^(century one|marty)/i, force: { name: "Marty's", address: "713 Bergen Ave", website: "https://martysnj.com", phone: "(201) 642-0031",
      blurb: "Burgers on potato rolls, hand-cut fries, banana pudding.", order: "" } },
  { m: /^hunan house/i, force: { address: "841 Bergen Ave", phone: "(201) 876-9908", order: "https://order.mealkeyway.com" } },
  { m: /^las americas/i, force: { address: "381 Summit Ave", phone: "", blurb: "Dominican." } },
  { m: /^old peking/i, force: { phone: "(201) 435-4664", order: "https://oldpeking.aiyaorder.us" } },
  { m: /^la brujer/i, force: { website: "https://la-brujeria.com", phone: "(201) 267-6760", hours: "Open 24 hours" } },
  { m: /^prince of pizza/i, force: { website: "https://princeofpizzaofjerseycity.com", phone: "(201) 434-9453" } },
  { m: /^pizza hut/i, force: { address: "739 Montgomery St", phone: "(201) 433-1878" } },
  { m: /^wonder bagels/i, force: { website: "https://wonderbagels.com", phone: "(201) 763-6066" } },
  { m: /^dunkin/i, force: { phone: "(201) 332-8033" } },
  { m: /^subway/i, force: { phone: "(201) 434-5099", hours: "Open 24 hours" } },
  { m: /^clo coffee/i, force: { address: "97 Newkirk St", website: "https://clocoffeecompany.com" } },
  { m: /^snapdragon/i, force: { address: "190 Monticello Ave", website: "https://snapdragonjc.com", phone: "(201) 878-3413" } },
  { m: /^astor bar/i, force: { address: "725 Montgomery St", phone: "(201) 333-9595" } },
  { m: /^mcginley square pub/i, force: { address: "755 Montgomery St", website: "https://mcginleysquarepub.com", phone: "(347) 408-5194" } },
];


// Restaurants found open on Google Maps around the square, Dec 3 2026.
const ADD = [
  ["The Chop Shop", "Food", "753 Montgomery St", 40.7253901, -74.068621, "Neighborhood grill."],
  ["Krewe", "Food", "673 Bergen Ave", 40.7234037, -74.0708192, "Cajun."],
  ["Trós Greek Street Food", "Food", "686 Bergen Ave", 40.7235448, -74.070252, "Greek street food."],
  ["ITA Italian Kitchen", "Food", "682 Bergen Ave", 40.7234637, -74.0703173, "Italian: fresh pasta and Neapolitan pizza."],
  ["Wing Bar", "Food", "684 Bergen Ave", 40.72350, -74.07025, "Wings and bar food.", "https://wingbarjc.com"],
  ["Goldy's Fried Chicken", "Food", "670 Bergen Ave", 40.722977, -74.070652, "Fried chicken."],
  ["Alex Sazón Restaurant", "Food", "749 Bergen Ave", 40.725161, -74.0686807, "Dominican."],
  ["Sabor de Mi Pueblo", "Food", "713 Bergen Ave", 40.72452, -74.06990, "Latin home cooking."],
  ["Mi Mariachi", "Food", "6 Jordan Ave", 40.7240202, -74.0663013, "Mexican."],
  ["Rinconcito Copaneco", "Food", "15 Jordan Ave", 40.724295, -74.0664652, "Honduran. Cash only."],
  ["Brisas Del Valle", "Food", "269 Monticello Ave", 40.7237803, -74.0679907, "Honduran."],
  ["Jersey809 Monticello", "Food", "197 Monticello Ave", 40.721597, -74.070199, "Dominican."],
  ["Mordi's Sandwich Shop", "Food", "132 Baldwin Ave", 40.726465, -74.0619809, "Sandwiches and chicken parm."],
  ["Venti Italian Specialties", "Food", "203 Academy St", 40.7274652, -74.0635469, "Italian deli and hot food."],
  ["Jersey Banh Mi", "Food", "190 Academy St", 40.7273998, -74.0626936, "Vietnamese banh mi."],
  ["Crema", "Café & bakery", "1 Duncan Ave", 40.7238375, -74.070464, "Espresso bar."],
  ["Root & Nectar Café", "Café & bakery", "201 Monticello Ave", 40.721629, -74.0701428, "Plant-based café."],
];

export async function linksOnce() {
  const meta = getStore("meta");
  if (await meta.get("seed-links-v7")) return;
  const store = getStore("places");
  const { blobs } = await store.list();
  const now = new Date().toISOString();
  for (const { key } of blobs) {
    const p = await store.get(key, { type: "json" });
    // 713 Bergen is leased (Marty's, Sabor de Mi Pueblo): take it off "Spaces for lease"
    if (p && p.kind === "vacancy" && /^713 bergen/i.test(p.address || "") && (p.listed || p.status !== "filled")) {
      p.listed = false; p.status = "filled"; p.updatedAt = now;
      p.outreach = ((p.outreach ? p.outreach + "\n" : "") + "Dec 3 2026: filled. Marty's and Sabor de Mi Pueblo are open at 713 Bergen.").slice(0, 2000);
      await store.setJSON(key, p); continue;
    }
    const PIN = { "712-714 bergen ave": [40.72452, -74.06962], "706-710 bergen ave": [40.72400, -74.06978] };
    const pin = p && p.kind === "vacancy" && PIN[(p.address || "").toLowerCase()];
    if (pin && (p.lat !== pin[0] || p.lng !== pin[1])) { p.lat = pin[0]; p.lng = pin[1]; p.updatedAt = now; await store.setJSON(key, p); continue; }
    if (!p || p.kind !== "business") continue;
    const name0 = p.name || "";
    const fxs = FIXES.filter((f) => f.m.test(name0));
    if (!fxs.length) continue;
    let changed = false;
    for (const fx of fxs) {
      for (const [k, v] of Object.entries(fx.fill || {})) if (!p[k] || (k === "address" && /^mcginley square$/i.test(p[k]))) { p[k] = v; changed = true; }
      for (const [k, v] of Object.entries(fx.force || {})) if (p[k] !== v) { p[k] = v; changed = true; }
    }
    if (changed) { p.updatedAt = now; await store.setJSON(key, p); }
  }
  const all = (await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })))).filter(Boolean);
  const norm = (x) => String(x || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
  for (const [name, category, address, lat, lng, blurb, website] of ADD) {
    if (all.some((p) => p.kind === "business" && norm(p.name).startsWith(norm(name).slice(0, 10)))) continue;
    const id = "add-" + norm(name).slice(0, 40);
    await store.setJSON(id, { id, kind: "business", status: "active", name, category, address, blurb, website: website || "", lat, lng, source: "Staff", createdAt: now }, { onlyIfNew: true });
  }
  if (!all.some((p) => p.kind === "business" && /wang wang/i.test(p.name || ""))) {
    const marty = all.find((p) => p.kind === "business" && /^(marty|century one)/i.test(p.name || ""));
    const lat = marty ? marty.lat + 0.00004 : 40.72462, lng = marty ? marty.lng + 0.00001 : -74.06964;
    await store.setJSON("add-wang-wang", { id: "add-wang-wang", kind: "business", status: "active", name: "Wang Wang", category: "Food", address: "715A Bergen Ave",
      blurb: "Chinese takeout: lo mein, dumplings, orange chicken.", website: "https://wangwangnj.com", phone: "(201) 333-1688", lat, lng, source: "Staff", createdAt: now }, { onlyIfNew: true });
  }
  await meta.set("seed-links-v7", now);
}
