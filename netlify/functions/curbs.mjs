// Verified curb rules for the parking layer. Anyone can read; only staff (ADMIN_KEY) can mark curbs.
import { getStore } from "@netlify/blobs";

const STATUSES = ["legal", "nopark", "meter"];
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const clip = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const isAdmin = (req) => !!process.env.ADMIN_KEY && (req.headers.get("x-admin-key") || "").trim().toLowerCase() === process.env.ADMIN_KEY.trim().toLowerCase();
const num = (x) => typeof x === "number" && isFinite(x);

export default async (req, context) => {
  const store = getStore({ name: "curbs", consistency: "strong" });
  const id = context.params?.id;
  if (req.method === "GET") {
    const { blobs } = await store.list();
    return json((await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })))).filter(Boolean));
  }
  if (!isAdmin(req)) return json({ error: "Staff key required" }, 401);
  if (req.method === "DELETE" && id) { await store.delete(id); return json({ ok: true }); }
  if (req.method === "POST") {
    const b = await req.json().catch(() => null);
    if (!b || !STATUSES.includes(b.status) || !Array.isArray(b.mid) || !num(b.mid[0]) || !num(b.mid[1])) return json({ error: "Bad curb" }, 400);
    // one record per curb: reuse the id of any existing mark within ~2 m
    let sameId = clip(b.id, 60);
    if (!sameId) {
      const { blobs } = await store.list();
      for (const bl of blobs) { const r = await store.get(bl.key, { type: "json" });
        if (r && Math.abs(r.mid[0] - b.mid[0]) < 2e-5 && Math.abs(r.mid[1] - b.mid[1]) < 2.6e-5) { sameId = r.id; break; } }
    }
    const rec = {
      id: sameId || crypto.randomUUID(),
      street: clip(b.street, 80), status: b.status, note: clip(b.note, 300),
      mid: [b.mid[0], b.mid[1]], // [lat,lng] midpoint of the curb line
      at: new Date().toISOString(),
    };
    await store.setJSON(rec.id, rec);
    return json(rec);
  }
  return json({ error: "Method not allowed" }, 405);
};

export const config = { path: ["/api/curbs", "/api/curbs/:id"] };
