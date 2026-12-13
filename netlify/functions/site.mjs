import { getStore } from "@netlify/blobs";
import NEEDS from "../../public/data/needs.json";
import NIGHT from "../seed/nightmap.json";
import { linksOnce } from "../lib/links.mjs";
import { fixupsOnce } from "../lib/fixups.mjs";
import { RECURRING, DATED, KINDS, VENUE_SITES } from "../lib/events-data.mjs";
import { readLoews, mergeLoews } from "../lib/loews.mjs";
import { PROJECTS, CHECKED } from "../lib/projects-data.mjs";
import PHOTO_SPOTS from "../../public/data/photo-spots.json";

// Server-rendered public site: real HTML for people and for search engines, built from live data.
// Pages: /  /events  /living-here  /12-minutes  /photo-spots  /directory  /business/:slug  /open-a-business  /space/:slug  /sitemap.xml  /robots.txt

const CAT_ORDER = ["Food", "Café & bakery", "Bar & nightlife", "Grocery & market", "Shopping", "Health & beauty", "Fitness", "Services", "Community", "Other"];
const CAT_COLOR = { "Food": "#c2410c", "Café & bakery": "#92400e", "Bar & nightlife": "#6d28d9", "Shopping": "#be185d", "Grocery & market": "#15803d", "Services": "#0369a1", "Health & beauty": "#db2777", "Fitness": "#0f766e", "Community": "#4d7c0f", "Other": "#475569" };
const SYM = {
  "Food": '<path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v8M9 3v8M16 3c-2 2-2 6 0 8v10"/>',
  "Café & bakery": '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 11h2a2 2 0 0 1 0 4h-2M8 3v3M12 3v3"/>',
  "Bar & nightlife": '<path d="M5 4h14l-7 8zM12 12v8M8 20h8"/>',
  "Shopping": '<path d="M6 8h12l-1 12H7zM9 8a3 3 0 0 1 6 0"/>',
  "Grocery & market": '<path d="M3 4h3l2 11h10l2-8H7M9 20h.01M17 20h.01"/>',
  "Services": '<path d="M14 6a4 4 0 0 0-5 5l-5 5 3 3 5-5a4 4 0 0 0 5-5l-2 2-2-1-1-2z"/>',
  "Health & beauty": '<path d="M6 6l12 12M6 18L18 6"/><circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/>',
  "Fitness": '<path d="M3 10v4M6 8v8M18 8v8M21 10v4M6 12h12"/>',
  "Community": '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.5-7 10-7 10z"/>',
  "Other": '<circle cx="12" cy="12" r="3"/>',
};
const sym = (c, size = 26) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SYM[c] || SYM.Other}</svg>`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slugify = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "place";
const httpsOnly = (u) => (/^https:\/\//i.test(u || "") ? u : "");
const catSlug = (c) => slugify(c);
const gmaps = (b) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${b.name}, ${b.address && !/^mcginley square$/i.test(b.address) ? b.address : "McGinley Square"}, Jersey City, NJ`);
// Every listing leads somewhere real: own website, online ordering, and Google Maps (which shows a site when one exists).
const outLinks = (b) => { const w = httpsOnly(b.website), o = httpsOnly(b.order);
  return `<span class="out">${w ? `<a href="${esc(w)}" rel="noopener">Website</a>` : ""}${o ? `<a href="${esc(o)}" rel="noopener">Order online</a>` : ""}<a href="${esc(gmaps(b))}" rel="noopener">${w ? "Map" : "Map, hours &amp; phone"}</a></span>`; };
// Display names only; stored category values stay the same.
const LABEL = { "Food": "Restaurants", "Grocery & market": "Markets & bodegas", "Community": "Schools, kids & community" };
const lab = (c) => LABEL[c] || c;
const GROUPS = [
  { name: "Eat & drink", cats: ["Food", "Café & bakery", "Bar & nightlife"] },
  { name: "Markets, shops & services", cats: ["Grocery & market", "Shopping", "Health & beauty", "Fitness", "Services", "Community", "Other"] },
];
// One page per search people actually type: "restaurants in McGinley Square", "bars in McGinley Square"...
const CAT_PAGES = [
  { path: "restaurants", cat: "Food", h1: "Restaurants in McGinley Square", noun: "restaurants and places to eat" },
  { path: "bars", cat: "Bar & nightlife", h1: "Bars in McGinley Square", noun: "bars and pubs" },
  { path: "coffee-and-bakeries", cat: "Café & bakery", h1: "Coffee and bakeries in McGinley Square", noun: "coffee shops and bakeries" },
  { path: "grocery-stores", cat: "Grocery & market", h1: "Markets and bodegas in McGinley Square", noun: "markets, bodegas, delis and liquor stores" },
  { path: "shopping", cat: "Shopping", h1: "Shopping in McGinley Square", noun: "shops" },
  { path: "barbers-and-salons", cat: "Health & beauty", h1: "Barbers, salons, doctors and dentists in McGinley Square", noun: "barbers, salons, pharmacies, doctors and dentists" },
  { path: "gyms", cat: "Fitness", h1: "Gyms in McGinley Square", noun: "gyms and fitness studios" },
  { path: "schools-and-community", cat: "Community", h1: "Schools, childcare and churches in McGinley Square", noun: "schools, day cares, churches and community groups" },
  { path: "services", cat: "Services", h1: "Banks and services in McGinley Square", noun: "banks, laundromats, tax and insurance offices, phone stores and other services" },
];
// Extra search words so people find places by what they sell, not only by name ("donuts" finds Dunkin').
const CAT_TERMS = { "Food": "restaurant food eat lunch dinner takeout delivery", "Café & bakery": "coffee cafe espresso bakery pastry dessert sweets",
  "Bar & nightlife": "bar drinks beer cocktails pub nightlife happy hour", "Grocery & market": "grocery groceries market bodega deli liquor wine beer snacks",
  "Health & beauty": "beauty health", "Fitness": "gym fitness workout training", "Community": "community", "Services": "services", "Shopping": "shop store" };
const HINTS = [
  [/dunkin|donut/, "donuts doughnuts coffee breakfast"], [/bagel/, "bagels breakfast coffee"],
  [/pizza|pizzeria|neapolitan/, "pizza slice pie"], [/subway|\bsub\b|hero|sandwich|banh mi|mordi|venti|deli/, "sandwiches subs heroes"],
  [/wing|chicken|goldy/, "chicken wings"], [/marty|chop shop|grill|burger/, "burgers"],
  [/hunan|peking|wang wang|chinese/, "chinese"], [/guac|mariachi|brujeria|mexican|taco/, "mexican tacos burritos"],
  [/dominican|honduran|latin|copaneco|sazon|las americas|809/, "latin spanish dominican"], [/greek|tros/, "greek gyro"], [/cajun|krewe/, "cajun creole"],
  [/italian|ita /, "italian pasta"], [/gelato|honeybees|cake|cookie|sweets|incontro/, "dessert sweets ice cream gelato"], [/incontro|snapdragon|crema|clo coffee|root & nectar|social|work/, "coffee hang out work laptop wifi"],
  [/laundromat|dry clean/, "laundry laundromat"], [/pharmac|drugs|\brx\b|meds/, "pharmacy drugstore prescriptions"],
  [/barber/, "barber haircut"], [/salon|hair|braid/, "hair salon"], [/nail/, "nails manicure pedicure"],
  [/dent/, "dentist teeth"], [/\bmd\b|dr\.|medical|clinic|health/, "doctor clinic"], [/church/, "church"], [/billiard|cues/, "pool billiards ping pong byob things to do"], [/xena|dispensar/, "weed cannabis dispensary lounge 420"], [/moore|jazz/, "jazz live music"], [/gallery|smush/, "art gallery events things to do"], [/lee sims|chocolate/, "chocolate candy gifts dessert"],
  [/school|academy|montessori|prep|tutor|kids/, "school kids childcare"], [/bank/, "bank atm"], [/tax/, "tax accountant"],
];
const fold = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
const searchText = (b, c) => { const base = fold([b.name, c, lab(c), b.blurb, b.address].join(" "));
  return [base, CAT_TERMS[c] || "", ...HINTS.filter(([r]) => r.test(base)).map(([, t]) => t)].join(" "); };
const catPath = (c) => { const x = CAT_PAGES.find((p) => p.cat === c); return x ? "/" + x.path : "/directory#" + catSlug(c); };

async function loadData() {
  try { await linksOnce(); } catch {}
  const places = getStore("places"), reports = getStore("reports");
  try { await fixupsOnce(places); } catch {}
  const [{ blobs: pb }, { blobs: rb }] = await Promise.all([places.list(), reports.list()]);
  const all = (await Promise.all(pb.map((b) => places.get(b.key, { type: "json" })))).filter(Boolean);
  const reps = (await Promise.all(rb.map((b) => reports.get(b.key, { type: "json" })))).filter(Boolean);
  // Businesses: active only; give each a stable, unique slug.
  const seen = new Map();
  const businesses = all.filter((p) => p.kind === "business" && p.status === "active" && p.name)
    .sort((a, b) => a.name.localeCompare(b.name))
    .filter((p) => { const k = p.name.toLowerCase() + "|" + (p.address || "").toLowerCase(); if (seen.has(k)) return false; seen.set(k, 1); return true; });
  const used = new Set();
  for (const b of businesses) { let s = slugify(b.name); if (used.has(s)) s = s + "-" + slugify(b.address || b.id).slice(0, 20); used.add(s); b.slug = s; }
  const spaces = all.filter((p) => p.kind === "vacancy" && p.listed && p.status !== "filled").map((p) => ({ ...p, slug: slugify(p.address || p.id), landlord: undefined, outreach: undefined }));
  const openReports = reps.filter((r) => r.status !== "resolved");
  return { businesses, spaces, openReports };
}

// "1,836-3,701 (2 spaces)" -> "1,836-3,701 sq ft (2 spaces)"; "Contact for size" stays as written.
const sqftText = (v) => { const m = String(v || "").match(/^([\d,]+(?:\s*(?:-|to|and)\s*[\d,]+)?)(.*)$/); return m ? m[1] + " sq ft" + m[2] : String(v || ""); };
const fitsFor = (space) => NEEDS.filter((n) => n.space && space.address && n.space.toLowerCase() === space.address.toLowerCase()).map((n) => n.type);

// ---------- Layout ----------
function page({ url, path, title, description, body, jsonld, noindex }) {
  const canonical = url + path;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">${noindex ? '<meta name="robots" content="noindex">' : ""}
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(canonical)}"><meta property="og:site_name" content="McGinley Square, Jersey City">
<meta name="theme-color" content="#0b5d3b">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Overpass:wght@600;800;900&family=Public+Sans:wght@400;500;700&display=swap" rel="stylesheet">
<style>${CSS}</style>
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, "\\u003c")}</script>` : ""}
</head><body>
<script>if(/^#(spaces|staff)$/.test(location.hash))location.replace("/map"+location.hash)</script>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap topin">
  <a class="brand" href="/"><span class="blade">McGinley Sq</span></a>
  <nav aria-label="Main"><a href="/directory">Eat &amp; shop</a><a href="/events">Events</a><a href="/living-here">Living here</a><a href="/12-minutes">12 min to JSQ</a><a href="/history">History</a><a href="/open-a-business">Open a business</a><a href="/map">Map</a><a class="report" href="/map">Report a problem</a></nav>
</div></header>
<main id="main">${body}</main>
<footer class="foot"><div class="wrap">
  <p class="fbrand">McGinley Square, Jersey City, New Jersey</p>
  <p>An independent neighborhood guide, built and run by people who live and work here. Not affiliated with the McGinley Square Special Improvement District or the City of Jersey City.</p>
  <p class="fl"><a href="/directory">Eat &amp; shop</a><a href="/events">Events</a><a href="/living-here">Living here</a><a href="/12-minutes">12 minutes to Journal Square</a><a href="/whats-being-built">What's being built</a><a href="/photo-spots">Photo spots</a><a href="/history">History</a><a href="/open-a-business">Open a business</a><a href="/map">Map</a><a href="/map">Report a problem</a></p>
  <p class="fine">Some business listings come from OpenStreetMap contributors (ODbL). Own a business here? <a href="/map">Add or fix your listing on the map</a>.</p>
</div></footer>
</body></html>`;
}

const CSS = `
:root{--green:#0b5d3b;--green-d:#084a2f;--brick:#8a2b1d;--sign:#ffcd2e;--ink:#1b1d1f;--grey:#5d646b;--line:#dfe3e1;--paper:#fff;--wash:#f2f5f3}
*{box-sizing:border-box;min-width:0}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.6 "Public Sans",system-ui,sans-serif;overflow-x:clip}
a{color:var(--green)}a:hover{color:var(--green-d)}
:focus-visible{outline:3px solid var(--sign);outline-offset:2px}
.skip{position:absolute;left:-9999px}.skip:focus{left:12px;top:12px;background:var(--ink);color:#fff;padding:8px 12px;z-index:9}
.wrap{max-width:1120px;margin:0 auto;padding:0 max(20px,4vw)}
h1,h2,h3{font-family:Overpass,"Public Sans",sans-serif;line-height:1.05;letter-spacing:-.01em;margin:0}
h1{font-size:clamp(44px,7vw,88px);font-weight:900}
h2{font-size:clamp(30px,4vw,44px);font-weight:900;margin-bottom:10px}
h3{font-size:22px;font-weight:800}
p{max-width:68ch;margin:0 0 14px}
.lede{font-size:clamp(19px,2.2vw,23px);color:var(--grey);max-width:40ch}
.top{background:var(--green);color:#fff;position:sticky;top:0;z-index:5}
.topin{display:flex;align-items:center;gap:20px;min-height:64px;flex-wrap:wrap;padding-block:8px}
.brand{text-decoration:none}
.blade{display:inline-block;background:var(--green);color:#fff;border:2px solid #fff;border-radius:5px;padding:4px 12px 2px;font:900 22px/1.1 Overpass,sans-serif}
nav{display:flex;gap:6px 16px;flex-wrap:wrap;margin-left:auto;align-items:center}
@media(min-width:1100px){.topin{flex-wrap:nowrap}nav{flex-wrap:nowrap;white-space:nowrap}}
@media(max-width:1099px){nav a{font-size:14px}}
nav a{color:#fff;text-decoration:none;font-weight:700;font-size:15px}
nav a:hover{color:var(--sign)}
nav .report{background:var(--sign);color:var(--ink);padding:8px 14px;border-radius:5px}
nav .report:hover{color:var(--ink);background:#ffe07a}
.btn{display:inline-block;font:800 17px/1 Overpass,sans-serif;padding:15px 20px 13px;border-radius:6px;text-decoration:none;border:2px solid var(--ink)}
.btn.pri{background:var(--ink);color:#fff}.btn.pri:hover{background:#000;color:#fff}
.btn.sec{background:#fff;color:var(--ink)}.btn.sec:hover{background:var(--wash);color:var(--ink)}
.btns{display:flex;gap:12px;flex-wrap:wrap;margin-top:26px}
/* Hero: the crossroads */
.hero{background:var(--wash);border-bottom:1px solid var(--line)}
.heroin{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:40px;align-items:center;padding-block:clamp(36px,6vw,84px)}
.heroin h1{color:var(--ink)}
.crossing{width:100%;max-width:470px;justify-self:center}
.crossing .b1{transform-origin:236px 118px;animation:swing 1.1s cubic-bezier(.2,.9,.2,1) both}
.crossing .b2{transform-origin:236px 222px;animation:swing2 1.1s .12s cubic-bezier(.2,.9,.2,1) both}
@keyframes swing{from{transform:rotate(-9deg);opacity:0}to{transform:none;opacity:1}}
@keyframes swing2{from{transform:rotate(7deg);opacity:0}to{transform:none;opacity:1}}
@media (prefers-reduced-motion:reduce){.crossing .b1,.crossing .b2{animation:none}}
.facts{display:flex;gap:28px;flex-wrap:wrap;margin-top:30px;color:var(--grey);font-size:15px}
.facts b{display:block;font:900 30px/1 Overpass,sans-serif;color:var(--ink)}
/* Sections */
.band{padding-block:clamp(44px,6vw,80px)}
.band+.band{border-top:1px solid var(--line)}
.head{display:flex;justify-content:space-between;align-items:end;gap:16px;flex-wrap:wrap;margin-bottom:22px}
.head p{margin:0;color:var(--grey)}
.cats{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}
.cat{display:flex;align-items:center;gap:12px;padding:14px 16px;border:1px solid var(--line);border-radius:8px;text-decoration:none;color:var(--ink);background:#fff}
.cat:hover{border-color:var(--ink);color:var(--ink)}
.dot{width:14px;height:14px;border-radius:50%;flex:none}
.cat b{font-weight:700}.cat span.n{margin-left:auto;color:var(--grey);font-variant-numeric:tabular-nums}
/* Lease: the yellow sign */
.lease{background:var(--sign)}
.lease h2{color:var(--ink)}
.spaces{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px}
.space{background:#fff;border:2px solid var(--ink);border-radius:8px;padding:18px;text-decoration:none;color:var(--ink);display:block}
.space:hover{color:var(--ink);box-shadow:4px 4px 0 var(--ink)}
.space h3{font-size:20px;margin-bottom:6px}.space .m{color:var(--grey);font-size:15px}.space .fit{margin-top:8px;font-size:15px}
.needs{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:4px 28px;margin-top:26px;padding:0;list-style:none}
.needs li{padding:10px 0;border-top:1px solid rgba(0,0,0,.2)}.needs b{display:block}.needs span{font-size:15px}
/* Report */
.fix{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:36px;align-items:center}
.counts{display:flex;gap:30px;flex-wrap:wrap}
.counts b{display:block;font:900 54px/1 Overpass,sans-serif;color:var(--brick)}
.counts span{color:var(--grey);font-size:15px}
/* About */
.about{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px 40px}
.about p{font-size:17px}
.src{font-size:14px;color:var(--grey)}
/* Directory */
.search{width:100%;max-width:480px;font:inherit;padding:12px 14px;border:2px solid var(--ink);border-radius:6px;margin:8px 0 6px}
.dgroup{margin-top:34px}.dgroup h2{font-size:28px;display:flex;align-items:center;gap:10px;scroll-margin-top:90px}
.dlist{list-style:none;padding:0;margin:10px 0 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:0 28px}
.dlist li{border-top:1px solid var(--line);padding:11px 0}
.dlist a{font-weight:700;text-decoration:none;color:var(--ink)}.dlist a:hover{color:var(--green)}
.dlist .m{color:var(--grey);font-size:15px}
/* Detail pages */
.detail{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:36px;padding-block:clamp(36px,5vw,64px)}
.crumb{font-size:15px;color:var(--grey);margin-bottom:14px}.crumb a{color:var(--grey)}
.tag{display:inline-flex;align-items:center;gap:8px;font-weight:700;font-size:15px;margin:12px 0 18px}
.card{border:1px solid var(--line);border-radius:8px;padding:20px;background:var(--wash)}
.card dl{margin:0}.card dt{font-size:14px;color:var(--grey);margin-top:12px}.card dt:first-child{margin-top:0}.card dd{margin:2px 0 0;font-weight:600}
.form label{display:block;font-weight:700;font-size:15px;margin:12px 0 4px}
.form input,.form textarea{width:100%;font:inherit;font-size:16px;padding:10px 12px;border:1px solid #b9c0bc;border-radius:6px}
.form button{margin-top:14px;cursor:pointer}
.ok{font-weight:700;color:var(--green)}.err{font-weight:700;color:var(--brick)}
.hp{position:absolute;left:-9999px}
/* Footer */
.foot{background:var(--ink);color:#d8dcda;padding-block:44px;font-size:15px}
.foot a{color:#fff}.fbrand{font:900 22px Overpass,sans-serif;color:#fff}
.fl{display:flex;gap:18px;flex-wrap:wrap}.fine{color:#9aa29e;font-size:14px}
/* 2026 pass */
.top{background:rgba(6,42,28,.82);backdrop-filter:saturate(1.4) blur(10px);-webkit-backdrop-filter:saturate(1.4) blur(10px);border-bottom:1px solid rgba(255,255,255,.08)}
.hero{position:relative;background:#062a1c;color:#fff;overflow:hidden;border:0}
.hero{background:radial-gradient(ellipse at 75% 45%,#0d4a31 0%,#062a1c 60%)}
.heroin{display:grid!important;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:clamp(24px,4vw,64px);align-items:center}
.nightfig{margin:0;align-self:stretch;display:flex;flex-direction:column;justify-content:center}
.nightfig .night{width:118%;margin-left:-6%;height:auto;max-height:78vh}
.nightfig figcaption{font-size:14px;color:#8fb09f;text-align:right;margin-top:6px}
.heroin{position:relative;z-index:1;padding-block:clamp(96px,14vh,150px) clamp(40px,7vh,72px)}
.hero h1{color:#fff;font-size:clamp(60px,8.4vw,128px);line-height:.86;letter-spacing:-.035em}
.where{font:800 16px/1 Overpass,sans-serif;color:var(--sign);margin:0 0 18px}
.hero .lede{color:#c9d8cf;margin-top:24px;max-width:34ch}
.night .bound polyline{fill:none;stroke:rgba(255,255,255,.38);stroke-width:4;stroke-dasharray:10 12}
.night .halo circle{fill:#ffc23a;opacity:1}
.night .lamp circle{fill:#fffbe8;r:5}
.night circle{animation:on .7s ease-out both}
@keyframes on{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion:reduce){.night circle{animation:none}}
.btn.sign{background:var(--sign);color:var(--ink);border-color:var(--sign)}.btn.sign:hover{background:#ffe07a;color:var(--ink)}
.btn.ghost{background:transparent;color:#fff;border-color:rgba(255,255,255,.55)}.btn.ghost:hover{border-color:#fff;color:#fff}
.hero .facts{color:#9fb7aa;gap:clamp(16px,2.6vw,36px);flex-wrap:nowrap;margin-top:44px;border-top:1px solid rgba(255,255,255,.14);padding-top:22px}
.hero .facts b{color:#fff;font-size:clamp(26px,2.8vw,38px)}
.hero .facts div,.hero .facts a{font-size:14px;white-space:nowrap}
.facts a{color:inherit;text-decoration:none;display:block;padding:4px 0;min-height:44px}.facts a:hover b,.facts a:focus-visible b{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:5px}.facts a::after{content:"";}
@media(max-width:520px){.hero .facts{flex-wrap:wrap}}
h2{font-size:clamp(36px,5vw,60px);letter-spacing:-.025em}
.cats{grid-template-columns:repeat(auto-fill,minmax(min(100%,230px),1fr));gap:14px}
.cat{display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto;gap:4px 14px;align-items:center;padding:22px;border:0;border-radius:14px;background:color-mix(in srgb,var(--c) 9%,#fff);transition:transform .15s,background .15s}
.cat:hover{background:color-mix(in srgb,var(--c) 16%,#fff);transform:translateY(-2px)}
.cat .ic{grid-row:1/3;width:54px;height:54px;border-radius:50%;display:grid;place-items:center;background:var(--c);color:#fff}
.cat .n{font:900 34px/1 Overpass,sans-serif;color:var(--c);margin:0}
.cat b{font-size:16px}
.lease h2{font-size:clamp(40px,6vw,76px)}
.space{border-radius:12px;padding:22px}
.fixband{background:#2a0f0a;color:#f1dcd6}
.fixband h2{color:#fff}.fixband p{color:#e2c3ba}
.fixband .counts b{color:#ffcd2e;font-size:clamp(56px,7vw,88px)}.fixband .counts span{color:#e2c3ba}
.fixband .btn.pri{background:var(--sign);color:var(--ink);border-color:var(--sign)}
.about p:first-child{font-size:clamp(20px,2.2vw,24px);line-height:1.45;color:var(--ink)}
@media(max-width:900px){.heroin{grid-template-columns:minmax(0,1fr)!important;padding-top:36px}.nightfig{order:-1}.nightfig .night{max-height:42vh}.nightfig figcaption{text-align:left}.hero .facts{gap:18px 28px}}

.dlist .bn{font-weight:700}
.out{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:6px;font-size:14px}.out a{font-weight:600;color:var(--green)}
/* history + groups */
.ghead{font:900 clamp(22px,2.4vw,28px)/1.1 Overpass,sans-serif;color:var(--ink);margin:34px 0 14px}
.cats.big .cat{padding:28px 24px}.cats.big .cat .n{font-size:42px}
.dsh{font-size:clamp(30px,4vw,44px);margin-top:48px;padding-bottom:10px;border-bottom:4px solid var(--sign)}
.dgroup h3{font-size:24px;display:flex;align-items:center;gap:10px;scroll-margin-top:90px;margin:0 0 6px}
.dgroup .cnt{font:800 16px Overpass,sans-serif;color:var(--grey)}
.hhero{background:var(--green-d);color:#fff;padding:clamp(44px,7vw,90px) 0 clamp(36px,5vw,60px)}
.hhero h1{color:#fff;font-size:clamp(44px,8vw,96px);line-height:.95;max-width:12ch;margin:0 0 26px}
.hhero .lede{color:#e3efe8;max-width:46ch}.hhero .crumb a{color:var(--sign)}
.tl{list-style:none;padding:0;margin:clamp(30px,5vw,60px) 0;position:relative}
.tl:before{content:"";position:absolute;left:calc(9rem + 18px);top:8px;bottom:8px;width:3px;background:var(--line)}
.era{display:grid;grid-template-columns:9rem minmax(0,1fr);gap:36px;padding:0 0 clamp(34px,4vw,54px);position:relative}
.era:before{content:"";position:absolute;left:calc(9rem + 12px);top:10px;width:15px;height:15px;border-radius:50%;background:var(--sign);border:3px solid var(--green-d)}
.yr{font:900 clamp(26px,3vw,38px)/1 Overpass,sans-serif;color:var(--green);text-align:right;padding-top:4px}
.ebody{max-width:68ch}.ebody h2{font-size:clamp(24px,2.6vw,32px);margin:0 0 10px}.ebody p{font-size:17px;line-height:1.65}
.hfig{margin:18px 0 6px;display:none}.hfig.on{display:block}
.hfig img{width:auto;max-width:100%;height:auto;max-height:520px;border-radius:6px;display:block;filter:sepia(.12)}
.hfig figcaption{font-size:14px;color:var(--grey);margin-top:8px}.hfig .cred a{color:var(--grey)}
.hsrc{border-top:4px solid var(--sign);padding:28px 0 60px}.hsrc ul{columns:2 300px;padding-left:18px}.hsrc li{margin:0 0 8px;break-inside:avoid}
.btn.dark,.btn.dark:hover{color:var(--ink);border-color:var(--ink)}
@media(max-width:760px){.tl:before{left:7px}.era{grid-template-columns:minmax(0,1fr);gap:6px;padding-left:34px}.era:before{left:0}.yr{text-align:left}}
@media(max-width:760px){.heroin,.fix,.about,.detail{grid-template-columns:minmax(0,1fr)}.crossing{max-width:270px;order:-1}nav{margin-left:0}.top{position:static}.heroin{gap:18px}}
`;


// The square at night: every street light Tory mapped, glowing inside the district outline,
// with the two street signs crossing where Bergen meets Montgomery.
function nightMap() {
  const pts = [...NIGHT.lights, ...NIGHT.lines.flat()];
  const lat0 = Math.min(...pts.map((p) => p[0])), lat1 = Math.max(...pts.map((p) => p[0]));
  const lng0 = Math.min(...pts.map((p) => p[1])), lng1 = Math.max(...pts.map((p) => p[1]));
  const k = Math.cos((lat0 + lat1) / 2 * Math.PI / 180);
  const W = 1000, pad = 60, spanX = (lng1 - lng0) * k, spanY = lat1 - lat0;
  const sc = (W - pad * 2) / spanX, H = Math.round(spanY * sc + pad * 2);
  const X = (lng) => pad + (lng - lng0) * k * sc, Y = (lat) => pad + (lat1 - lat) * sc;
  const sq = [40.72528, -74.06806];
  const lines = NIGHT.lines.map((l) => `<polyline points="${l.map(([a, b]) => X(b).toFixed(1) + "," + Y(a).toFixed(1)).join(" ")}"/>`).join("");
  const dots = NIGHT.lights.map(([a, b], i) => `<circle cx="${X(b).toFixed(1)}" cy="${Y(a).toFixed(1)}" r="9" style="animation-delay:${(0.25 + (i % 37) * 0.035).toFixed(2)}s"/>`).join("");
  const cx = X(sq[1]), cy = Y(sq[0]);
  return `<svg class="night" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" overflow="visible" aria-hidden="true">
  <defs><filter id="glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="12"/></filter></defs>
  <g class="bound">${lines}</g>
  <g class="halo" filter="url(#glow)">${dots}</g><g class="lamp">${dots}</g>
  </svg>`;
}

// The crossing street signs: Bergen Av over Montgomery St on one pole.
const CROSSING = `<svg class="crossing" viewBox="0 0 472 420" role="img" aria-label="Street signs at the corner of Bergen Avenue and Montgomery Street">
<rect x="228" y="70" width="16" height="350" rx="3" fill="#7b8580"/><rect x="224" y="404" width="24" height="16" rx="3" fill="#5f6864"/>
<g class="b1"><rect x="12" y="90" width="448" height="58" rx="7" fill="#0b5d3b" stroke="#fff" stroke-width="3"/><rect x="20" y="97" width="432" height="44" rx="4" fill="none" stroke="#fff" stroke-width="2"/>
<text x="236" y="133" text-anchor="middle" font-family="Overpass, sans-serif" font-weight="900" font-size="36" fill="#fff">Bergen Av</text></g>
<g class="b2"><g transform="rotate(-8 236 222)"><rect x="40" y="194" width="392" height="56" rx="7" fill="#0b5d3b" stroke="#fff" stroke-width="3"/><rect x="48" y="201" width="376" height="42" rx="4" fill="none" stroke="#fff" stroke-width="2"/>
<text x="236" y="235" text-anchor="middle" font-family="Overpass, sans-serif" font-weight="900" font-size="33" fill="#fff">Montgomery St</text></g></g>
<circle cx="236" cy="64" r="9" fill="#7b8580"/></svg>`;

const spaceCard = (s) => {
  const fits = fitsFor(s);
  return `<a class="space" href="/space/${esc(s.slug)}"><h3>${esc(s.headline || s.address)}</h3>
  <div class="m">${esc(s.address || "")}</div>
  <div class="m">${[s.ptype, s.sqft ? sqftText(s.sqft) : "", s.asking].filter(Boolean).map(esc).join(", ")}</div>
  ${fits.length ? `<div class="fit">Good fit for ${esc(fits.join(" or ").toLowerCase())}</div>` : ""}</a>`;
};

// ---------- Pages ----------
function home(url, d, dated = []) {
  const byCat = CAT_ORDER.map((c) => [c, d.businesses.filter((b) => b.category === c).length]).filter(([, n]) => n);
  const lights = d.openReports.filter((r) => /light|lamp/i.test(r.category)).length;
  const body = `
<section class="hero"><div class="wrap heroin"><div class="htext">
  <p class="where">Jersey City, New Jersey</p>
  <h1>McGinley<br>Square</h1>
  <p class="lede">The crossroads of Jersey City, where Bergen Avenue meets Montgomery Street.</p>
  <div class="btns"><a class="btn sign" href="/directory">Find a place to eat or shop</a><a class="btn ghost" href="/open-a-business">See open storefronts</a></div>
  <div class="facts"><a href="/directory"><b>${d.businesses.length}</b>businesses</a><a href="/open-a-business"><b>${d.spaces.length}</b>storefronts for lease</a><a href="https://www.google.com/maps/dir/?api=1&amp;origin=Bergen+Ave+%26+Montgomery+St,+Jersey+City,+NJ&amp;destination=Journal+Square+PATH+Station,+Jersey+City,+NJ&amp;travelmode=walking" target="_blank" rel="noopener"><b>12 min</b>to Journal Square PATH</a></div>
</div><figure class="nightfig">${nightMap()}</figure></div></section>
${todayStrip(dated, d)}

<section class="band"><div class="wrap">
  <div class="head"><h2>Eat, drink and shop</h2><p><a href="/directory">See all ${d.businesses.length} businesses</a></p></div>
  ${GROUPS.map((g) => { const tiles = byCat.filter(([c]) => g.cats.includes(c)); return tiles.length ? `<h3 class="ghead">${esc(g.name)}</h3><div class="cats${g.cats[0] === "Food" ? " big" : ""}">${tiles.map(([c, n]) => `<a class="cat" href="${catPath(c)}" style="--c:${CAT_COLOR[c]}"><span class="ic">${sym(c)}</span><span class="n">${n}</span><b>${esc(lab(c))}</b></a>`).join("")}</div>` : ""; }).join("")}
</div></section>

<section class="band lease"><div class="wrap">
  <div class="head"><h2>Open a business here</h2><p><a href="/open-a-business" style="color:var(--ink)">All storefronts and what the neighborhood needs</a> &middot; <a href="/open-a-business/money" style="color:var(--ink)">Tax breaks, loans and zoning</a></p></div>
  <p class="lede" style="color:var(--ink)">Thousands of renters, a university and two of the city's busiest avenues meet at this corner. These spaces are open now.</p>
  <div class="spaces" style="margin-top:22px">${d.spaces.length ? d.spaces.map(spaceCard).join("") : `<p>New listings are on the way. <a href="/map">Check the map</a>.</p>`}</div>
  <ul class="needs">${NEEDS.slice(0, 8).map((n) => `<li><b>${esc(n.type)}</b><span>${esc(n.why)}</span></li>`).join("")}</ul>
</div></section>

<section class="band"><div class="wrap">
  <div class="head"><h2>Why open here</h2><p><a href="/open-a-business/money">Everything in one place</a></p></div>
  <div class="spaces" style="margin-top:22px">
    <a class="card" href="/open-a-business/money" style="display:block;text-decoration:none;color:var(--ink)"><b style="font-size:20px">Tax breaks and loans</b><p style="margin:8px 0 12px">No sales tax on your equipment and build-out, up to $100,000 of purchases a year. City loans up to $25,000 and state loans up to $100,000.</p><span style="text-decoration:underline">See the money and how to apply</span></a>
    <a class="card" href="/map#restaurant-zone" style="display:block;text-decoration:none;color:var(--ink)"><b style="font-size:20px">The restaurant zone</b><p style="margin:8px 0 12px">Restaurants, bars and sidewalk seating are already allowed on the commercial blocks here. In the Restaurant Overlay Zone around the plaza, counter-service places can get a live music license too. The Planning Board has recommended making the zone bigger.</p><span style="text-decoration:underline">See it on the map</span></a>
    <a class="card" href="/open-a-business#kiosk" style="display:block;text-decoration:none;color:var(--ink)"><b style="font-size:20px">The kiosk on the plaza</b><p style="margin:8px 0 12px">Built in 1915, owned by the city and closed for more than four years. The most visible empty space in the neighborhood.</p><span style="text-decoration:underline">What it would take to reopen it</span></a>
  </div>
</div></section>

<section class="band fixband"><div class="wrap fix">
  <div><h2 style="text-wrap:balance">See something broken? Report it.</h2>
    <p>Lights out, overflowing trash, dumping, graffiti, a dead planter. Drop a pin and a photo on the map. We track every report until it's fixed and get it to whoever is responsible: the city, PSE&amp;G, or the property owner.</p>
    <div class="btns"><a class="btn pri" href="/map">Report a problem</a></div></div>
  <div class="counts"><div><b>${d.openReports.length}</b><span>open reports</span></div><div><b>${lights}</b><span>street lights reported out</span></div></div>
</div></section>

<section class="band"><div class="wrap">
  <h2>About the square</h2>
  <div class="about">
    <p>McGinley Square sits in the middle of Jersey City, just south of Journal Square, at the intersection of Montgomery Street and Bergen Avenue. It's named for Monsignor Roger McGinley, who built St. Aedan's Church.</p>
    <p>Saint Peter's University sits at the heart of the neighborhood, and Lincoln Park is a short walk west. A few blocks east, the Art Deco towers of the old Jersey City Medical Center now house The Beacon.</p>
    <p>The neighborhood keeps its old bones. The Dutch village of Bergen, New Jersey's first town, was laid out a few blocks north in 1660, and the 1937 Jersey City Armory still holds down Montgomery Street.</p>
    <p> 641 Montgomery Street, home to Café Alyce, The Wanderer and One World Pizza, is the 1894 Borden's Condensed Milk Factory.</p>
    <p><a class="btn ghost dark" href="/history">Read the full history, 1660 to today</a></p>
    <p class="src">Sources: <a href="https://dspace.njstatelib.org/items/5f344f28-0776-4be0-8fb1-c39eb942486e">New Jersey State Library</a>, <a href="https://njbiz.com/mcginley-square-re-emerging-as-jersey-citys-residential-hub/">NJBIZ</a>, <a href="https://jerseydigs.com/mcginley-square-jersey-city-photo-tour/">Jersey Digs</a>.</p>
  </div>
</div></section>`;
  return page({ url, path: "/", title: "McGinley Square, Jersey City: eat, shop, open a business",
    description: `McGinley Square in Jersey City: ${d.businesses.length} local businesses, ${d.spaces.length} storefronts for lease, and a map to report broken lights and trash at Bergen Ave and Montgomery St.`,
    body, jsonld: { "@context": "https://schema.org", "@graph": [
      { "@type": "WebSite", name: "McGinley Square, Jersey City", url: url + "/" },
      { "@type": "Place", name: "McGinley Square", description: "Neighborhood in Jersey City, New Jersey, centered on Bergen Avenue and Montgomery Street.",
        geo: { "@type": "GeoCoordinates", latitude: 40.72528, longitude: -74.06806 },
        address: { "@type": "PostalAddress", addressLocality: "Jersey City", addressRegion: "NJ", addressCountry: "US" } } ] } });
}

function directory(url, d) {
  const groups = CAT_ORDER.map((c) => [c, d.businesses.filter((b) => b.category === c)]).filter(([, l]) => l.length);
  const body = `<div class="wrap" style="padding-block:clamp(36px,5vw,64px)">
  <h1 style="font-size:clamp(40px,6vw,68px)">Eat, drink and shop</h1>
  <p class="lede">${d.businesses.length} businesses in McGinley Square, Jersey City.</p>
  <label for="q" class="hp">Search businesses</label><input id="q" class="search" type="search" placeholder="Search pizza, coffee, barber…">
  ${GROUPS.map((g) => { const gs = groups.filter(([c]) => g.cats.includes(c)); return gs.length ? `<div class="dsuper" data-super><h2 class="dsh">${esc(g.name)}</h2>${gs.map(([c, list]) => `<section class="dgroup" data-group><h3 id="${catSlug(c)}"><span class="dot" style="background:${CAT_COLOR[c]};width:16px;height:16px"></span><a href="${catPath(c)}" style="color:inherit;text-decoration:none">${esc(lab(c))}</a><span class="cnt">${list.length}</span></h3>
    <ul class="dlist">${list.map((b) => `<li data-s="${esc(searchText(b, c))}"><a class="bn" href="/business/${esc(b.slug)}">${esc(b.name)}</a><div class="m">${esc(b.address || "McGinley Square")}</div>${outLinks(b)}</li>`).join("")}</ul></section>`).join("")}</div>` : ""; }).join("")}
  <p id="none" hidden>Nothing here matches that. <a href="/map">Know a place we missed? Add it on the map</a>.</p>
  <p style="margin-top:36px">Missing a place? <a href="/map">Add it on the map</a>.</p>
</div>
<script>{const q=document.getElementById('q');q.addEventListener('input',()=>{const ws=q.value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').split(/[^a-z0-9']+/).filter(Boolean).map(w=>w.length>3?w.replace(/(es|s)$/,''):w);let tot=0;document.querySelectorAll('[data-group]').forEach(g=>{let any=0;g.querySelectorAll('li').forEach(li=>{const m=ws.every(w=>li.dataset.s.includes(w));li.hidden=!m;any+=m});g.hidden=!any;tot+=any});document.querySelectorAll('[data-super]').forEach(x=>{x.hidden=![...x.querySelectorAll('[data-group]')].some(g=>!g.hidden)});document.getElementById('none').hidden=!!tot})}</script>`;
  return page({ url, path: "/directory", title: "McGinley Square businesses: restaurants, bars, shops, services",
    description: `All ${d.businesses.length} businesses in McGinley Square, Jersey City: restaurants, bars, cafés, groceries, barbers, gyms and services around Bergen Ave and Montgomery St.`,
    body, jsonld: { "@context": "https://schema.org", "@type": "ItemList", name: "McGinley Square businesses",
      itemListElement: d.businesses.map((b, i) => ({ "@type": "ListItem", position: i + 1, url: `${url}/business/${b.slug}`, name: b.name })) } });
}

function categoryPage(url, d, cp) {
  const list = d.businesses.filter((b) => b.category === cp.cat);
  const others = CAT_PAGES.filter((x) => x.path !== cp.path && d.businesses.some((b) => b.category === x.cat));
  const body = `<div class="wrap" style="padding-block:clamp(36px,5vw,64px)">
  <p class="crumb"><a href="/directory">Eat &amp; shop</a> / ${esc(lab(cp.cat))}</p>
  <h1 style="font-size:clamp(38px,6vw,68px)">${esc(cp.h1)}</h1>
  <p class="lede">${list.length} ${esc(cp.noun)} around Bergen Avenue and Montgomery Street in Jersey City.</p>
  <ul class="dlist" style="margin-top:24px">${list.map((b) => `<li><a class="bn" href="/business/${esc(b.slug)}">${esc(b.name)}</a><div class="m">${esc(b.address || "McGinley Square")}</div>${b.blurb ? `<div style="font-size:15px">${esc(b.blurb)}</div>` : ""}${outLinks(b)}</li>`).join("")}</ul>
  <p style="margin-top:30px">Own one of these, or one that's missing? <a href="/map">Add or update it on the map</a>.</p>
  <h2 style="font-size:26px;margin-top:40px">More in McGinley Square</h2>
  <p class="fl" style="display:flex;gap:10px 20px;flex-wrap:wrap">${others.map((x) => `<a href="/${x.path}">${esc(x.h1.replace(" in McGinley Square", ""))}</a>`).join("")}<a href="/open-a-business">Retail space for lease</a></p>
</div>`;
  return page({ url, path: "/" + cp.path, title: `${cp.h1}, Jersey City`,
    description: `${list.length} ${cp.noun} in McGinley Square, Jersey City: ${list.slice(0, 6).map((b) => b.name).join(", ")}${list.length > 6 ? " and more" : ""}.`.slice(0, 300),
    body, jsonld: { "@context": "https://schema.org", "@type": "ItemList", name: `${cp.h1}, Jersey City`,
      itemListElement: list.map((b, i) => ({ "@type": "ListItem", position: i + 1, url: `${url}/business/${b.slug}`, name: b.name })) } });
}

// Search Console (Dec 2026): business pages rank 5-10 for their names but get no clicks. Searchers want hours, phone, directions; say so in the title.
function bizTitle(b) {
  const want = [b.hours && "hours", b.phone && "phone", "directions"].filter(Boolean);
  const tail = want.length > 1 ? want.slice(0, -1).join(", ") + " & " + want.at(-1) : want[0];
  return b.address ? `${b.name}, ${b.address}, Jersey City: ${tail}` : `${b.name}, McGinley Square, Jersey City: ${tail}`;
}
function business(url, d, b) {
  const site = httpsOnly(b.website);
  const ig = b.instagram ? `https://instagram.com/${encodeURIComponent(b.instagram)}` : "";
  const mapHref = `/map#at-${b.lat.toFixed(6)}_${b.lng.toFixed(6)}`;
  const body = `<div class="wrap detail"><div>
  <p class="crumb"><a href="/directory">Eat &amp; shop</a> / <a href="${catPath(b.category)}">${esc(lab(b.category))}</a></p>
  <h1 style="font-size:clamp(40px,6vw,72px)">${esc(b.name)}</h1>
  <p class="tag"><span class="dot" style="background:${CAT_COLOR[b.category] || "#475569"}"></span>${esc(lab(b.category))} in McGinley Square, Jersey City</p>
  ${b.blurb ? `<p class="lede" style="color:var(--ink)">${esc(b.blurb)}</p>` : ""}
  <div class="btns">${site ? `<a class="btn pri" href="${esc(site)}" rel="noopener">Website</a>` : ""}${httpsOnly(b.order) ? `<a class="btn ${site ? "sec" : "pri"}" href="${esc(httpsOnly(b.order))}" rel="noopener">Order online</a>` : ""}<a class="btn ${site || b.order ? "sec" : "pri"}" href="${esc(gmaps(b))}" rel="noopener">Google Maps</a><a class="btn sec" href="${mapHref}">Neighborhood map</a></div>
  </div><aside class="card"><dl>
  <dt>Address</dt><dd>${esc(b.address || "McGinley Square")}, Jersey City, NJ</dd>
  ${b.hours ? `<dt>Hours</dt><dd>${esc(b.hours)}</dd>` : ""}
  ${b.phone ? `<dt>Phone</dt><dd><a href="tel:${esc(b.phone.replace(/[^\d+]/g, ""))}">${esc(b.phone)}</a></dd>` : ""}
  ${site ? `<dt>Website</dt><dd><a href="${esc(site)}" rel="noopener">${esc(site.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, ""))}</a></dd>` : ""}
  ${httpsOnly(b.order) ? `<dt>Order online</dt><dd><a href="${esc(httpsOnly(b.order))}" rel="noopener">${esc(httpsOnly(b.order).replace(/^https:\/\/(www\.)?/, "").split("/")[0])}</a></dd>` : ""}
  ${ig ? `<dt>Instagram</dt><dd><a href="${esc(ig)}" rel="noopener">@${esc(b.instagram)}</a></dd>` : ""}
  </dl><p style="font-size:14px;color:var(--grey);margin:16px 0 0">Is this yours? <a href="/map">Update the listing on the map</a>.</p></aside></div>`;
  const ld = { "@context": "https://schema.org", "@type": b.category === "Bar & nightlife" ? "BarOrPub" : b.category === "Food" || b.category === "Café & bakery" ? "FoodEstablishment" : "LocalBusiness",
    name: b.name, url: `${url}/business/${b.slug}`, geo: { "@type": "GeoCoordinates", latitude: b.lat, longitude: b.lng },
    address: { "@type": "PostalAddress", streetAddress: b.address || undefined, addressLocality: "Jersey City", addressRegion: "NJ", addressCountry: "US" } };
  if (b.phone) ld.telephone = b.phone;
  if (b.blurb) ld.description = b.blurb;
  if (httpsOnly(b.order)) ld.hasMenu = httpsOnly(b.order);
  const same = [site, ig].filter(Boolean); if (same.length) ld.sameAs = same;
  return page({ url, path: `/business/${b.slug}`, title: bizTitle(b),
    description: `${b.name}${b.address ? ", " + b.address : ""}, Jersey City.${b.hours ? " Hours: " + b.hours + "." : ""}${b.phone ? " Call " + b.phone + "." : ""} Directions and map in McGinley Square.${b.blurb ? " " + b.blurb : ""}`.slice(0, 300), body, jsonld: ld });
}

// Money for businesses, checked Dec 23 2026 against the State (UEZ rules), JCEDC and NJEDA.
const MONEY = [
  ["Half sales tax: shops only", "If you sell physical goods in a shop, you can get UEZ certified and charge customers 3.3125% sales tax in place of 6.625%. Restaurants, bars, dispensaries and service businesses like salons and gyms cannot: meals, drinks, alcohol, cannabis and services are taxed at the full rate."],
  ["No sales tax on what you buy", "Any certified business, restaurants and bars included, can buy equipment, supplies and build-out materials for its McGinley Square location without paying sales tax, up to $100,000 of purchases a year.", "https://www.nj.gov/dca/uez/business/certify/index.shtml", "Get UEZ certified."],
  ["City loan: up to $25,000", "JCEDC's revolving loan fund lends up to $25,000 at 4.5% for up to 6 years, for equipment, working capital or renovations. Needs a 600+ credit score and a personal guarantee.", "https://www.jcedc.org/edarlfloanprogram", "JCEDC loan program."],
  ["State microloan: $10,000 to $100,000", "NJEDA Main Street microloans run through participating lenders at 5% or less, with at least 12 months before payments start. For businesses with fewer than 10 full-time employees and under $1.5 million in yearly revenue.", "https://www.njeda.gov/main-street-lenders-grant/", "Find a lender."],
  ["Rent subsidy: closed for now", "JCEDC's UEZ lease subsidy paid up to $50,000 toward a year of rent. The latest round is closed. Get UEZ certified now so you qualify if it reopens."],
];

function openBusiness(url, d) {
  const body = `<div class="lease"><div class="wrap" style="padding-block:clamp(36px,5vw,64px)">
  <h1 style="font-size:clamp(40px,6vw,72px)">Open a business in McGinley Square</h1>
  <p class="lede" style="color:var(--ink)">Thousands of renters, Saint Peter's University and two of Jersey City's busiest avenues meet here. Pick a space, tell us what you want to open, and we'll connect you with the owner or broker.</p>
  <div class="spaces" style="margin-top:28px">${d.spaces.length ? d.spaces.map(spaceCard).join("") : "<p>No spaces are listed this week. Tell us what you want to open and we'll find one.</p>"}</div>
</div></div>
<div class="wrap band"><h2>What the neighborhood needs</h2><p class="lede">There's plenty of pizza and corner markets. These are missing.</p>
  <ul class="needs">${NEEDS.map((n) => `<li><b>${esc(n.type)}</b><span>${esc(n.why)}${n.space && d.spaces.some((s) => s.address.toLowerCase() === n.space.toLowerCase()) ? ` Try <a href="/space/${esc(slugify(n.space))}">${esc(n.space)}</a>.` : ""}</span></li>`).join("")}</ul>
</div>
<div class="wrap band" id="money"><h2>Money and zoning for opening here</h2><p class="lede">Tax breaks, loans and the zoning that makes a restaurant easier to open on these blocks.</p>
  <p style="margin-top:20px"><a class="btn pri" href="/open-a-business/money">See the tax breaks, loans and zoning</a></p>
</div>
<div class="wrap band" id="kiosk"><h2>The kiosk on the plaza</h2><p class="lede">The most visible empty space in the neighborhood.</p>
  <p style="max-width:70ch;margin-top:18px">The kiosk where Bergen Avenue meets Montgomery Street went up in 1915 as a waiting room for bus riders and served them until 1973. The City of Jersey City owns it. It has been closed for more than four years and it is not listed for lease anywhere.</p>
  <p style="max-width:70ch">Because it is city property, nobody can simply rent it to you. The City has to offer it. If you want to run it, or you just want to see it open again, ask your council member to put the kiosk out to bid. <a href="/events#meetings">Here is who to ask and when they meet.</a></p>
</div>`;
  return page({ url, path: "/open-a-business", title: "Retail space for lease in McGinley Square, Jersey City: storefronts and restaurant space",
    description: `${d.spaces.length} storefronts for lease in McGinley Square, Jersey City, plus grants, loans and tax breaks for opening here and the businesses the neighborhood needs: urgent care, a sit-down restaurant, a vet and more.`, body });
}

function moneyPage(url) {
  const body = `<div class="wrap band">
  <p class="crumb"><a href="/open-a-business">Open a business</a> / Money and zoning</p>
  <h1 style="font-size:clamp(36px,5.4vw,64px)">Tax breaks, loans and zoning for opening in McGinley Square</h1>
  <p class="lede">Every address in McGinley Square is inside the Jersey City Urban Enterprise Zone. Here is what that does and doesn't get you.</p>
  <ul class="needs">${MONEY.map(([t, w, h, l]) => `<li><b>${esc(t)}</b><span>${esc(w)}${h ? ` <a href="${esc(h)}" rel="noopener">${esc(l)}</a>` : ""}</span></li>`).join("")}</ul>
</div>
<div class="wrap band" id="uez"><h2>How to get UEZ certified</h2>
  <p style="max-width:70ch">There is no paper form. It is all done in the State's Premier Business Services portal.</p>
  <ol style="max-width:70ch;line-height:1.6">
    <li>Register the business with the State first. You need your NJ taxpayer ID and Business Registration Certificate. <a href="https://www.nj.gov/treasury/revenue/gettingregistered.shtml" rel="noopener">Register here.</a></li>
    <li>Create or log into a <a href="https://www-njlib.nj.gov/NJ_PREMIER_EBIZ/jsp/home.jsp" rel="noopener">Premier Business Services account</a> and add your business to it. <a href="https://www.nj.gov/dca/uez/pdf/PBSInstructions.pdf" rel="noopener">The State's step-by-step guide (PDF).</a></li>
    <li>Under "Select a Service Center," choose Urban Enterprise Zone, then complete and submit the certification application. It asks what the business does, how many people you employ and what you expect to invest over three years.</li>
    <li>You must be current on State taxes. A tax clearance is required to get in and again every year when you recertify.</li>
  </ol>
  <p style="max-width:70ch"><b>You don't have to be certified before you start buying.</b> Once the State certifies you, you can claim back the sales tax you paid on eligible purchases for the business, including build-out purchases made while you were getting certified. The refund claim (Form A-3730-UEZ) has to be filed within one year of paying the tax, so keep every invoice and don't sit on it. Ask the help desk to confirm your purchases qualify before you count on the money.</p>
  <p style="max-width:70ch">Not sure an address is in the zone? The State's <a href="https://www.nj.gov/dca/uez/forms" rel="noopener">UEZ mapping tool</a> shows the lines, and the application itself checks your address on a map before it lets you start.</p>
  <p style="max-width:70ch">Stuck? State UEZ help desk: (877) 913-6837 or <a href="mailto:UEZinfo@dca.nj.gov">UEZinfo@dca.nj.gov</a>. Locally, the Jersey City Economic Development Corporation: (201) 630-4896.</p>
</div>
<div class="wrap band" id="zoning"><h2>Zoning is on your side here</h2>
  <p style="max-width:70ch">The Bergen Avenue blocks of the square sit inside the city's Restaurant Overlay Zone, the same tool Jersey City used to build restaurant row on Newark Avenue. Restaurants, bars and sidewalk caf\u00e9s are already allowed on the commercial blocks here. The zone adds one more thing: inside it, counter-service places can also get a city entertainment license for live music, which is normally limited to sit-down restaurants. With that license a restaurant can stay open until 1 AM Sunday through Thursday and 2 AM on Friday and Saturday.</p>
  <p style="margin:18px 0"><a class="btn pri" href="/map#restaurant-zone">See the restaurant zone on the map</a></p>
  <p style="max-width:70ch">It may get bigger. On December 8, 2026 the Planning Board recommended that the City Council expand the Restaurant Overlay Zone around McGinley Square, along with zoning changes for caf\u00e9s. The Mayor has said he wants caf\u00e9s allowed wherever retail is allowed, without having to hire a lawyer to open one. Both changes still need a Council vote, so they are not law yet. The map shows the zone as it stands today.</p>
  <p style="max-width:70ch">Before you sign a lease, look up the address on the <a href="https://experience.arcgis.com/experience/63717e4171904651a65fe9827fcb5571/" rel="noopener">city's zoning map</a>, and if it isn't clear, ask for a Zoning Determination Letter through the <a href="http://jcnj.org/permitportal" rel="noopener">city permit portal</a>.</p>
  <p style="font-size:15px;color:var(--grey);margin-top:22px;max-width:70ch">Checked December 2026. Programs open, close and run out of money, and zoning changes, so confirm before you plan around any of it.</p>
</div>`;
  return page({ url, path: "/open-a-business/money", title: "Tax breaks, loans and zoning for opening a business in McGinley Square, Jersey City",
    description: "What the Urban Enterprise Zone does and doesn't do for shops, restaurants and bars in McGinley Square, how to get certified, city and state loans, and the Restaurant Overlay Zone.", body });
}

function space(url, d, s) {
  const fits = fitsFor(s);
  const link = httpsOnly(s.link);
  const body = `<div class="wrap detail"><div>
  <p class="crumb"><a href="/open-a-business">Open a business</a> / ${esc(s.address)}</p>
  <h1 style="font-size:clamp(36px,5vw,60px)">${esc(s.headline || "Storefront for lease")}</h1>
  <p class="tag">${esc(s.address)}, McGinley Square, Jersey City</p>
  ${fits.length ? `<p class="lede" style="color:var(--ink)">Good fit for ${esc(fits.join(" or ").toLowerCase())}.</p>` : ""}
  <form class="form card" id="interest" style="margin-top:22px;background:#fff">
    <h3>I'm interested</h3><p style="font-size:15px;color:var(--grey);margin:6px 0 0">We'll connect you with the owner or broker and help with what it takes to open here.</p>
    <label for="n">Your name</label><input id="n" autocomplete="name" required maxlength="80">
    <label for="c">Phone or email</label><input id="c" autocomplete="email" required maxlength="120">
    <label for="b">What would you open?</label><input id="b" maxlength="200" placeholder="Coffee shop, barbershop, yoga studio">
    <label for="msg">Anything else (optional)</label><textarea id="msg" maxlength="1000" rows="3"></textarea>
    <input class="hp" id="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
    <button class="btn pri" type="submit">Send</button><p id="st" role="status" style="margin:10px 0 0"></p>
  </form></div>
  <aside class="card"><dl>
    ${s.ptype ? `<dt>Type</dt><dd>${esc(s.ptype)}</dd>` : ""}${s.sqft ? `<dt>Size</dt><dd>${esc(sqftText(s.sqft))}</dd>` : ""}
    ${s.asking ? `<dt>Asking rent</dt><dd>${esc(s.asking)}</dd>` : ""}${s.contact ? `<dt>Leasing contact</dt><dd>${esc(s.contact)}</dd>` : ""}
    ${link ? `<dt>Full listing</dt><dd><a href="${esc(link)}" rel="noopener">View the broker's listing</a></dd>` : ""}
  </dl><div class="btns"><a class="btn sec" href="/map#at-${s.lat.toFixed(6)}_${s.lng.toFixed(6)}">See it on the map</a></div></aside></div>
<script>{const f=document.getElementById('interest'),st=document.getElementById('st'),v=id=>document.getElementById(id).value;
f.addEventListener('submit',async e=>{e.preventDefault();st.className='';st.textContent='Sending…';
try{const r=await fetch('/api/places/${encodeURIComponent(s.id)}/interest',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:v('n'),contact:v('c'),business:v('b'),message:v('msg'),website2:v('hp')})});
const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Could not send. Try again.');st.className='ok';st.textContent='Sent. We\\'ll reach out within a couple of business days.';f.reset();}
catch(err){st.className='err';st.textContent=err.message;}})}</script>`;
  return page({ url, path: `/space/${s.slug}`, title: `${s.address}: ${s.ptype || "storefront"} for lease in McGinley Square, Jersey City`,
    description: `${s.headline || "Commercial space for lease"} at ${s.address}, McGinley Square, Jersey City.${s.sqft ? " " + sqftText(s.sqft) + "." : ""}${s.asking ? " " + s.asking + "." : ""}`.slice(0, 300), body });
}

function notFound(url, path) {
  return page({ url, path, title: "Not found: McGinley Square", description: "That page isn't here.", noindex: true,
    body: `<div class="wrap band"><h1 style="font-size:52px">That page isn't here.</h1><p class="lede">It may have closed or moved.</p><div class="btns"><a class="btn pri" href="/directory">Browse all businesses</a><a class="btn sec" href="/">Home</a></div></div>` });
}

// ---------- History ----------
// Photos come from Wikimedia Commons at view time. The browser asks Commons for each file's real
// author and license and prints them under the photo; a slot with no free match removes itself.
// Tichnor Brothers linen postcards (ca. 1930-1945), Boston Public Library via Digital Commonwealth.
// "No known restrictions on use." Served straight from BPL's IIIF image server.
const BPL = (img, item, h, cap) => ({ src: `https://iiif.digitalcommonwealth.org/iiif/2/commonwealth:${img}/full/1200,/0/default.jpg`, w: 1200, h, cap,
  cred: "Tichnor Bros. postcard, ca. 1930-1945. Boston Public Library, no known restrictions.", href: `https://ark.digitalcommonwealth.org/ark:/50959/${item}` });
const ERAS = [
  { y: "Before 1660", t: "Lenape land", p: [
    "Long before streets, this ridge between the Hudson and the Hackensack was used by the Lenni Lenape. The high ground that would become Bergen Avenue sat above marsh on both sides, which is exactly why the Dutch later chose it." ] },
  { y: "1660", t: "Bergen: the first town in New Jersey", ph: BPL("d791sm50v", "d791sm493", 768, "Bergen Square with the Peter Stuyvesant statue, the old village green a few blocks north of McGinley Square."), p: [
    "With Director-General Peter Stuyvesant's permission, Dutch settlers laid out a fortified village on the ridge: a palisade of sharpened stakes roughly 800 feet on a side, with a gate in each wall. That village, Bergen, is counted as the first permanent European settlement in what became New Jersey.",
    "On September 5, 1661 it got its own court, making it the state's oldest municipality. You can still trace the old palisade in today's street grid around Bergen Square: Tuers Avenue, Newkirk Street, Van Reypen Street and Vroom Street follow its lines." ] },
  { y: "1681", t: "Old Bergen Church", ph: { q: ["Old Bergen Church Jersey City", "Old Bergen Reformed Church"], need: ["bergen", "church"], cap: "Old Bergen Church on Bergen Avenue. The current building dates to 1841." }, p: [
    "The Dutch Reformed congregation of Bergen built its first church around 1681. It is the oldest continuous congregation in Jersey City and in New Jersey. The third building, put up in 1841, still stands on Bergen Avenue at Highland Avenue, a short walk south of the square." ] },
  { y: "1893", t: "The Fourth Regiment Armory", ph: { f: "Fourth Regiment Armory, Jersey City, N.J.jpg", cap: "The Fourth Regiment Armory at Bergen Avenue and Mercer Street, 1908." }, p: [
    "The Tuers family farm near Bergen Avenue and Montgomery Street gave way to a castle. The Fourth Regiment Armory, a fortress-style Romanesque building for the New Jersey National Guard, went up on the corner of Bergen Avenue and Mercer Street.",
    "Fire gutted it in 1927. Its entrance arch was saved and moved to Pershing Field in the Heights, where it still stands. Hudson Catholic Regional High School sits on the old armory site today." ] },
  { y: "1890s", t: "Horsecars up Bergen Hill", ph: { f: "Jersey City and Bergen horse drawn tram in Electric Railway Gazette (1895) (14574666959).jpg", cap: "A Jersey City & Bergen Railroad horsecar, drawn for the Electric Railway Gazette in 1895." }, p: [
    "Before electric trolleys, streetcars here were pulled by horses. The Jersey City & Bergen Railroad's cars connected downtown with Bergen, the old village on top of the ridge. Electric trolleys took over in the 1890s." ] },
  { y: "1894", t: "Borden's Condensed Milk Factory", p: [
    "The brick factory at 641 Montgomery Street was built for Borden's condensed milk. More than 130 years later it's still working: today it houses Café Alyce, The Wanderer and One World Pizza." ] },
  { y: "1912", t: "St. Aedan's and Father McGinley", ph: BPL("d791sm32x", "d791sm31n", 759, "St. Aedan's Church at Bergen Avenue and Montgomery Street."), p: [
    "Father Roger A. McGinley, born in New York in 1871, founded St. Aedan's parish in 1912 to serve the fast-growing, heavily Irish neighborhood. He led it for 24 years, until his death in 1936, and drove the building of the massive Romanesque church that anchors the corner of Bergen and Montgomery.",
    "The parish is now run by the Jesuits as the Saint Peter's University Church." ] },
  { y: "1910s", t: "The trolley shelter", ph: { src: "/history/mcginley-square-trolley-shelter-early-1900s.jpg", w: 590, h: 327, cap: "The tile-roofed trolley shelter in the middle of the square, early 1900s.", cred: "Early postcard view, public domain in the US." }, p: [
    "For decades the middle of the square held a small trolley waiting station with a low tiled roof, where streetcar lines on Bergen Avenue and Montgomery Street met. It outlived the trolleys: photos from the 1950s show it still standing with \"McGinley Square\" lettered on its side, years before the name was made official.",
    "The square was more than a stop. It was a storage and maintenance hub for the city's trolley system, where streetcars were parked and serviced overnight." ] },
  { y: "1911", t: "The car barn on Montgomery Street", ph: { src: "https://tile.loc.gov/image-services/iiif/service:gmd:gmd381m:g3814m:g3814hm:g3814hm_g05511191105:05511_05_1911-0031/pct:14,40,40,26/1000,/0/default.jpg", w: 1000, h: 951, cap: "Sanborn fire-insurance map, 1911: the Public Service Railway street car barn on Montgomery Street between Tuers and Jordan Avenues.", cred: "Library of Congress, Geography and Map Division, Sanborn Maps Collection. Public domain." }, p: [
    "The 1911 Sanborn map shows the whole block of Montgomery Street between Tuers and Jordan Avenues, the block next to today's armory, filled by Public Service Railway's street car barns. The map labels a conductors' writing room, an employees' club and a sleeping room for the crews, plus a pipe shop and a store room for linemen.",
    "The city's 2011 McGinley Square East plan puts Public Service's trolley storage and repair facilities at 700 and 711 Montgomery Street. Public Service switched its lines from trolleys to buses through the 1930s." ] },
  { y: "1924", t: "The YMCA on Bergen Avenue", p: [
    "Members of Grace Van Vorst Church, who had started the Jersey City YMCA back in the 1850s, built the Y's home on Bergen Avenue in 1924." ] },
  { y: "1931", t: "Margaret Hague Maternity Hospital", ph: BPL("d791sm44q", "d791sm43f", 773, "The Art Deco towers of the Jersey City Medical Center, now The Beacon."), p: [
    "Mayor Frank Hague named his new ten-story Art Deco maternity hospital after his mother, Margaret. It opened on October 12, 1931, the first piece of what became the Jersey City Medical Center a few blocks east of the square.",
    "Hague wanted care for every Jersey City resident regardless of ability to pay, and he used federal New Deal money to build it out. President Franklin D. Roosevelt helped dedicate the complex in 1936. By 1941 it had ten buildings and about two million square feet, much of it designed by architect John T. Rowland.",
    "Its main job was to bring down Hudson County's infant death rate, which peaked in 1923 at 212 deaths per 1,000 births. The numbers show it worked. In 1936 the hospital delivered 5,088 babies; of 6,096 mothers admitted, only 20 died, and infant mortality was 2.5 percent, both well below the national average. More than 350,000 babies were born there between 1931 and 1979.",
    "The complex was added to the National Register of Historic Places in 1985. After the hospital moved out, the towers were restored as The Beacon apartments, which reopened in 2016." ] },
  { y: "1937", t: "The Jersey City Armory", ph: BPL("6w924p80z", "6w924p796", 766, "The new National Guard Armory at 678 Montgomery Street, not long after it opened."), p: [
    "To replace the burned Fourth Regiment Armory, Hague landed Works Progress Administration money for a new one at 678 Montgomery Street. Designed by Kelly & Gruzen in the Beaux-Arts style and built from 1934 to 1936, it opened in 1937.",
    "Its 175,000-square-foot hall makes it the largest armory in New Jersey. It became one of the region's big arenas: boxing, including Sonny Liston and Muhammad Ali, plus basketball and track." ] },
  { y: "1938", t: "The Bergen Theatre, later the Pix", ph: { src: "/history/pix-theatre-courtesy-pass.jpg", w: 640, h: 480, cap: "A Pix Theatre courtesy pass. The ticket gives the address as Bergen Ave. at Montgomery St.", cred: "Printed ticket with no copyright notice; public domain in the US." }, p: [
    "A streamline moderne movie house, the Bergen Theatre, opened at 789 Bergen Avenue on February 26, 1938. It was remodeled and reopened as the Pix on February 13, 1953, and ran until July 1978. A generation of the neighborhood saw its movies there." ] },
  { y: "1968", t: "The corner gets its name", p: [
    "The neighborhood had been calling it McGinley Square for years. In 1968 a plaque honoring Monsignor McGinley went up at Bergen Avenue and Montgomery Street, making the name official." ] },
  { y: "1978", t: "Stan's Square Records", p: [
    "Stan Krause opened Stan's Square Records in 1965 next to the State Theatre on Journal Square, then moved it to McGinley Square in 1978, where it settled at 737 Bergen Avenue. Collectors came for the wall of vinyl: close to 10,000 albums plus thousands of 45s.",
    "Krause also ran his own label, Catamount Records, starting in 1964. It put out street-corner a cappella and doo-wop, and later soul, disco and funk, and he mentored groups like the Persuasions and 14 Karat Soul. Jersey City honored him for 50 years in music. He died in 2016, and the store's stock was sold off in 2018." ] },
  { y: "2011", t: "Neighbors push back", p: [
    "A city redevelopment plan for McGinley Square East would have let the city take private property by eminent domain. After pushback from owners and residents, Jersey City dropped eminent domain from the plan entirely." ] },
  { y: "2016", t: "A university neighborhood", p: [
    "Saint Peter's University, which owns large parts of the neighborhood, won approval for a 21-story mixed-use tower at 688 to 700 Montgomery Street with shops, a movie theater and parking." ] },
  { y: "Today", t: "Still the crossroads", p: [
    "Two of Jersey City's busiest avenues still meet here. Bodegas and pizza counters share blocks with a 1930s armory, an Art Deco hospital turned apartments and a 130-year-old milk factory. This guide exists to keep the square clean, lit and full." ] },
];

const HIST_SOURCES = [
  ["NJCU: Margaret Hague Maternity Hospital (citing Leonard F. Vernon, Jersey City Medical Center, Arcadia 2004, p. 71)", "https://njcu.libguides.com/margarethague"],
  ["Jersey City Landmarks: Jersey City Medical Center", "http://jerseycitylandmarks.com/medicalcenter.shtml"],
  ["New Jersey State Library: Margaret Hague Maternity Hospital", "https://dspace.njstatelib.org/items/a51302e1-857c-4d9b-9c79-01250e12929c"],
  ["Library of Congress: Sanborn map, Hudson County vol. 5 (Jersey City), 1911, sheet 31", "https://www.loc.gov/item/sanborn05511_016/"],
  ["City of Jersey City: McGinley Square East Redevelopment Plan (2011)", "https://data.jerseycitynj.gov/api/datasets/1.0/mcginley-square-east-redevelopment-plan/attachments/mcginley_square_east_redevelopment_plan_pdf/"],
  ["Wikimedia Commons: Jersey City & Bergen horsecar, Electric Railway Gazette (1895)", "https://commons.wikimedia.org/wiki/File:Jersey_City_and_Bergen_horse_drawn_tram_in_Electric_Railway_Gazette_(1895)_(14574666959).jpg"],
  ["New Jersey Future, 2012 Smart Growth Award: McGinley Square", "https://www.njfuture.org/?p=7718"],
  ["New Jersey State Library: McGinley Square", "https://dspace.njstatelib.org/items/3fece064-b9e7-4075-be0f-1785dc7f10b2"],
  ["St. Aedan's parish history (Healthier JC)", "https://www.healthierjc.com/partners/st-aedans-the-saint-peters-university-church-jesuit-university-and-parish"],
  ["NJCU Jersey City Past and Present: Bergen Square", "https://njcu.libguides.com/bergen"],
  ["NJCU: Old Bergen Church", "https://njcu.libguides.com/oldbergenchurch"],
  ["NJCU: Fourth Regiment Armory", "https://njcu.libguides.com/armory1"],
  ["NJCU: New Jersey National Guard Armory", "https://njcu.libguides.com/armory2"],
  ["Museum of Jersey City History: The Jersey City Armory", "https://www.mjchistory.com/post/the-jersey-city-armory-boss-hague-s-arena-where-liston-ali-future-olympians-appeared"],
  ["NJCU: Margaret Hague Maternity Hospital", "https://njcu.libguides.com/margarethague"],
  ["National Park Service: Jersey City Medical Center (NRHP 85003057)", "https://npgallery.nps.gov/AssetDetail/NRIS/85003057"],
  ["Living New Deal: Margaret Hague Maternity Hospital", "https://livingnewdeal.org/projects/old-margaret-hague-maternity-hospital-addition-jersey-city-nj/"],
  ["Classic Urban Harmony: Stan Krause and Catamount Records", "https://classicurbanharmony.net/articles/record-labels-articles-and-discographies/catamount-records/"],
  ["Catamount Records: Stan R. Krause", "https://catamountrecordsjcnj.blogspot.com/p/stans-bio.html"],
  ["Riverview Observer: Stan Krause celebrates 50 years in music", "https://riverviewobserver.net/stan-krause-celebrates-50-years-in-music/"],
  ["Lynn Hazan: Let's explore McGinley Square", "https://lynnhazan.com/jersey-city/neighborhoods/lets-explore-mcginley-square"],
  ["Cinema Treasures: Pix Theater (Bergen Theatre)", "https://cinematreasures.org/theaters/5779"],
  ["NJBIZ: McGinley Square re-emerging as a residential hub", "https://njbiz.com/mcginley-square-re-emerging-as-jersey-citys-residential-hub/"],
  ["Wikipedia: McGinley Square", "https://en.wikipedia.org/wiki/McGinley_Square"],
];

function history(url) {
  const fig = (ph) => !ph ? "" : ph.src ? `<figure class="hfig on"><div class="hph"><img src="${esc(ph.src)}" width="${ph.w}" height="${ph.h}" alt="${esc(ph.cap)}" loading="lazy"></div><figcaption>${esc(ph.cap)} <span class="cred">${ph.href ? `<a href="${esc(ph.href)}" rel="noopener">${esc(ph.cred)}</a>` : esc(ph.cred)}</span></figcaption></figure>` : `<figure class="hfig" data-hfig ${ph.f ? `data-f="${esc(ph.f)}"` : `data-q="${esc(JSON.stringify(ph.q))}" data-need="${esc(JSON.stringify(ph.need))}"`}><div class="hph"></div><figcaption>${esc(ph.cap)}<span class="cred"></span></figcaption></figure>`;
  const body = `
<section class="hhero"><div class="wrap">
  <p class="crumb"><a href="/">McGinley Square</a> / History</p>
  <h1>McGinley Square history</h1>
  <p class="lede">From a Dutch palisade village to a boxing arena to the corner where everybody still meets. 360-plus years at Bergen and Montgomery.</p>
</div></section>
<div class="wrap"><ol class="tl">${ERAS.map((e) => `<li class="era">
  <div class="yr">${esc(e.y)}</div>
  <div class="ebody"><h2>${esc(e.t)}</h2>${e.p.map((x) => `<p>${esc(x)}</p>`).join("")}${fig(e.ph)}</div>
</li>`).join("")}</ol>
<section class="hsrc"><h2>Sources</h2><ul>${HIST_SOURCES.map(([n, h]) => `<li><a href="${esc(h)}" rel="noopener">${esc(n)}</a></li>`).join("")}</ul>
<p class="src">Photos are public domain or pulled from Wikimedia Commons with their author and license. Know something we missed, or have a photo of the square from before 1931? <a href="/map">Tell us on the map</a>.</p></section>
</div>
<script>
(async()=>{const api='https://commons.wikimedia.org/w/api.php?format=json&origin=*&action=query&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1000&';
const strip=h=>{const d=document.createElement('div');d.innerHTML=h||'';return (d.textContent||'').trim()};
const used=new Set();
const ok=p=>{const ii=p.imageinfo&&p.imageinfo[0];if(!ii)return 0;const m=ii.extmetadata||{};const lic=(m.LicenseShortName&&m.LicenseShortName.value)||'';return /public domain|^pd|cc|gfdl|no restrictions/i.test(lic)&&!/fair use|non-free/i.test(lic)&&/image\\/(jpeg|png)/.test(ii.mime||'image/jpeg')};
for(const f of document.querySelectorAll('[data-hfig]')){try{let page=null;
 if(f.dataset.f){const r=await (await fetch(api+'titles='+encodeURIComponent('File:'+f.dataset.f))).json();page=Object.values(r.query.pages)[0];if(page.missing!==undefined||!ok(page))page=null}
 else{const need=JSON.parse(f.dataset.need).map(n=>new RegExp(n,'i'));for(const q of JSON.parse(f.dataset.q)){const r=await (await fetch(api+'generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch='+encodeURIComponent(q))).json();const ps=Object.values((r.query||{}).pages||{}).sort((a,b)=>a.index-b.index);page=ps.find(p=>need.every(n=>n.test(p.title))&&/jersey|bergen|hudson|nj/i.test(p.title+' '+strip(p.imageinfo&&p.imageinfo[0].extmetadata&&p.imageinfo[0].extmetadata.ImageDescription&&p.imageinfo[0].extmetadata.ImageDescription.value))&&ok(p)&&!used.has(p.title));if(page)break}}
 if(!page){f.remove();continue}used.add(page.title);const ii=page.imageinfo[0],m=ii.extmetadata||{};
 const img=new Image();img.src=ii.thumburl||ii.url;img.alt=f.querySelector('figcaption').firstChild.textContent;img.loading='lazy';f.querySelector('.hph').append(img);
 const who=strip(m.Artist&&m.Artist.value)||'Unknown author',lic=(m.LicenseShortName&&m.LicenseShortName.value)||'';
 const a=document.createElement('a');a.href=ii.descriptionurl;a.rel='noopener';a.textContent=' Photo: '+who.slice(0,80)+(lic?', '+lic:'')+', via Wikimedia Commons';f.querySelector('.cred').append(a);f.classList.add('on')
}catch(e){f.remove()}}})();
</script>`;
  return page({ url, path: "/history", title: "McGinley Square history: Bergen, the armories, the Medical Center and Father McGinley",
    description: "The history of McGinley Square, Jersey City: the 1660 Dutch village of Bergen, the Fourth Regiment and Montgomery Street armories, St. Aedan's and Monsignor McGinley, the Art Deco Medical Center, and today.",
    body, jsonld: { "@context": "https://schema.org", "@type": "Article", headline: "McGinley Square history", about: { "@type": "Place", name: "McGinley Square, Jersey City" },
      mainEntityOfPage: url + "/history", citation: HIST_SOURCES.map(([, h]) => h) } });
}

// "Living in McGinley Square": straight answers to what people ask on r/jerseycity before they move here.
function living(url, d) {
  const bl = (name) => { const n = fold(name); const b = d.businesses.find((x) => fold(x.name).startsWith(n));
    return b ? `<a href="/business/${esc(b.slug)}">${esc(b.name)}</a>` : esc(name); };
  const list = (names) => names.map(bl).join(", ");
  const QA = [
    { q: "Is McGinley Square safe?", a: [
      "Most people who live here say yes, with normal city awareness. What you'll actually run into is quality-of-life stuff: people asking for money, people struggling with addiction near the treatment services on Bergen Ave, packages stolen from vestibules, and cars rummaged when they're left unlocked. Violent crime against random passersby is not what neighbors describe.",
      "It goes block by block. Montgomery St, Summit Ave and Bergen Ave from Montgomery up to Journal Square are the busiest and feel the most comfortable after dark. It gets rougher the farther south you go toward Communipaw Ave, and some quiet side streets east toward Fairmount Ave are dim and empty at night.",
      `Don't take anyone's word for it, including ours. The Jersey City Police Department's <a href="https://impact.jcnj.org/" rel="noopener">JC IMPACT crime map</a> is free and public: zoom into the exact block you're looking at. Then walk it yourself on a Friday or Saturday night before you sign.`] },
    { q: "Is it safe to walk home from the Journal Square PATH at night?", a: [
      "It's a 12 minute walk from the Journal Square PATH to Bergen and Montgomery, and the Loew's Jersey Theatre is right across the street from the station: see <a href=\"/12-minutes\">everything 12 minutes away</a>. In the evening rush, roughly 6 to 9pm, plenty of people make the same walk. Stick to the main streets: Bergen Ave or Summit Ave are lit and have foot traffic.",
      "Very late, or after a few drinks, take a cab or Uber from the Journal Square taxi line. It's a short, cheap ride. If you take a cab, agree on the price before you get in."] },
    { q: "Are there good coffee shops?", a: [
      `Yes, and they're the best part of the neighborhood for a lot of people: ${list(["Snapdragon Coffee", "Incontro", "Crema", "Clo Coffee", "Root & Nectar"])}. Snapdragon is known for its pastries and is the best spot to sit for a while, Incontro makes its own gelato, and ${bl("Hidden Grounds")} on Summit Ave does serious chai.`] },
    { q: "Where do people eat?", a: [
      `More than you'd expect for the size: ${list(["Krewe", "ITA Italian Kitchen", "Guac Time", "La Brujeria", "Marty's", "Wing Bar", "Jersey Banh Mi", "Alex Sazón", "Our Hero", "Venti", "Jersey Pizza Shop", "Prince of Pizza", "Twinz", "Café Alyce"])}. For sweets, there's ${list(["Rimini Gelato", "Lee Sims"])}. The cheap, good, everyday food is Dominican, Honduran, Mexican and sandwich shops. See <a href="/restaurants">every restaurant</a>.`] },
    { q: "Is there anything to do at night? Is it good for meeting people?", a: [
      `The night scene is small but real. For drinks: ${list(["The Wanderer", "Astor Bar", "McGinley Square Pub", "Wing Bar"])}. For live jazz, ${bl("Moore's Lounge")}. The Wanderer runs trivia on Wednesdays, and Wing Bar runs weekday drink and wing specials. For a big night out, most people go to Grove St or Hoboken, a short Uber or Citi Bike ride away.`,
      "The neighborhood skews toward young families, longtime residents and Saint Peter's University students. If you're single and want bars on every corner, downtown fits that better. If you want more space for less money and a quick ride to downtown, this works."] },
    { q: "Where do you buy groceries?", a: [
      `This is the neighborhood's honest weak spot. Locally there's ${list(["Bergen Supermarket", "Lucky Farmers Market", "Central Square Supermarket", "Elzaeem"])} and a lot of corner markets for basics. Many residents drive or take a car to a big supermarket for the weekly shop and use local stores to fill in.`] },
    { q: "How do you get to New York?", a: [
      "Walk or take the 80 or 87 bus to the Journal Square PATH: trains run to World Trade Center and to 33rd St in Midtown, and since Journal Square is near the start of the line you usually get a seat. Buses run from Journal Square all over the county.",
      "Citi Bike has docks around the neighborhood, and the ride to Journal Square takes a few minutes. Every <a href=\"/map#bikes\">Citi Bike dock with live bike counts</a> and every <a href=\"/map#bus\">bus stop with its routes</a> is on our map. Jersey City's Via shared rides are a cheap way to get to downtown or the Heights. On a nice day, downtown is about a half-hour walk."] },
    { q: "Do I need a car? What about parking?", a: [
      "You don't need one to live here, but a lot of residents have one for groceries and errands. Street parking is tight and getting tighter as new buildings open. If you'll have a car, look for a building with its own parking. Lock it and leave nothing visible inside."] },
    { q: "Will my packages get stolen?", a: [
      "It happens, especially in older buildings with open vestibules. Use a package room or lockers if your building has them, or ship to a pickup locker. If it happens, file a police report: neighbors who did have seen arrests."] },
    { q: "Are there parks?", a: [
      "Lincoln Park is about a 20 minute walk west, or a few stops on the 80 bus: a lake, a running track, dog runs, fields, a wildlife area and a loop road that's great for biking. West Side Ave on the way has its own good food and coffee. Closer in, the small park at Storms and Monticello is getting an upgrade."] },
    { q: "What is there to do besides eat?", a: [
      `Shoot pool at ${bl("Crazy Cues")} or ${bl("PD Billiards")} (both BYOB). Hear live jazz at ${bl("Moore's Lounge")}, open since 1968. Catch an opening night or event at ${bl("SMUSH Gallery")} or ${bl("Deep Space Gallery")}, a 3 minute walk away on Cornelison Ave. Both mostly open for events, so check their Instagram for what's on. ${bl("Xena")} on Bergen has Jersey City's first legal cannabis consumption lounge (21+). And spend weekends in Lincoln Park. Citi Bike and the neighborhood's bike lanes make it easy to get around without a car. For bigger nights out, downtown and Hoboken are a short ride.`] },
    { q: "Do places take cards?", a: [
      `Most do, but a few of the best cheap spots are still cash only, including ${list(["Our Hero", "Rinconcito Copaneco", "Astor Bar", "PD Billiards"])}. Keep some cash on you.`] },
    { q: "Is it good for families? What about schools and childcare?", a: [
      `More and more young families are moving in. There are day cares, a Montessori school, private and Catholic schools and public schools within a few blocks: see <a href="/schools-and-community">schools, childcare and community</a>. Research public school ratings for your specific address, since they vary.`] },
    { q: "Is it a good place to buy a condo?", a: [
      "People who bought here say the neighborhood is improving, but slowly. New buildings are going up and empty storefronts are filling, which you can follow on our <a href=\"/open-a-business\">storefronts page</a>.",
      "Most buildings are prewar. Before you buy, have your lawyer get the reserve fund study, the latest facade and structural inspections, recent board minutes and the current budget. Older buildings that underfunded repairs can hit owners with big special assessments. If a seller resists handing those over, take that as a warning."] },
    { q: "How does it compare to downtown, the Heights or Journal Square?", a: [
      "Compared to downtown or Hoboken, you get more space for less money, fewer bars and restaurants, and a rougher edge. Compared to the Heights, it's busier and more urban, and less quiet. Compared to Journal Square, it's more residential with smaller buildings. It's a working-class, mixed-income, very diverse neighborhood: if that appeals to you, you'll probably like it."] },
    { q: "See a dark street light, dumping or trash? Report it.", a: [
      "Lighting and clean streets make a real difference to how safe a block feels at night. Every street light, camera and trash can in the district is on <a href=\"/map\">our map</a>. Tap a broken one or report a problem with a photo and it goes straight to the people who fix it."] },
  ];
  const body = `<div class="wrap" style="padding-block:clamp(36px,5vw,64px);max-width:820px">
  <h1 style="font-size:clamp(40px,6vw,68px)">Living in McGinley Square</h1>
  <p class="lede">Thinking about moving here? These are the questions people ask on r/jerseycity, answered straight by people who live and work in the neighborhood: safety, the walk from the PATH, coffee, food, groceries and parking.</p>
  ${QA.map((x) => `<h2 style="margin-top:40px">${esc(x.q)}</h2>${x.a.map((p) => `<p>${p}</p>`).join("")}`).join("")}
  <p style="margin-top:40px">Police non-emergency: <a href="tel:+12015475477">(201) 547-5477</a>. Anonymous tips: <a href="tel:+18555278477">855-JCP-TIPS</a>. Emergencies: 911.</p>
</div>`;
  const strip = (h) => h.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"');
  return page({ url, path: "/living-here", title: "Living in McGinley Square, Jersey City: is it safe? Coffee, food, PATH and groceries",
    description: "Moving to McGinley Square, Jersey City? Straight answers on safety, walking home from the Journal Square PATH at night, coffee shops, restaurants, groceries, parking and buying a condo.",
    body, jsonld: { "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: QA.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: strip(x.a.join(" ")) } })) } });
}


// ---------- Neighborhood calendar ----------
const TZ = "America/New_York";
const ymd = (dt) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(dt);
const addDays = (s, n) => { const [y, m, d] = s.split("-").map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return t.toISOString().slice(0, 10); };
const dow = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const dayLabel = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" }); };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const t12 = (t) => { if (!t) return ""; if (t === "close") return "close"; const [h, mi] = t.split(":").map(Number); const ap = h >= 12 && h < 24 ? "pm" : "am"; const hh = h % 12 || 12; return mi ? `${hh}:${String(mi).padStart(2, "0")}${ap}` : `${hh}${ap}`; };
const timeRange = (e) => e.start ? (e.end ? `${t12(e.start)} to ${t12(e.end)}` : t12(e.start)) : "Evening";

async function loadEvents() {
  let sub = [];
  try { const st = getStore("events"); const { blobs } = await st.list();
    sub = (await Promise.all(blobs.map((b) => st.get(b.key, { type: "json" })))).filter((e) => e && e.status === "approved"); } catch {}
  const loews = mergeLoews(DATED, await readLoews());
  return [...DATED, ...loews, ...sub.map(({ contact, ...e }) => e)];
}
function eventsOn(day, dated) {
  const w = dow(day);
  const rec = RECURRING.filter((r) => r.day === w && (!r.starts || day >= r.starts) && (!r.ends || day <= r.ends));
  const one = dated.filter((e) => e.date === day);
  const key = (e) => (e.start || "99:99");
  return [...one.map((e) => ({ ...e, once: true })), ...rec].sort((a, b) => key(a).localeCompare(key(b)));
}
const evItem = (e, bl, site = () => "") => { const href = e.link || VENUE_SITES[e.venue] || site(e.venue); return `<li class="ev k-${esc(e.kind || "event")}"><span class="evt">${esc(timeRange(e))}</span><div><b>${href ? `<a href="${esc(href)}" rel="noopener" target="_blank">${esc(e.title)}</a>` : esc(e.title)}</b>${e.once ? ' <span class="once">One night only</span>' : ""}<div class="evv">${bl(e.venue)} · ${esc(e.address || "")}${e.walk ? ' · <a href="/12-minutes">12 min walk</a>' : ""}</div>${e.blurb ? `<p>${esc(e.blurb)}</p>` : ""}</div></li>`; };
const siteFor = (d) => (name) => { const n = fold(name); const b = d.businesses.find((x) => fold(x.name).startsWith(n)); return b ? httpsOnly(b.website) || "" : ""; };
const CAL_CSS = `<style>
.evday{margin-top:34px}.evday h2{font-size:clamp(26px,3.4vw,38px);display:flex;gap:12px;align-items:baseline;flex-wrap:wrap}.evday h2 .today{font:800 13px/1 Overpass,sans-serif;background:var(--sign);color:var(--ink);padding:6px 9px 4px;border-radius:4px;letter-spacing:.08em}
.evlist{list-style:none;margin:12px 0 0;padding:0}.ev{display:grid;grid-template-columns:150px 1fr;gap:16px;padding:14px 0;border-top:1px solid var(--line)}
.evt{font:800 16px/1.3 Overpass,sans-serif;color:var(--brick)}.ev b{font-size:19px}.ev b a{color:var(--ink)}.evv{color:var(--grey);font-size:15px}.ev p{margin:6px 0 0;font-size:16px}
.once{font:800 12px/1 Overpass,sans-serif;background:var(--brick);color:#fff;padding:4px 7px 2px;border-radius:4px;vertical-align:middle;letter-spacing:.05em}
.k-show .evt,.k-community .evt{color:var(--green)}.k-civic .evt{color:#0369a1}
.civic{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:14px;margin-top:12px}.civic div{border:1px solid var(--line);border-radius:12px;padding:18px 20px}.civic h3{margin-bottom:6px}.civic p{margin:0;font-size:16px}
.evform{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr));gap:0 18px;max-width:900px}.evform .full{grid-column:1/-1}
.cal{margin:26px 0 10px}.cal-h{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}.cal-h h2{margin:0;font-size:clamp(24px,3vw,32px)}
.cal-nav{font:800 26px/1 Overpass,sans-serif;width:44px;height:44px;border:1px solid var(--line);border-radius:8px;background:#fff;cursor:pointer}.cal-nav:disabled{opacity:.3;cursor:default}
.cal-g{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.cal-w{font:800 12px/1 Overpass,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--grey);padding:6px 4px}
.cal-c{min-height:112px;border:1px solid var(--line);border-radius:8px;padding:6px;background:#fff;display:flex;flex-direction:column;gap:3px;text-decoration:none;color:var(--ink);overflow:hidden}
a.cal-c:hover{border-color:var(--ink);box-shadow:0 2px 0 var(--ink)}.cal-x{background:transparent;border:0}.cal-past{background:#f3f1ec;color:#a3a39e}
.cal-n{font:800 15px/1 Overpass,sans-serif;margin-bottom:2px}.cal-today{border:2px solid var(--ink)}.cal-today .cal-n{background:var(--sign);padding:3px 6px 1px;border-radius:4px;align-self:flex-start}
.cal-chip{font:700 12px/1.25 Overpass,sans-serif;background:#f6efe2;border-left:3px solid var(--brick);padding:3px 5px;border-radius:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cal-chip.k-show,.cal-chip.k-community{border-color:var(--green)}.cal-chip.k-civic{border-color:#0369a1}.cal-more{font:700 11px/1 Overpass,sans-serif;color:var(--grey)}.cal-dot{display:none}
.evday{scroll-margin-top:90px}
@media(max-width:700px){.cal-c{min-height:58px;padding:4px;align-items:center}.cal-chip,.cal-more{display:none}.cal-dot{display:block;font:800 11px/1 Overpass,sans-serif;background:var(--brick);color:#fff;border-radius:99px;padding:3px 6px 2px;margin-top:auto}}
@media(max-width:600px){.ev{grid-template-columns:1fr;gap:4px}}
</style>`;

function eventsPage(url, d, dated) {
  const bl = (name) => { const n = fold(name); const b = d.businesses.find((x) => fold(x.name).startsWith(n)); return b ? `<a href="/business/${esc(b.slug)}">${esc(name)}</a>` : esc(name); };
  const today = ymd(new Date());
  const [ty, tm] = today.split("-").map(Number);
  const monthStart = (y, m) => `${y}-${String(m).padStart(2, "0")}-01`;
  const nextM = tm === 12 ? [ty + 1, 1] : [ty, tm + 1];
  const endNext = addDays(monthStart(...(nextM[1] === 12 ? [nextM[0] + 1, 1] : [nextM[0], nextM[1] + 1])), -1);
  const days = []; for (let x = today; x <= endNext; x = addDays(x, 1)) days.push(x);
  const shortOf = (e) => e.short || e.title;
  const grid = (y, m, hidden) => {
    const first = monthStart(y, m), lead = dow(first), cells = [];
    for (let i = 0; i < lead; i++) cells.push('<div class="cal-c cal-x"></div>');
    for (let x = first; x.slice(0, 7) === first.slice(0, 7); x = addDays(x, 1)) {
      const n = Number(x.slice(8));
      if (x < today) { cells.push(`<div class="cal-c cal-past"><span class="cal-n">${n}</span></div>`); continue; }
      const list = eventsOn(x, dated).filter((e) => !/^wanderer-late-hh/.test(e.id || ""));
      const chips = list.slice(0, 3).map((e) => `<span class="cal-chip k-${esc(e.kind || "event")}">${esc(shortOf(e))}</span>`).join("") + (list.length > 3 ? `<span class="cal-more">+${list.length - 3} more</span>` : "");
      cells.push(`<a class="cal-c${x === today ? " cal-today" : ""}" href="#d-${x}" aria-label="${esc(dayLabel(x))}: ${list.length} things on"><span class="cal-n">${n}</span>${chips}${list.length ? `<span class="cal-dot">${list.length}</span>` : ""}</a>`);
    }
    const name = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", year: "numeric" });
    return `<div class="cal-m"${hidden ? " hidden" : ""} data-m="${y}-${m}"><div class="cal-h"><button type="button" class="cal-nav" data-go="prev" aria-label="Previous month"${hidden ? "" : " disabled"}>‹</button><h2>${esc(name)}</h2><button type="button" class="cal-nav" data-go="next" aria-label="Next month"${hidden ? " disabled" : ""}>›</button></div>
      <div class="cal-g">${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => `<div class="cal-w">${d}</div>`).join("")}${cells.join("")}</div></div>`;
  };
  const calendar = `<div class="cal" id="cal">${grid(ty, tm, false)}${grid(nextM[0], nextM[1], true)}</div>`;
  const weekly = DAYS.map((name, i) => [name, RECURRING.filter((r) => r.day === i && !/^wanderer-late-hh/.test(r.id))]).filter(([, l]) => l.length);
  const body = `${CAL_CSS}<div class="wrap" style="padding-block:clamp(36px,5vw,64px)">
  <h1 style="font-size:clamp(40px,6vw,68px)">What's on in McGinley Square</h1>
  <p class="lede">Trivia, karaoke, happy hours, food specials, community events, public meetings and shows at the Loew's, 12 minutes up the road. Tap a day to jump to the details.</p>
  <p><a class="btn pri" href="#add">Add your event</a> <a class="btn sec" href="#meetings">Neighborhood meetings</a></p>
  ${calendar}
  ${days.map((day) => { const list = eventsOn(day, dated); return list.length ? `<section class="evday" id="d-${day}"><h2>${day === today ? '<span class="today">TODAY</span>' : ""}${esc(dayLabel(day))}</h2><ul class="evlist">${list.map((e) => evItem(e, bl, siteFor(d))).join("")}</ul></section>` : ""; }).join("")}
  <section class="evday" id="meetings"><h2>Have a say</h2>
    <p>The meetings that decide what happens on our blocks. Most are open to the public, and most let you speak.</p>
    <div class="civic">
      <div><h3>McGinley Square Community Board</h3><p>Resident group focused on clean streets, development and housing in the neighborhood. Open to anyone who wants to join.</p></div>
      <div><h3>Jersey City Council</h3><p>Regular meetings usually fall on the 2nd and 4th Wednesdays at 6pm at City Hall, 280 Grove St. Public comment is open: call the City Clerk ahead to sign up. <a href="https://www.jerseycitynj.gov/cityhall/CityCouncil/CityCouncilMeetings" rel="noopener">City schedule</a>.</p></div>
      <div><h3>Your council members</h3><p>McGinley sits in Ward B (Joel Brooks: <a href="mailto:joel@joelbrooksforjerseycity.com">joel@joelbrooksforjerseycity.com</a>, office <a href="tel:+12015475092">(201) 547-5092</a>) and Ward C (Tom Zuppa). At-large: Rolando Lavarro and Michael Griffin. Use the <a href="/map">map</a> to report problems and we'll get them to the right desk.</p></div>
    </div>
  </section>
  <section class="evday"><h2>Every week</h2>
    <ul class="evlist">${weekly.map(([name, l]) => `<li class="ev"><span class="evt">${name}s</span><div>${l.map((e) => `<div style="margin-bottom:6px"><b style="font-size:17px">${(VENUE_SITES[e.venue] || siteFor(d)(e.venue)) ? `<a href="${esc(VENUE_SITES[e.venue] || siteFor(d)(e.venue))}" rel="noopener" target="_blank">${esc(e.title)}</a>` : esc(e.title)}</b> <span class="evv">${bl(e.venue)}${e.start ? ", " + esc(timeRange(e)) : ""}</span></div>`).join("")}</div></li>`).join("")}
    <li class="ev"><span class="evt">Nightly</span><div><b style="font-size:17px">Late-night happy hour</b> <span class="evv">${bl("The Wanderer")}, 11pm to close (Tuesdays from 10pm)</span></div></li></ul>
  </section>
  <section class="evday" id="add"><h2>Add your event</h2>
    <p>Running something in or near McGinley Square? A special, a show, a block party, a fundraiser. Send it in and it goes on the calendar once we check it.</p>
    <form class="form evform" id="evf">
      <div class="full"><label for="ev-title">What's happening</label><input id="ev-title" name="title" required maxlength="120" placeholder="Live jazz, $5 tacos, toy drive..."></div>
      <div><label for="ev-venue">Where</label><input id="ev-venue" name="venue" required maxlength="80" placeholder="Business or place name"></div>
      <div><label for="ev-addr">Address</label><input id="ev-addr" name="address" maxlength="120"></div>
      <div><label for="ev-date">Date</label><input id="ev-date" name="date" type="date" required min="${today}"></div>
      <div><label for="ev-start">Starts</label><input id="ev-start" name="start" type="time"></div>
      <div><label for="ev-end">Ends</label><input id="ev-end" name="end" type="time"></div>
      <div><label for="ev-kind">Type</label><select id="ev-kind" name="kind" style="width:100%;font:inherit;padding:10px 12px;border:1px solid #b9c0bc;border-radius:6px">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}"${k === "community" ? " selected" : ""}>${esc(v)}</option>`).join("")}</select></div>
      <div class="full"><label for="ev-blurb">Details</label><textarea id="ev-blurb" name="blurb" rows="3" maxlength="400"></textarea></div>
      <div class="full"><label for="ev-link">Link (tickets, Instagram, website)</label><input id="ev-link" name="link" type="url" maxlength="300" placeholder="https://"></div>
      <div><label for="ev-name">Your name</label><input id="ev-name" name="name" maxlength="80"></div>
      <div><label for="ev-email">Email or phone (not published)</label><input id="ev-email" name="email" maxlength="120"></div>
      <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="full"><button class="btn pri" type="submit">Send it in</button> <span id="evmsg" role="status"></span></div>
    </form>
  </section>
</div>
<script>document.querySelectorAll(".cal-nav").forEach(function(b){b.addEventListener("click",function(){var ms=document.querySelectorAll(".cal-m");ms[0].hidden=b.dataset.go==="next";ms[1].hidden=b.dataset.go!=="next";});});</script>
<script>document.getElementById("evf").addEventListener("submit",async function(e){e.preventDefault();var m=document.getElementById("evmsg");var b=Object.fromEntries(new FormData(this));m.className="";m.textContent="Sending...";
try{var r=await fetch("/api/events",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)});var j=await r.json();if(!r.ok)throw new Error(j.error||"Try again");this.reset();m.className="ok";m.textContent="Got it. It goes on the calendar once we check it.";}catch(err){m.className="err";m.textContent=err.message;}});</script>`;
  const upcoming = days.flatMap((day) => dated.filter((e) => e.date === day));
  return page({ url, path: "/events", title: "Events in McGinley Square, Jersey City: trivia, karaoke, specials and what's on tonight",
    description: "What's on in McGinley Square, Jersey City: trivia, karaoke, happy hours, food specials, community events, public meetings and shows at the Loew's Jersey Theatre, day by day for the next two weeks.",
    body, jsonld: { "@context": "https://schema.org", "@graph": upcoming.map((e) => ({ "@type": "Event", name: e.title, startDate: e.date + (e.start ? "T" + e.start + ":00-05:00" : ""),
      eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      location: { "@type": "Place", name: e.venue, address: (e.address || "") + ", Jersey City, NJ" }, description: e.blurb || e.title, ...(e.link ? { url: e.link } : {}) })) } });
}

function todayStrip(dated, d) {
  const today = ymd(new Date());
  const list = eventsOn(today, dated).filter((e) => !/^wanderer-late-hh/.test(e.id || ""));
  if (!list.length) return "";
  return `${CAL_CSS}<section class="band"><div class="wrap">
  <div class="head"><h2>Today in McGinley</h2><p><a href="/events">The full calendar</a></p></div>
  <ul class="evlist">${list.map((e) => evItem(e, esc, siteFor(d))).join("")}</ul>
</div></section>`;
}

// "12 minutes": what's a short walk from McGinley. Walk times measured on foot from Montgomery & Bergen.
const WALK = [
  { name: "The Loew's Jersey Theatre", min: 12, addr: "54 Journal Square", lat: 40.7319, lng: -74.0633, type: "PerformingArtsTheater",
    blurb: "The 1929 Wonder Theatre, reopened in November 2026 after a $130 million restoration. About 150 shows a year: concerts, comedy, touring productions and community programming. Directly across the street from the PATH." },
  { name: "Journal Square PATH", min: 12, addr: "Journal Square", lat: 40.7331, lng: -74.0631, type: "TrainStation",
    blurb: "Across the street from the Loew's. Trains to World Trade Center and 33rd St, and you usually get a seat." },
  { name: "BRBQ", min: 12, addr: "532 Summit Ave, Journal Square Urby", lat: 40.7334, lng: -74.0644, type: "Restaurant", cuisine: "Korean-American",
    blurb: "Korean-American wood-fired grill with brunch, dinner, a central bar and an outdoor terrace. From the team behind DOMODOMO and ONDO." },
  { name: "Cangiano's Marketplace", min: 12, addr: "531 Summit Ave, Journal Squared", lat: 40.7340, lng: -74.0648, type: "Restaurant", cuisine: "Italian",
    blurb: "Italian specialty market and sandwich shop with roots in a 1919 Bensonhurst pork store. The second Jersey City location after Hamilton Park." },
  { name: "Korai Kitchen", min: 12, addr: "576 Summit Ave", lat: 40.7358, lng: -74.0656, type: "Restaurant", cuisine: "Bangladeshi",
    blurb: "Jersey City's first Bangladeshi restaurant, run by chef Nur-E Gulshan Rahman and her daughter, Nur-E Farhana. Mom cooks, and she was a 2024 James Beard semifinalist for Best Chef: Mid-Atlantic. Three stars from The New York Times in 2025. Book ahead." },
  { name: "Mezcal Kitchen", min: 12, addr: "665 Newark Ave", lat: 40.7378, lng: -74.0592, type: "Restaurant", cuisine: "Mexican",
    blurb: "Mexican kitchen and bar near Five Corners, with late hours on weekends and live music." },
  { name: "India Square", min: 16, addr: "Newark Ave", lat: 40.7417, lng: -74.0573, type: "Place",
    blurb: "Blocks of South Asian restaurants, sweet shops and grocers." },
];
const WALK_HOME = { lat: 40.7222, lng: -74.0693 };

function walkable(url, d) {
  const bl = (name, label) => { const n = fold(name); const b = d.businesses.find((x) => fold(x.name).startsWith(n));
    return b ? `<a href="/business/${esc(b.slug)}">${esc(label || b.name)}</a>` : esc(label || name); };
  const body = `<style>
.walkhero{background:#062a1c;color:#fff}.walkhero .wrap{padding-block:clamp(56px,9vw,110px) clamp(36px,5vw,56px)}
.walkhero h1{color:#fff;font-size:clamp(44px,7.4vw,104px);line-height:.9;letter-spacing:-.03em}.walkhero h1 span{color:var(--sign)}
.walkhero .lede{color:#c9d8cf;margin-top:22px;max-width:46ch}
#walkmap{height:460px;border-bottom:1px solid var(--line)}
.show{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:8px}
.show div{background:var(--ink);color:#fff;border-radius:12px;padding:22px 24px}.show b{display:block;font:800 13px/1 Overpass,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:var(--sign);margin-bottom:8px}
.show p{margin:0}.show a{color:#fff}
.wgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:14px}
.wcard{border:1px solid var(--line);border-radius:12px;padding:20px 22px;background:#fff}
.wcard .mins{font:900 14px/1 Overpass,sans-serif;color:var(--brick);letter-spacing:.04em}.wcard h3{margin:8px 0 2px}.wcard .m{color:var(--grey);font-size:15px;margin-bottom:8px}.wcard p{margin:0;font-size:16px}
.leaflet-tooltip.mt{background:var(--brick);color:#fff;border:0;font:800 12px Overpass,sans-serif;padding:3px 7px;box-shadow:none}.leaflet-tooltip.mt:before{display:none}
.then{background:var(--wash,#f6f2ea)}.thengrid{display:grid;grid-template-columns:1fr 1fr;gap:18px}.thengrid figure{margin:0}.thengrid img{width:100%;height:auto;border-radius:6px;display:block;filter:sepia(.12)}.thengrid figcaption{font-size:14px;color:var(--grey);margin-top:8px}
@media(max-width:640px){.show{grid-template-columns:1fr}#walkmap{height:360px}.thengrid{grid-template-columns:1fr}}
</style>
<section class="walkhero"><div class="wrap">
  <p class="where">McGinley Square, Jersey City</p>
  <h1>12 minutes to the Loew's.<br><span>12 minutes to the PATH.</span></h1>
  <p class="lede">McGinley Square is a 12-minute walk from Journal Square. The Loew's, the PATH and some of the best new restaurants in Jersey City are right there, and you don't have to live on top of the crowds.</p>
</div></section>
<section class="band then"><div class="wrap">
  <div class="head"><h2>Same walk, 1940s</h2><p>Journal Square has been the night out for a century. Look for the tall yellow Loew's sign.</p></div>
  <div class="thengrid"><figure><a href="https://ark.digitalcommonwealth.org/ark:/50959/6w924p753" rel="noopener"><img src="https://iiif.digitalcommonwealth.org/iiif/2/commonwealth:6w924p76c/full/1200,/0/default.jpg" width="1200" height="760" alt="Journal Square and the Loew's Jersey Theatre sign, ca. 1930-1945." loading="lazy"></a><figcaption>Journal Square and the Loew's Jersey Theatre sign, ca. 1930-1945.</figcaption></figure><figure><a href="https://ark.digitalcommonwealth.org/ark:/50959/d791sm514" rel="noopener"><img src="https://iiif.digitalcommonwealth.org/iiif/2/commonwealth:d791sm52d/full/1200,/0/default.jpg" width="1200" height="763" alt="Traffic and buses on Journal Square, ca. 1930-1945." loading="lazy"></a><figcaption>Traffic and buses on Journal Square, ca. 1930-1945.</figcaption></figure></div>
  <p class="src">Tichnor Bros. postcards, Boston Public Library, no known restrictions.</p>
</div></section>
<div id="walkmap" role="img" aria-label="Map of walking times from McGinley Square to the Loew's, the PATH and Journal Square restaurants"></div>
<section class="band"><div class="wrap">
  <div class="show">
    <div><b>Before the show</b><p>Dinner in McGinley, 12 minutes from the theatre doors: ${["Krewe", "ITA Italian Kitchen", "Café Alyce"].map((n) => bl(n)).join(", ")}, or pizza at ${bl("The Wanderer")}. <a href="/restaurants">All restaurants</a></p></div>
    <div><b>After the show</b><p>Walk back for a drink: ${["Astor Bar", "The Wanderer", "Wing Bar"].map((n) => bl(n)).join(", ")}, or live jazz at ${bl("Moore's Lounge")}.</p></div>
  </div>
</div></section>
<section class="band"><div class="wrap">
  <div class="head"><h2>All a short walk</h2><p>Measured on foot from Montgomery &amp; Bergen.</p></div>
  <div class="wgrid">${WALK.map((w) => `<article class="wcard"><div class="mins">${w.min} MIN WALK</div><h3>${w.url ? `<a href="${esc(w.url)}" rel="noopener">${esc(w.name)}</a>` : esc(w.name)}</h3><div class="m">${esc(w.addr)}</div><p>${esc(w.blurb)}</p></article>`).join("")}</div>
</div></section>
<section class="band"><div class="wrap">
  <div class="head"><h2>Right here in McGinley</h2><p>McGinley Square has a Walk Score of 93, the second most walkable neighborhood in Jersey City.</p></div>
  <div class="wgrid">
    <article class="wcard"><div class="mins">IN MCGINLEY</div><h3>Eat</h3><p>${["Our Hero", "Venti", "Guac Time", "Jersey Banh Mi", "Marty's", "Jersey Pizza Shop"].map((n) => bl(n)).join(", ")} and more on the <a href="/restaurants">restaurant list</a>.</p></article>
    <article class="wcard"><div class="mins">IN MCGINLEY</div><h3>Drink</h3><p>${["Astor Bar", "Wing Bar", "The Wanderer"].map((n) => bl(n)).join(", ")}. Live jazz at ${bl("Moore's Lounge")}.</p></article>
    <article class="wcard"><div class="mins">IN MCGINLEY</div><h3>Coffee</h3><p>${["Incontro Caffe", "Hidden Grounds", "Clo Coffee"].map((n) => bl(n)).join(", ")}.</p></article>
  </div>
  <p style="margin-top:26px"><a class="btn pri" href="/directory">Everything in McGinley</a> <a class="btn sec" href="/living-here">Living here: your questions answered</a></p>
</div></section>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<script>(function(){var H=${JSON.stringify(WALK_HOME)},W=${JSON.stringify(WALK.map(({ name, min, addr, lat, lng }) => ({ name, min, addr, lat, lng }))).replace(/</g, "\\u003c")};
var m=L.map("walkmap",{scrollWheelZoom:false});L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap contributors"}).addTo(m);
var pts=[[H.lat,H.lng]];L.circleMarker([H.lat,H.lng],{radius:11,color:"#1b1d1f",weight:3,fillColor:"#ffcd2e",fillOpacity:1}).addTo(m).bindPopup("<b>McGinley Square</b><br>Montgomery &amp; Bergen. Start here.");
W.forEach(function(w){L.polyline([[H.lat,H.lng],[w.lat,w.lng]],{color:"#8a2b1d",weight:2,opacity:.55,dashArray:"4 6"}).addTo(m);
L.circleMarker([w.lat,w.lng],{radius:8,color:"#fff",weight:2,fillColor:"#8a2b1d",fillOpacity:1}).addTo(m).bindPopup("<b>"+w.name+"</b><br>"+w.addr+"<br><b>"+w.min+" min walk</b> from McGinley").bindTooltip(w.min+" min",{permanent:true,direction:"right",className:"mt",offset:[8,0]});pts.push([w.lat,w.lng]);});
m.fitBounds(pts,{padding:[40,40]});})();</script>`;
  return page({ url, path: "/12-minutes", title: "12 minutes to the Loew's Jersey Theatre and the Journal Square PATH | McGinley Square, Jersey City",
    description: "McGinley Square is a 12-minute walk to the Loew's Jersey Theatre, the Journal Square PATH, BRBQ, Cangiano's, Korai Kitchen and Mezcal Kitchen. Dinner before the show, drinks after, all in walking distance.",
    body, jsonld: { "@context": "https://schema.org", "@type": "ItemList", name: "Walkable from McGinley Square, Jersey City",
      itemListElement: WALK.map((w, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": w.type, name: w.name, address: w.addr + ", Jersey City, NJ", ...(w.cuisine ? { servesCuisine: w.cuisine } : {}) } })) } });
}

// ---------- What's being built ----------
// Pins: project lat/lng, else a matching business or space record, else Nominatim (cached in the "geo" store, max 3 lookups per render).
async function projectPins(d) {
  const st = getStore("geo"); let looked = 0; const out = {};
  for (const p of PROJECTS) {
    if (p.lat) { out[p.id] = [p.lat, p.lng]; continue; }
    const f = fold(p.address), hit = [...d.businesses, ...d.spaces].find((b) => b.lat && (fold(b.name || "") === f || fold(b.address || "").startsWith(f)));
    if (hit) { out[p.id] = [hit.lat, hit.lng]; continue; }
    const key = "proj-" + p.id;
    try { const c = await st.get(key, { type: "json" }); if (c) { out[p.id] = c; continue; } } catch {}
    if (looked >= 3) continue;
    if (looked) await new Promise((r) => setTimeout(r, 1100));
    looked++;
    try {
      const r = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=" + encodeURIComponent((p.geoq || p.address + ", Jersey City, NJ")),
        { headers: { "User-Agent": "McGinley Square neighborhood site (mcginleysq.com)" }, signal: AbortSignal.timeout(4000) });
      const g = (await r.json())[0];
      if (g) { out[p.id] = [+g.lat, +g.lon]; await st.setJSON(key, out[p.id]); }
    } catch {}
  }
  return out;
}
const PSTAT = { open: ["Open", "#0d6b3f"], construction: ["Under construction", "#c2410c"], approved: ["Approved", "#8a2b1d"], city: ["City project", "#0369a1"] };
function building(url, d, pins) {
  const fmt = (s) => { const [y, m, dd] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, dd)).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" }); };
  const order = ["construction", "approved", "city", "open"];
  const list = [...PROJECTS].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  const body = `<style>
.bhero{background:#062a1c;color:#fff}.bhero .wrap{padding-block:clamp(56px,9vw,110px) clamp(36px,5vw,56px)}.bhero h1{color:#fff;font-size:clamp(40px,6.6vw,92px);line-height:.92;letter-spacing:-.03em}.bhero .lede{color:#c9d8cf;margin-top:22px;max-width:52ch}
#bmap{height:440px;border-bottom:1px solid var(--line)}
.plist{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:14px}
.pcard{border:1px solid var(--line);border-radius:12px;padding:20px 22px;background:#fff}.pcard h3{margin:10px 0 2px}.pcard .m{color:var(--grey);font-size:15px;margin-bottom:8px}.pcard p{margin:0 0 10px;font-size:16px}
.ptag{display:inline-block;font:800 12px/1 Overpass,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#fff;padding:6px 8px 4px;border-radius:4px}
.psrc{font-size:14px;color:var(--grey)}.psrc a{color:var(--grey)}
.legend{display:flex;flex-wrap:wrap;gap:14px;margin:0 0 18px;font-size:15px}.legend span{display:inline-flex;align-items:center;gap:6px}.legend i{width:12px;height:12px;border-radius:50%;display:inline-block}
</style>
<section class="bhero"><div class="wrap">
  <p class="where">McGinley Square, Jersey City</p>
  <h1>What's being built in McGinley Square</h1>
  <p class="lede">New buildings, restorations and city projects in and around the square: what each one is, where it stands, and where the information came from. Last checked ${esc(fmt(CHECKED))}.</p>
</div></section>
<div id="bmap" role="img" aria-label="Map of development projects in McGinley Square"></div>
<section class="band"><div class="wrap">
  <div class="legend">${Object.values(PSTAT).map(([l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join("")}</div>
  <div class="plist">${list.map((p) => { const [l, c] = PSTAT[p.status]; return `<article class="pcard" id="${esc(p.id)}"><span class="ptag" style="background:${c}">${l}</span><h3>${esc(p.name)}</h3><div class="m">${esc(p.address === p.name ? "" : p.address)}${p.address === p.name ? "" : " · "}${esc(p.statusText)}</div><p>${esc(p.what)}</p><div class="psrc">Source: ${p.sources.map(([t, h]) => `<a href="${esc(h)}" rel="noopener">${esc(t)}</a>`).join(", ")}</div></article>`; }).join("")}</div>
  <p style="margin-top:26px">Know about a project we're missing, or see work start on a site? <a href="/map">Tell us on the map</a>. Big plans that never got built, like the 2014 Saint Peter's tower, are on the <a href="/history">history page</a>.</p>
</div></section>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<script>(function(){var P=${JSON.stringify(list.filter((p) => pins[p.id]).map((p) => ({ id: p.id, n: p.name, s: p.statusText, c: PSTAT[p.status][1], ll: pins[p.id] }))).replace(/</g, "\\u003c")},H=${JSON.stringify(WALK_HOME)};
var m=L.map("bmap",{scrollWheelZoom:false});L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap contributors"}).addTo(m);
var pts=[[H.lat,H.lng]];L.circleMarker([H.lat,H.lng],{radius:7,color:"#1b1d1f",weight:2,fillColor:"#ffcd2e",fillOpacity:1}).addTo(m).bindTooltip("McGinley Square");
P.forEach(function(p){L.circleMarker(p.ll,{radius:10,color:"#fff",weight:2,fillColor:p.c,fillOpacity:1}).addTo(m).bindPopup("<b><a href='#"+p.id+"'>"+p.n+"</a></b><br>"+p.s);pts.push(p.ll);});
m.fitBounds(pts,{padding:[40,40],maxZoom:16});})();</script>`;
  return page({ url, path: "/whats-being-built", title: "McGinley Square development: what's being built in 2026 | Jersey City",
    description: "Every new building, restoration and city project in McGinley Square, Jersey City: 829 Bergen Ave, 712 Bergen Ave, 250 Fairmount Ave, Orchard at 55 Orchard St, the 128 Glenwood garden and more, with status and sources.",
    body, jsonld: { "@context": "https://schema.org", "@type": "ItemList", name: "Development projects in McGinley Square, Jersey City",
      itemListElement: list.map((p, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "Place", name: p.name, description: p.what, address: p.address + ", Jersey City, NJ", ...(pins[p.id] ? { geo: { "@type": "GeoCoordinates", latitude: pins[p.id][0], longitude: pins[p.id][1] } } : {}) } })) } });
}

// ---------- Photo spots ----------
function photoSpots(url, d) {
  const today = new Date().toISOString().slice(0, 10), fold = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const list = PHOTO_SPOTS.filter((s) => !s.until || s.until >= today).map((s) => {
    const hit = s.at && d.businesses.find((b) => b.lat && fold(b.name).startsWith(fold(s.at)));
    return hit ? { ...s, lat: hit.lat, lng: hit.lng } : s;
  });
  const body = `<style>
.phero{background:#2a0614;color:#fff}.phero .wrap{padding-block:clamp(56px,9vw,110px) clamp(36px,5vw,56px)}.phero h1{color:#fff;font-size:clamp(40px,6.6vw,92px);line-height:.92;letter-spacing:-.03em}.phero .lede{color:#f2cfdc;margin-top:22px;max-width:52ch}
#smap{height:420px;border-bottom:1px solid var(--line)}
.slist{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:14px}
.scard{border:1px solid var(--line);border-radius:12px;padding:20px 22px;background:#fff}.scard h3{margin:8px 0 2px}.scard .m{color:var(--grey);font-size:15px;margin-bottom:8px}.scard p{margin:0 0 10px;font-size:16px}
.stag{display:inline-block;font:800 12px/1 Overpass,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#fff;background:#e1306c;padding:6px 8px 4px;border-radius:4px}
</style>
<section class="phero"><div class="wrap">
  <p class="where">McGinley Square, Jersey City</p>
  <h1>Photo spots in McGinley Square</h1>
  <p class="lede">Where to get the shot: the Paws mural, the plaza and the skyline down Montgomery at sunset from a 130-year-old brick factory. Post yours with #McGinleySquare.</p>
</div></section>
<div id="smap" role="img" aria-label="Map of photo spots in McGinley Square"></div>
<section class="band"><div class="wrap">
  <div class="slist">${list.map((s) => `<article class="scard" id="${esc(s.id)}">${s.season ? `<span class="stag">${esc(s.season)}</span>` : ""}<h3>${esc(s.name)}</h3><div class="m">${esc(s.where || "")} · Best: ${esc(s.best || "")}</div><p>${esc(s.tip || "")}</p><a href="https://www.google.com/maps/dir/?api=1&amp;destination=${s.lat},${s.lng}&amp;travelmode=walking" rel="noopener" target="_blank">Walk here</a></article>`).join("")}</div>
  <p style="margin-top:26px">Know a spot we're missing? <a href="/map">Drop a pin on the map</a>. Hungry after? <a href="/directory">Eat &amp; shop in McGinley</a>.</p>
</div></section>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<script>(function(){var P=${JSON.stringify(list.map((s) => ({ id: s.id, n: s.name, b: s.best, ll: [s.lat, s.lng] }))).replace(/</g, "\\u003c")};
var m=L.map("smap",{scrollWheelZoom:false});L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap contributors"}).addTo(m);
var pts=[];P.forEach(function(p){L.circleMarker(p.ll,{radius:10,color:"#fff",weight:2,fillColor:"#e1306c",fillOpacity:1}).addTo(m).bindPopup("<b><a href='#"+p.id+"'>"+p.n+"</a></b><br>Best: "+p.b);pts.push(p.ll);});
if(pts.length)m.fitBounds(pts,{padding:[40,40],maxZoom:17});})();</script>`;
  return page({ url, path: "/photo-spots", title: "Instagram spots in McGinley Square, Jersey City: the Paws mural, sunset views and the plaza",
    description: "The best photo spots in McGinley Square, Jersey City: the plaza tree, the Paws mural and the skyline down Montgomery St at sunset from the 1894 Borden's factory. When to go and where to stand.",
    body, jsonld: { "@context": "https://schema.org", "@type": "ItemList", name: "Photo spots in McGinley Square, Jersey City",
      itemListElement: list.map((s, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "TouristAttraction", name: s.name, description: s.tip, geo: { "@type": "GeoCoordinates", latitude: s.lat, longitude: s.lng } } })) } });
}

const html = (s, status = 200) => new Response(s, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=0, must-revalidate", "netlify-cdn-cache-control": "public, max-age=600, stale-while-revalidate=3600" } });

export default async (req, context) => {
  const u = new URL(req.url);
  const url = (process.env.URL || u.origin).replace(/\/$/, "");
  const path = u.pathname.replace(/\/+$/, "") || "/";
  if (path === "/robots.txt") return new Response(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${url}/sitemap.xml\n`, { headers: { "content-type": "text/plain" } });
  const d = await loadData();
  if (path === "/sitemap.xml") {
    const urls = ["/", "/events", "/living-here", "/12-minutes", "/whats-being-built", "/photo-spots", "/directory", "/history", "/open-a-business", "/open-a-business/money", ...CAT_PAGES.filter((x) => d.businesses.some((b) => b.category === x.cat)).map((x) => "/" + x.path), "/map", ...d.businesses.map((b) => "/business/" + b.slug), ...d.spaces.map((s) => "/space/" + s.slug)];
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((p) => `<url><loc>${esc(url + p)}</loc></url>`).join("")}</urlset>`,
      { headers: { "content-type": "application/xml", "netlify-cdn-cache-control": "public, max-age=3600" } });
  }
  if (path === "/") return html(home(url, d, await loadEvents()));
  if (path === "/events") return html(eventsPage(url, d, await loadEvents()));
  if (path === "/directory") return html(directory(url, d));
  if (path === "/history") return html(history(url));
  if (path === "/living-here") return html(living(url, d));
  if (path === "/12-minutes") return html(walkable(url, d));
  if (path === "/whats-being-built") return html(building(url, d, await projectPins(d)));
  if (path === "/photo-spots") return html(photoSpots(url, d));
  if (path === "/open-a-business") return html(openBusiness(url, d));
  if (path === "/open-a-business/money") return html(moneyPage(url));
  const cp = CAT_PAGES.find((x) => "/" + x.path === path);
  if (cp) return html(categoryPage(url, d, cp));
  if (path.startsWith("/business/")) { const b = d.businesses.find((x) => x.slug === context.params?.slug); return b ? html(business(url, d, b)) : html(notFound(url, path), 404); }
  if (path.startsWith("/space/")) { const s = d.spaces.find((x) => x.slug === context.params?.slug); return s ? html(space(url, d, s)) : html(notFound(url, path), 404); }
  return html(notFound(url, path), 404);
};

export const config = { path: ["/", "/events", "/living-here", "/12-minutes", "/whats-being-built", "/photo-spots", "/directory", "/history", "/business/:slug", "/open-a-business", "/open-a-business/money", "/space/:slug", "/sitemap.xml", "/robots.txt",
  "/restaurants", "/bars", "/coffee-and-bakeries", "/grocery-stores", "/shopping", "/barbers-and-salons", "/gyms", "/services", "/schools-and-community"] };
