import { getStore } from "@netlify/blobs";
import AUDIT from "../seed/audit.json";

// The 38 audit notes came in once without their "2026 SID audit" tag. Tag them, and add any that are missing.
async function auditOnce(reports, all) {
  const meta = getStore("meta");
  if (await meta.get("seed-audit-v1")) return false;
  for (const [i, n] of AUDIT.entries()) {
    const hit = all.find((r) => Math.abs(r.lat - n.lat) < 1e-5 && Math.abs(r.lng - n.lng) < 1e-5 && r.category === n.category);
    if (hit) { if (hit.source !== "2026 SID audit") { hit.source = "2026 SID audit"; await reports.setJSON(hit.id, hit); } }
    else await reports.setJSON("audit2026-" + (i + 1), { id: "audit2026-" + (i + 1), createdAt: new Date().toISOString(), lat: n.lat, lng: n.lng, category: n.category,
      description: n.description, address: n.title, asset: "", photoId: null, status: "new", note: "", source: "2026 SID audit", contact: { name: "", email: "", phone: "" } }, { onlyIfNew: true });
  }
  await meta.set("seed-audit-v1", new Date().toISOString());
  return true;
}

const CATEGORIES = [
  "Trash overflow", "Illegal dumping", "Street light out", "Lamp post damaged",
  "Camera damaged", "Graffiti", "Planter / beautification", "Neglected property",
  "Sidewalk hazard", "Other",
];
const STATUSES = ["new", "acknowledged", "in progress", "resolved", "referred to city"];

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

const clip = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");

function isAdmin(req) {
  const key = process.env.ADMIN_KEY;
  return !!key && (req.headers.get("x-admin-key") || "").trim().toLowerCase() === key.trim().toLowerCase();
}

function publicView(r) {
  const { contact, ...rest } = r;
  return rest;
}

// The Dec 2025 walk-through audit is history now: close those reports so they stop counting as open.
async function closeOldAuditOnce(reports, all) {
  const meta = getStore("meta");
  if (await meta.get("close-audit-v1")) return false;
  const now = new Date().toISOString();
  for (const r of all) {
    if (r.source !== "2026 SID audit" || r.status === "resolved") continue;
    r.status = "resolved"; r.updatedAt = now;
    r.note = ((r.note ? r.note + " " : "") + "From the December 2025 walk-through audit. Closed Dec 3 2026 as likely fixed; report it again if it's still out.").slice(0, 500);
    await reports.setJSON(r.id, r);
  }
  await meta.set("close-audit-v1", now);
  return true;
}

export default async (req, context) => {
  const reports = getStore("reports");
  const photos = getStore("photos");
  const id = context.params?.id;

  if (req.method === "GET") {
    const { blobs } = await reports.list();
    let all = (await Promise.all(blobs.map((b) => reports.get(b.key, { type: "json" })))).filter(Boolean);
    if (await auditOnce(reports, all)) {
      const again = await reports.list();
      all = (await Promise.all(again.blobs.map((b) => reports.get(b.key, { type: "json" })))).filter(Boolean);
    }
    await closeOldAuditOnce(reports, all);
    all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const admin = isAdmin(req);
    return json(admin ? all : all.map(publicView));
  }

  if (req.method === "POST" && !id) {
    let body;
    try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
    if (body.website) return json({ ok: true }); // honeypot: bots fill hidden field

    const lat = Number(body.lat), lng = Number(body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return json({ error: "Pick a spot on the map" }, 400);
    if (Math.abs(lat - 40.725) > 0.03 || Math.abs(lng + 74.066) > 0.03)
      return json({ error: "That spot is outside the McGinley Square area" }, 400);
    const category = CATEGORIES.includes(body.category) ? body.category : "Other";
    const description = clip(body.description, 1000);
    if (!description && !body.photo) return json({ error: "Add a description or a photo" }, 400);

    // Staff imports use a fixed key so running an import twice can't create duplicates.
    const admin = isAdmin(req);
    const importKey = admin && typeof body.importKey === "string" ? body.importKey.replace(/[^a-z0-9-]/gi, "").slice(0, 60) : "";
    if (importKey && (await reports.get(importKey))) return json({ ok: true, skipped: true });
    const rid = importKey || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    let photoId = null;
    if (typeof body.photo === "string" && body.photo.startsWith("data:image/jpeg;base64,")) {
      const buf = Buffer.from(body.photo.split(",")[1], "base64");
      if (buf.length > 2_500_000) return json({ error: "Photo too large" }, 413);
      photoId = rid;
      await photos.set(photoId, buf, { metadata: { type: "image/jpeg" } });
    }

    const report = {
      id: rid,
      createdAt: new Date().toISOString(),
      lat: Math.round(lat * 1e6) / 1e6,
      lng: Math.round(lng * 1e6) / 1e6,
      category,
      description,
      asset: clip(body.asset, 120),
      address: clip(body.address, 160),
      photoId,
      status: "new",
      note: "",
      source: admin ? clip(body.source, 60) : "",
      contact: {
        name: clip(body.name, 80),
        email: clip(body.email, 120),
        phone: clip(body.phone, 40),
      },
    };
    await reports.setJSON(rid, report);
    return json(publicView(report), 201);
  }

  if (req.method === "PATCH" && id) {
    if (!isAdmin(req)) return json({ error: "Not authorized" }, 401);
    const r = await reports.get(id, { type: "json" });
    if (!r) return json({ error: "Not found" }, 404);
    const body = await req.json().catch(() => ({}));
    if (STATUSES.includes(body.status)) r.status = body.status;
    if (typeof body.note === "string") r.note = clip(body.note, 500);
    if (typeof body.source === "string") r.source = clip(body.source, 60);
    r.updatedAt = new Date().toISOString();
    await reports.setJSON(id, r);
    return json(r);
  }

  if (req.method === "DELETE" && id) {
    if (!isAdmin(req)) return json({ error: "Not authorized" }, 401);
    await reports.delete(id);
    await photos.delete(id);
    return json({ ok: true });
  }

  return json({ error: "Method not allowed" }, 405);
};

export const config = { path: ["/api/reports", "/api/reports/:id"] };
