import { getStore } from "@netlify/blobs";

// Neighborhood calendar submissions. Anyone can submit a one-off event; it waits for approval on the Report Desk.
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const clip = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const isAdmin = (req) => { const key = process.env.ADMIN_KEY; return !!key && (req.headers.get("x-admin-key") || "").trim().toLowerCase() === key.trim().toLowerCase(); };
const okDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const okTime = (s) => s === "" || /^\d{2}:\d{2}$/.test(s);
const KINDS = ["special", "event", "show", "community", "civic"];

export default async (req, context) => {
  const store = getStore("events");
  const admin = isAdmin(req);
  const id = context.params?.id;

  if (req.method === "GET") {
    const { blobs } = await store.list();
    const all = (await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })))).filter(Boolean);
    const list = admin ? all : all.filter((e) => e.status === "approved").map(({ contact, ...e }) => e);
    return json(list.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)));
  }

  if (req.method === "POST" && !id) {
    let b; try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
    if (clip(b.website, 50)) return json({ ok: true }, 201); // honeypot
    const e = {
      id: "ev-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      title: clip(b.title, 120), venue: clip(b.venue, 80), address: clip(b.address, 120),
      date: clip(b.date, 10), start: clip(b.start, 5), end: clip(b.end, 5),
      blurb: clip(b.blurb, 400), link: /^https?:\/\//i.test(b.link || "") ? clip(b.link, 300) : "",
      kind: KINDS.includes(b.kind) ? b.kind : "community",
      contact: { name: clip(b.name, 80), email: clip(b.email, 120), phone: clip(b.phone, 40) },
      status: admin ? "approved" : "pending", createdAt: new Date().toISOString(),
    };
    if (!e.title || !e.venue || !okDate(e.date) || !okTime(e.start) || !okTime(e.end)) return json({ error: "Need a title, a place and a date." }, 400);
    await store.setJSON(e.id, e);
    return json(admin ? e : { ok: true, pending: true }, 201);
  }

  if (!admin) return json({ error: "staff key required" }, 401);
  const cur = id && (await store.get(id, { type: "json" }));
  if (!cur) return json({ error: "not found" }, 404);

  if (req.method === "PATCH") {
    let b; try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
    const next = { ...cur };
    for (const [k, n] of [["title", 120], ["venue", 80], ["address", 120], ["blurb", 400]]) if (typeof b[k] === "string") next[k] = clip(b[k], n);
    if (typeof b.date === "string" && okDate(b.date)) next.date = b.date;
    if (typeof b.start === "string" && okTime(b.start)) next.start = b.start;
    if (typeof b.end === "string" && okTime(b.end)) next.end = b.end;
    if (["pending", "approved"].includes(b.status)) next.status = b.status;
    if (KINDS.includes(b.kind)) next.kind = b.kind;
    await store.setJSON(id, next);
    return json(next);
  }
  if (req.method === "DELETE") { await store.delete(id); return json({ ok: true }); }
  return json({ error: "method not allowed" }, 405);
};

export const config = { path: ["/api/events", "/api/events/:id"] };
