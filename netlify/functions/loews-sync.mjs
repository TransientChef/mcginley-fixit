import { syncLoews } from "../lib/loews.mjs";

// Daily pull of the Loew's Jersey Theatre schedule from Ticketmaster (runs 10:00 UTC, 5am Eastern).
export default async () => {
  try { const r = await syncLoews(); console.log("loews-sync", JSON.stringify(r)); }
  catch (err) { console.error("loews-sync failed", err.message); }
};

export const config = { schedule: "0 10 * * *" };
