// Lets the Report Desk confirm the staff key works. Reveals nothing about the key itself.
export default async (req) => {
  const key = process.env.ADMIN_KEY || "";
  const given = (req.headers.get("x-admin-key") || "").trim().toLowerCase();
  return new Response(JSON.stringify({ configured: !!key, accepted: !!key && given === key.trim().toLowerCase() }),
    { headers: { "content-type": "application/json", "cache-control": "no-store" } });
};
export const config = { path: "/api/auth" };
