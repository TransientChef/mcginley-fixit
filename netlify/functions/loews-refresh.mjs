import { syncLoews, readLoews } from "../lib/loews.mjs";

// GET: what's stored. POST with the staff key: pull from Ticketmaster right now.
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const isAdmin = (req) => !!process.env.ADMIN_KEY && (req.headers.get("x-admin-key") || "").trim().toLowerCase() === process.env.ADMIN_KEY.trim().toLowerCase();

export default async (req) => {
  if (req.method === "GET") return json(await readLoews());
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  if (!isAdmin(req)) return json({ error: "staff key required" }, 401);
  try { return json(await syncLoews()); } catch (err) { return json({ ok: false, error: err.message }, 502); }
};

export const config = { path: "/api/loews-sync" };
