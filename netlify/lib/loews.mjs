import { getStore } from "@netlify/blobs";

// Loew's Jersey Theatre schedule, pulled from the Ticketmaster Discovery API.
// Needs TICKETMASTER_KEY (free "Consumer Key" from developer.ticketmaster.com) in Netlify env vars.
// Optional LOEWS_VENUE_ID (comma-separated) skips the venue lookup.
// Runs daily from functions/loews-sync.mjs; staff can force it at /api/loews-sync with the admin key.

const API = "https://app.ticketmaster.com/discovery/v2";
const STORE = "loews";
const KEY = "events";
const VENUE = "Loew's Jersey Theatre";
const ADDRESS = "54 Journal Square";

// Ticketmaster lists add-ons as their own "events". Keep only shows.
const JUNK = /\b(parking|vip|upgrade|package|suite|lounge access|gift card|merch|souvenir|meet ?& ?greet|early entry|club access|hospitality|voucher)\b/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function tm(path, params, key, fetchFn) {
  const u = new URL(API + path);
  for (const [k, v] of Object.entries({ ...params, apikey: key })) if (v !== undefined && v !== "") u.searchParams.set(k, v);
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetchFn(u);
    if (r.status === 429) { await sleep(1200 * (attempt + 1)); continue; } // 5 calls/sec cap
    if (!r.ok) throw new Error(`Ticketmaster ${path} ${r.status}`);
    return r.json();
  }
  throw new Error(`Ticketmaster ${path} rate limited`);
}

export async function findVenueIds(key, fetchFn = fetch) {
  const fixed = (process.env.LOEWS_VENUE_ID || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (fixed.length) return fixed;
  const ids = new Set();
  for (const keyword of ["Loew's Jersey", "Loews Jersey", "Landmark Loews"]) {
    const j = await tm("/venues.json", { keyword, stateCode: "NJ", countryCode: "US", size: 20 }, key, fetchFn);
    for (const v of j?._embedded?.venues || []) {
      const name = (v.name || "").toLowerCase(), city = (v.city?.name || "").toLowerCase();
      if (/loew/.test(name) && city.includes("jersey city")) ids.add(v.id);
    }
    await sleep(250);
  }
  return [...ids];
}

const genreOf = (ev) => {
  const c = ev.classifications?.[0] || {};
  const g = [c.genre?.name, c.segment?.name].find((x) => x && !/^undefined$|^other$|^miscellaneous$/i.test(x));
  return g || "";
};

function blurbFor(ev) {
  const g = genreOf(ev).toLowerCase();
  const what = /comedy/.test(g) ? "Comedy" : /theat|musical|dance|ballet|opera|classical/.test(g) ? "On stage"
    : /film|movie/.test(g) ? "On the big screen" : /family|children/.test(g) ? "Family show"
    : /sport|wrestl|boxing|mma/.test(g) ? "Live" : "Live";
  return `${what} at the Loew's, a 12-minute walk. Dinner at Café Alyce before, a nightcap at The Wanderer after.`;
}

// Ticketmaster event -> calendar entry in the same shape as DATED in events-data.mjs.
export function toEntry(ev) {
  const s = ev.dates?.start || {};
  if (!s.localDate || s.dateTBA || s.dateTBD) return null;
  const status = ev.dates?.status?.code || "";
  if (/cancel|offsale/i.test(status)) return null;
  const name = (ev.name || "").replace(/\s+/g, " ").trim();
  if (!name || JUNK.test(name)) return null;
  const start = s.timeTBA || s.noSpecificTime || !s.localTime ? "" : s.localTime.slice(0, 5);
  const moved = /postpon|reschedul/i.test(status);
  return {
    id: "tm-" + ev.id,
    short: name.length > 26 ? name.slice(0, 24).replace(/[\s:,-]+\S*$/, "") + "…" : name,
    date: s.localDate, start, end: "",
    title: name, venue: VENUE, address: ADDRESS, kind: "show", walk: true,
    blurb: moved ? "Postponed or rescheduled. Check the ticket page for the new date." : blurbFor(ev),
    link: ev.url || "", source: "ticketmaster",
  };
}

export async function fetchLoews(key, fetchFn = fetch, now = new Date()) {
  const venueIds = await findVenueIds(key, fetchFn);
  if (!venueIds.length) throw new Error("Loew's venue not found on Ticketmaster");
  const startDateTime = new Date(now.getTime() - 86400000).toISOString().slice(0, 19) + "Z";
  const out = [];
  for (let page = 0; page < 10; page++) {
    const j = await tm("/events.json", { venueId: venueIds.join(","), startDateTime, sort: "date,asc", size: 100, page }, key, fetchFn);
    for (const ev of j?._embedded?.events || []) { const e = toEntry(ev); if (e) out.push(e); }
    if (page + 1 >= (j?.page?.totalPages || 0)) break;
    await sleep(250);
  }
  // One row per show: Ticketmaster can list several ticket types under the same name and time.
  const seen = new Set();
  return { venueIds, events: out.filter((e) => { const k = e.date + e.start + e.title.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }) };
}

export async function syncLoews({ fetchFn = fetch } = {}) {
  const key = process.env.TICKETMASTER_KEY;
  if (!key) return { ok: false, error: "TICKETMASTER_KEY is not set" };
  const { venueIds, events } = await fetchLoews(key, fetchFn);
  const store = getStore(STORE);
  // Don't wipe a good list with an empty one if Ticketmaster has a bad day.
  if (!events.length) {
    const prev = await store.get(KEY, { type: "json" }).catch(() => null);
    if (prev?.events?.length) return { ok: true, kept: prev.events.length, note: "Ticketmaster returned nothing; kept the last list" };
  }
  await store.setJSON(KEY, { syncedAt: new Date().toISOString(), venueIds, events });
  return { ok: true, count: events.length, venueIds };
}

export async function readLoews() {
  try { const j = await getStore(STORE).get(KEY, { type: "json" }); return j?.events || []; } catch { return []; }
}

// Hand-entered DATED rows win: drop a Ticketmaster row when a hand row has the Loew's, same date and same start (or no start).
export function mergeLoews(dated, pulled) {
  const hand = dated.filter((e) => e.venue === VENUE);
  return pulled.filter((p) => !hand.some((h) => h.date === p.date && (!h.start || !p.start || h.start === p.start)));
}
