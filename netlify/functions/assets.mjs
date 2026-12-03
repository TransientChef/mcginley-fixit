import { getStore } from "@netlify/blobs";
import MYMAPS from "../seed/mymaps.json";

// One-time load of Tory's My Maps lights, banners and planters. Never overwrites an item staff already edited.
import PSEG from "../seed/pseg-lights.json";
import PSEG2 from "../seed/pseg-lights-2.json";
import PSEG3 from "../seed/pseg-lights-3.json";
import PSEG4 from "../seed/pseg-lights-4.json";
import PSEG5 from "../seed/pseg-lights-5.json";
import PSEG6 from "../seed/pseg-lights-6.json";
import PSEG7 from "../seed/pseg-lights-7.json";
import PSEG8 from "../seed/pseg-lights-8.json";
// Street lights traced from screenshots of PSE&G's public streetlight map (positions only).
async function psegOnce(store) {
  const meta = getStore("meta");
  if (await meta.get("seed-pseg-v1")) return;
  for (let i = 0; i < PSEG.length; i += 20)
    await Promise.all(PSEG.slice(i, i + 20).map((a) => store.setJSON(a.id, { ...a, createdAt: new Date().toISOString() }, { onlyIfNew: true })));
  await meta.set("seed-pseg-v1", new Date().toISOString());
}
async function psegMoreOnce(store) {
  const meta = getStore("meta");
  for (const [key, list] of [["seed-pseg-v3", PSEG3], ["seed-pseg-v4", PSEG4], ["seed-pseg-v5", PSEG5], ["seed-pseg-v6", PSEG6], ["seed-pseg-v7", PSEG7], ["seed-pseg-v8", PSEG8]]) {
    if (await meta.get(key)) continue;
    for (let i = 0; i < list.length; i += 20)
      await Promise.all(list.slice(i, i + 20).map((a) => store.setJSON(a.id, { ...a, createdAt: new Date().toISOString() }, { onlyIfNew: true })));
    await meta.set(key, new Date().toISOString());
  }
}
async function pseg2Once(store) {
  const meta = getStore("meta");
  if (await meta.get("seed-pseg-v2")) return;
  for (let i = 0; i < PSEG2.length; i += 20)
    await Promise.all(PSEG2.slice(i, i + 20).map((a) => store.setJSON(a.id, { ...a, createdAt: new Date().toISOString() }, { onlyIfNew: true })));
  await meta.set("seed-pseg-v2", new Date().toISOString());
}

async function seedOnce(store) {
  const meta = getStore("meta");
  if (await meta.get("seed-mymaps-v1")) return;
  for (let i = 0; i < MYMAPS.length; i += 20) {
    await Promise.all(MYMAPS.slice(i, i + 20).map((a) => store.setJSON(a.id, { ...a, createdAt: new Date().toISOString() }, { onlyIfNew: true })));
  }
  await meta.set("seed-mymaps-v1", new Date().toISOString());
}

// Field-mapped assets (trash cans, planters, benches...). Staff add them on a walk.
const TYPES = [
  "Trash can", "Recycling bin", "Compactor (Big Belly)", "Planter", "Tree pit", "Bench",
  "Bike rack", "Banner pole", "Street light", "Camera", "Mural / art", "Other",
];
const CONDITIONS = ["Good", "Needs attention", "Damaged", "Missing"];

const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json" } });
const clip = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const isAdmin = (req) => !!process.env.ADMIN_KEY && (req.headers.get("x-admin-key") || "").trim().toLowerCase() === process.env.ADMIN_KEY.trim().toLowerCase();

export default async (req, context) => {
  const store = getStore("assets");
  const photos = getStore("photos");
  const id = context.params?.id;

  if (req.method === "GET") {
    await seedOnce(store);
    await psegOnce(store);
    await pseg2Once(store);
    await psegMoreOnce(store);
    const { blobs } = await store.list();
    const all = (await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })))).filter(Boolean);
    return json(all);
  }
  if (!isAdmin(req)) return json({ error: "Staff key required" }, 401);

  if (req.method === "POST" && !id) {
    const b = await req.json().catch(() => null);
    if (!b) return json({ error: "Bad request" }, 400);
    const lat = Number(b.lat), lng = Number(b.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return json({ error: "No location" }, 400);
    const importKey = typeof b.importKey === "string" ? b.importKey.replace(/[^a-z0-9-]/gi, "").slice(0, 60) : "";
    if (importKey && (await store.get(importKey))) return json({ ok: true, skipped: true });
    const aid = importKey || "a-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
    let photoId = null;
    if (typeof b.photo === "string" && b.photo.startsWith("data:image/jpeg;base64,")) {
      const buf = Buffer.from(b.photo.split(",")[1], "base64");
      if (buf.length > 2_500_000) return json({ error: "Photo too large" }, 413);
      photoId = aid;
      await photos.set(photoId, buf);
    }
    const a = {
      id: aid,
      type: TYPES.includes(b.type) ? b.type : "Other",
      condition: CONDITIONS.includes(b.condition) ? b.condition : "Good",
      note: clip(b.note, 300),
      address: clip(b.address, 120),
      pole: clip(b.pole, 30).toUpperCase(),
      lat: Math.round(lat * 1e6) / 1e6,
      lng: Math.round(lng * 1e6) / 1e6,
      accuracy: Number.isFinite(Number(b.accuracy)) ? Math.round(Number(b.accuracy)) : null,
      photoId,
      source: clip(b.source, 40),
      icon: typeof b.icon === "string" && /^data\/images\/icon-\d+\.png$/.test(b.icon) ? b.icon : "",
      createdAt: new Date().toISOString(),
    };
    await store.setJSON(aid, a);
    return json(a, 201);
  }

  if (req.method === "PATCH" && id) {
    const a = await store.get(id, { type: "json" });
    if (!a) return json({ error: "Not found" }, 404);
    const b = await req.json().catch(() => ({}));
    if (TYPES.includes(b.type)) a.type = b.type;
    if (CONDITIONS.includes(b.condition)) a.condition = b.condition;
    if (typeof b.note === "string") a.note = clip(b.note, 300);
    if (typeof b.address === "string") a.address = clip(b.address, 120);
    if (typeof b.pole === "string") a.pole = clip(b.pole, 30).toUpperCase();
    if (Number.isFinite(Number(b.lat)) && Number.isFinite(Number(b.lng))) { a.lat = Number(b.lat); a.lng = Number(b.lng); }
    a.updatedAt = new Date().toISOString();
    await store.setJSON(id, a);
    return json(a);
  }

  if (req.method === "DELETE" && id) {
    await store.delete(id);
    await photos.delete(id);
    return json({ ok: true });
  }
  return json({ error: "Method not allowed" }, 405);
};

export const config = { path: ["/api/assets", "/api/assets/:id"] };
