// Lets the Report Desk confirm the staff key works. Reveals nothing about the key itself.
export default async (req) => {
  const key = process.env.ADMIN_KEY || "";
  const raw = req.headers.get("x-admin-key") || "";
  const given = raw.trim().toLowerCase();
  const accepted = !!key && given === key.trim().toLowerCase();
  console.log(`desk key check: accepted=${accepted} typedChars=${raw.length} trimmedChars=${given.length} hasSpaces=${/\s/.test(given)} hasQuotesOrBackticks=${/[`'"]/.test(given)}`);
  return new Response(JSON.stringify({ configured: !!key, accepted: !!key && given === key.trim().toLowerCase() }),
    { headers: { "content-type": "application/json", "cache-control": "no-store" } });
};
export const config = { path: "/api/auth" };
