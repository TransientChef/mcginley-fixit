import { getStore } from "@netlify/blobs";
import NEEDS from "../../public/data/needs.json";
import NIGHT from "../seed/nightmap.json";

// Server-rendered public site: real HTML for people and for search engines, built from live data.
// Pages: /  /directory  /business/:slug  /open-a-business  /space/:slug  /sitemap.xml  /robots.txt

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
// One page per search people actually type: "restaurants in McGinley Square", "bars in McGinley Square"...
const CAT_PAGES = [
  { path: "restaurants", cat: "Food", h1: "Restaurants in McGinley Square", noun: "restaurants and places to eat" },
  { path: "bars", cat: "Bar & nightlife", h1: "Bars in McGinley Square", noun: "bars and pubs" },
  { path: "coffee-and-bakeries", cat: "Café & bakery", h1: "Coffee and bakeries in McGinley Square", noun: "coffee shops and bakeries" },
  { path: "grocery-stores", cat: "Grocery & market", h1: "Grocery stores and markets in McGinley Square", noun: "grocery stores, delis and markets" },
  { path: "shopping", cat: "Shopping", h1: "Shopping in McGinley Square", noun: "shops" },
  { path: "barbers-and-salons", cat: "Health & beauty", h1: "Barbers, salons and health in McGinley Square", noun: "barbers, salons, pharmacies and health offices" },
  { path: "gyms", cat: "Fitness", h1: "Gyms in McGinley Square", noun: "gyms and fitness studios" },
  { path: "services", cat: "Services", h1: "Banks and services in McGinley Square", noun: "banks, phone stores, post office and other services" },
];
const catPath = (c) => { const x = CAT_PAGES.find((p) => p.cat === c); return x ? "/" + x.path : "/directory#" + catSlug(c); };

async function loadData() {
  const places = getStore("places"), reports = getStore("reports");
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
  <nav aria-label="Main"><a href="/directory">Eat &amp; shop</a><a href="/open-a-business">Open a business</a><a href="/map">Map</a><a class="report" href="/map">Report a problem</a></nav>
</div></header>
<main id="main">${body}</main>
<footer class="foot"><div class="wrap">
  <p class="fbrand">McGinley Square, Jersey City, New Jersey</p>
  <p>An independent neighborhood guide, built and run by people who live and work here. Not affiliated with the McGinley Square Special Improvement District or the City of Jersey City.</p>
  <p class="fl"><a href="/directory">Eat &amp; shop</a><a href="/open-a-business">Open a business</a><a href="/map">Map</a><a href="/map">Report a problem</a></p>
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
nav{display:flex;gap:6px 22px;flex-wrap:wrap;margin-left:auto;align-items:center}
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
.hero .facts div{font-size:14px;white-space:nowrap}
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
  <g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) scale(1.55)" class="signs">
    <rect x="-5" y="-70" width="10" height="200" rx="2" fill="#7b8580"/>
    <g transform="translate(0 -40)"><rect x="-150" y="-20" width="300" height="40" rx="6" fill="#0b5d3b" stroke="#fff" stroke-width="2.5"/>
    <text y="10" text-anchor="middle" font-family="Overpass, sans-serif" font-weight="900" font-size="25" fill="#fff">Bergen Av</text></g>
    <g transform="translate(0 22) rotate(-9)"><rect x="-140" y="-20" width="280" height="40" rx="6" fill="#0b5d3b" stroke="#fff" stroke-width="2.5"/>
    <text y="10" text-anchor="middle" font-family="Overpass, sans-serif" font-weight="900" font-size="24" fill="#fff">Montgomery St</text></g>
  </g></svg>`;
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
  <div class="m">${[s.ptype, s.sqft ? s.sqft + " sq ft" : "", s.asking].filter(Boolean).map(esc).join(", ")}</div>
  ${fits.length ? `<div class="fit">Good fit for ${esc(fits.join(" or ").toLowerCase())}</div>` : ""}</a>`;
};

// ---------- Pages ----------
function home(url, d) {
  const byCat = CAT_ORDER.map((c) => [c, d.businesses.filter((b) => b.category === c).length]).filter(([, n]) => n);
  const lights = d.openReports.filter((r) => /light|lamp/i.test(r.category)).length;
  const body = `
<section class="hero"><div class="wrap heroin"><div class="htext">
  <p class="where">Jersey City, New Jersey</p>
  <h1>McGinley<br>Square</h1>
  <p class="lede">The crossroads of Jersey City, where Bergen Avenue meets Montgomery Street. Every dot is a street light on the square.</p>
  <div class="btns"><a class="btn sign" href="/directory">Find a place to eat or shop</a><a class="btn ghost" href="/open-a-business">See open storefronts</a></div>
  <div class="facts"><div><b>${d.businesses.length}</b>businesses</div><div><b>${d.spaces.length}</b>storefronts for lease</div><div><b>${NIGHT.lights.length}</b>street lights</div><div><b>10 min</b>to Journal Square PATH</div></div>
</div><figure class="nightfig">${nightMap()}<figcaption>All ${NIGHT.lights.length} street lights on the square, mapped by hand.</figcaption></figure></div></section>

<section class="band"><div class="wrap">
  <div class="head"><h2>Eat, drink and shop</h2><p><a href="/directory">See all ${d.businesses.length} businesses</a></p></div>
  <div class="cats">${byCat.map(([c, n]) => `<a class="cat" href="${catPath(c)}" style="--c:${CAT_COLOR[c]}"><span class="ic">${sym(c)}</span><span class="n">${n}</span><b>${esc(c)}</b></a>`).join("")}</div>
</div></section>

<section class="band lease"><div class="wrap">
  <div class="head"><h2>Open a business here</h2><p><a href="/open-a-business" style="color:var(--ink)">All storefronts and what the neighborhood needs</a></p></div>
  <p class="lede" style="color:var(--ink)">Thousands of renters, a university and two of the city's busiest avenues meet at this corner. These spaces are open now.</p>
  <div class="spaces" style="margin-top:22px">${d.spaces.length ? d.spaces.map(spaceCard).join("") : `<p>New listings are on the way. <a href="/map">Check the map</a>.</p>`}</div>
  <ul class="needs">${NEEDS.slice(0, 6).map((n) => `<li><b>${esc(n.type)}</b><span>${esc(n.why)}</span></li>`).join("")}</ul>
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
    <p>The neighborhood keeps its old bones. 641 Montgomery Street, home to Café Alyce, The Wanderer and One World Pizza, is the 1894 Borden's Condensed Milk Factory.</p>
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
  ${groups.map(([c, list]) => `<section class="dgroup" data-group><h2 id="${catSlug(c)}"><span class="dot" style="background:${CAT_COLOR[c]};width:18px;height:18px"></span><a href="${catPath(c)}" style="color:inherit;text-decoration:none">${esc(c)}</a></h2>
    <ul class="dlist">${list.map((b) => `<li data-s="${esc((b.name + " " + c + " " + (b.blurb || "") + " " + (b.address || "")).toLowerCase())}"><a href="/business/${esc(b.slug)}">${esc(b.name)}</a><div class="m">${esc(b.address || "McGinley Square")}</div></li>`).join("")}</ul></section>`).join("")}
  <p style="margin-top:36px">Missing a place? <a href="/map">Add it on the map</a>.</p>
</div>
<script>{const q=document.getElementById('q');q.addEventListener('input',()=>{const v=q.value.trim().toLowerCase();document.querySelectorAll('[data-group]').forEach(g=>{let any=0;g.querySelectorAll('li').forEach(li=>{const m=!v||li.dataset.s.includes(v);li.hidden=!m;any+=m});g.hidden=!any})})}</script>`;
  return page({ url, path: "/directory", title: "McGinley Square businesses: restaurants, bars, shops, services",
    description: `All ${d.businesses.length} businesses in McGinley Square, Jersey City: restaurants, bars, cafés, groceries, barbers, gyms and services around Bergen Ave and Montgomery St.`,
    body, jsonld: { "@context": "https://schema.org", "@type": "ItemList", name: "McGinley Square businesses",
      itemListElement: d.businesses.map((b, i) => ({ "@type": "ListItem", position: i + 1, url: `${url}/business/${b.slug}`, name: b.name })) } });
}

function categoryPage(url, d, cp) {
  const list = d.businesses.filter((b) => b.category === cp.cat);
  const others = CAT_PAGES.filter((x) => x.path !== cp.path && d.businesses.some((b) => b.category === x.cat));
  const body = `<div class="wrap" style="padding-block:clamp(36px,5vw,64px)">
  <p class="crumb"><a href="/directory">Eat &amp; shop</a> / ${esc(cp.cat)}</p>
  <h1 style="font-size:clamp(38px,6vw,68px)">${esc(cp.h1)}</h1>
  <p class="lede">${list.length} ${esc(cp.noun)} around Bergen Avenue and Montgomery Street in Jersey City.</p>
  <ul class="dlist" style="margin-top:24px">${list.map((b) => `<li><a href="/business/${esc(b.slug)}">${esc(b.name)}</a><div class="m">${esc(b.address || "McGinley Square")}</div>${b.blurb ? `<div style="font-size:15px">${esc(b.blurb)}</div>` : ""}</li>`).join("")}</ul>
  <p style="margin-top:30px">Own one of these, or one that's missing? <a href="/map">Add or update it on the map</a>.</p>
  <h2 style="font-size:26px;margin-top:40px">More in McGinley Square</h2>
  <p class="fl" style="display:flex;gap:10px 20px;flex-wrap:wrap">${others.map((x) => `<a href="/${x.path}">${esc(x.h1.replace(" in McGinley Square", ""))}</a>`).join("")}<a href="/open-a-business">Retail space for lease</a></p>
</div>`;
  return page({ url, path: "/" + cp.path, title: `${cp.h1}, Jersey City`,
    description: `${list.length} ${cp.noun} in McGinley Square, Jersey City: ${list.slice(0, 6).map((b) => b.name).join(", ")}${list.length > 6 ? " and more" : ""}.`.slice(0, 300),
    body, jsonld: { "@context": "https://schema.org", "@type": "ItemList", name: `${cp.h1}, Jersey City`,
      itemListElement: list.map((b, i) => ({ "@type": "ListItem", position: i + 1, url: `${url}/business/${b.slug}`, name: b.name })) } });
}

function business(url, d, b) {
  const site = httpsOnly(b.website);
  const ig = b.instagram ? `https://instagram.com/${encodeURIComponent(b.instagram)}` : "";
  const mapHref = `/map#at-${b.lat.toFixed(6)}_${b.lng.toFixed(6)}`;
  const body = `<div class="wrap detail"><div>
  <p class="crumb"><a href="/directory">Eat &amp; shop</a> / <a href="${catPath(b.category)}">${esc(b.category)}</a></p>
  <h1 style="font-size:clamp(40px,6vw,72px)">${esc(b.name)}</h1>
  <p class="tag"><span class="dot" style="background:${CAT_COLOR[b.category] || "#475569"}"></span>${esc(b.category)} in McGinley Square, Jersey City</p>
  ${b.blurb ? `<p class="lede" style="color:var(--ink)">${esc(b.blurb)}</p>` : ""}
  <div class="btns"><a class="btn pri" href="${mapHref}">See it on the map</a>${site ? `<a class="btn sec" href="${esc(site)}" rel="noopener">Website</a>` : ""}</div>
  </div><aside class="card"><dl>
  <dt>Address</dt><dd>${esc(b.address || "McGinley Square")}, Jersey City, NJ</dd>
  ${b.hours ? `<dt>Hours</dt><dd>${esc(b.hours)}</dd>` : ""}
  ${b.phone ? `<dt>Phone</dt><dd><a href="tel:${esc(b.phone.replace(/[^\d+]/g, ""))}">${esc(b.phone)}</a></dd>` : ""}
  ${site ? `<dt>Website</dt><dd><a href="${esc(site)}" rel="noopener">${esc(site.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, ""))}</a></dd>` : ""}
  ${ig ? `<dt>Instagram</dt><dd><a href="${esc(ig)}" rel="noopener">@${esc(b.instagram)}</a></dd>` : ""}
  </dl><p style="font-size:14px;color:var(--grey);margin:16px 0 0">Is this yours? <a href="/map">Update the listing on the map</a>.</p></aside></div>`;
  const ld = { "@context": "https://schema.org", "@type": b.category === "Bar & nightlife" ? "BarOrPub" : b.category === "Food" || b.category === "Café & bakery" ? "FoodEstablishment" : "LocalBusiness",
    name: b.name, url: `${url}/business/${b.slug}`, geo: { "@type": "GeoCoordinates", latitude: b.lat, longitude: b.lng },
    address: { "@type": "PostalAddress", streetAddress: b.address || undefined, addressLocality: "Jersey City", addressRegion: "NJ", addressCountry: "US" } };
  if (b.phone) ld.telephone = b.phone;
  if (b.blurb) ld.description = b.blurb;
  const same = [site, ig].filter(Boolean); if (same.length) ld.sameAs = same;
  return page({ url, path: `/business/${b.slug}`, title: `${b.name}, ${b.category} in McGinley Square, Jersey City`,
    description: `${b.name}${b.address ? " at " + b.address : ""} in McGinley Square, Jersey City.${b.blurb ? " " + b.blurb : ""}${b.hours ? " Hours: " + b.hours + "." : ""}`.slice(0, 300), body, jsonld: ld });
}

function openBusiness(url, d) {
  const body = `<div class="lease"><div class="wrap" style="padding-block:clamp(36px,5vw,64px)">
  <h1 style="font-size:clamp(40px,6vw,72px)">Open a business in McGinley Square</h1>
  <p class="lede" style="color:var(--ink)">Thousands of renters, Saint Peter's University and two of Jersey City's busiest avenues meet here. Pick a space, tell us what you want to open, and we'll connect you with the owner or broker.</p>
  <div class="spaces" style="margin-top:28px">${d.spaces.length ? d.spaces.map(spaceCard).join("") : "<p>No spaces are listed this week. Tell us what you want to open and we'll find one.</p>"}</div>
</div></div>
<div class="wrap band"><h2>What the neighborhood needs</h2><p class="lede">There's plenty of pizza and corner markets. These are missing.</p>
  <ul class="needs">${NEEDS.map((n) => `<li><b>${esc(n.type)}</b><span>${esc(n.why)}${n.space && d.spaces.some((s) => s.address.toLowerCase() === n.space.toLowerCase()) ? ` Try <a href="/space/${esc(slugify(n.space))}">${esc(n.space)}</a>.` : ""}</span></li>`).join("")}</ul>
</div>`;
  return page({ url, path: "/open-a-business", title: "Retail space for lease in McGinley Square, Jersey City: storefronts and restaurant space",
    description: `${d.spaces.length} storefronts for lease in McGinley Square, Jersey City, plus the businesses the neighborhood needs: laundromat, urgent care, sit-down restaurant, bakery and more.`, body });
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
    ${s.ptype ? `<dt>Type</dt><dd>${esc(s.ptype)}</dd>` : ""}${s.sqft ? `<dt>Size</dt><dd>${esc(s.sqft)} sq ft</dd>` : ""}
    ${s.asking ? `<dt>Asking rent</dt><dd>${esc(s.asking)}</dd>` : ""}${s.contact ? `<dt>Leasing contact</dt><dd>${esc(s.contact)}</dd>` : ""}
    ${link ? `<dt>Full listing</dt><dd><a href="${esc(link)}" rel="noopener">View the broker's listing</a></dd>` : ""}
  </dl><div class="btns"><a class="btn sec" href="/map#at-${s.lat.toFixed(6)}_${s.lng.toFixed(6)}">See it on the map</a></div></aside></div>
<script>{const f=document.getElementById('interest'),st=document.getElementById('st'),v=id=>document.getElementById(id).value;
f.addEventListener('submit',async e=>{e.preventDefault();st.className='';st.textContent='Sending…';
try{const r=await fetch('/api/places/${encodeURIComponent(s.id)}/interest',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:v('n'),contact:v('c'),business:v('b'),message:v('msg'),website2:v('hp')})});
const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Could not send. Try again.');st.className='ok';st.textContent='Sent. We\\'ll reach out within a couple of business days.';f.reset();}
catch(err){st.className='err';st.textContent=err.message;}})}</script>`;
  return page({ url, path: `/space/${s.slug}`, title: `${s.address}: ${s.ptype || "storefront"} for lease in McGinley Square, Jersey City`,
    description: `${s.headline || "Commercial space for lease"} at ${s.address}, McGinley Square, Jersey City.${s.sqft ? " " + s.sqft + " sq ft." : ""}${s.asking ? " " + s.asking + "." : ""}`.slice(0, 300), body });
}

function notFound(url, path) {
  return page({ url, path, title: "Not found: McGinley Square", description: "That page isn't here.", noindex: true,
    body: `<div class="wrap band"><h1 style="font-size:52px">That page isn't here.</h1><p class="lede">It may have closed or moved.</p><div class="btns"><a class="btn pri" href="/directory">Browse all businesses</a><a class="btn sec" href="/">Home</a></div></div>` });
}

const html = (s, status = 200) => new Response(s, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=0, must-revalidate", "netlify-cdn-cache-control": "public, max-age=600, stale-while-revalidate=3600" } });

export default async (req, context) => {
  const u = new URL(req.url);
  const url = (process.env.URL || u.origin).replace(/\/$/, "");
  const path = u.pathname.replace(/\/+$/, "") || "/";
  if (path === "/robots.txt") return new Response(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${url}/sitemap.xml\n`, { headers: { "content-type": "text/plain" } });
  const d = await loadData();
  if (path === "/sitemap.xml") {
    const urls = ["/", "/directory", "/open-a-business", ...CAT_PAGES.filter((x) => d.businesses.some((b) => b.category === x.cat)).map((x) => "/" + x.path), "/map", ...d.businesses.map((b) => "/business/" + b.slug), ...d.spaces.map((s) => "/space/" + s.slug)];
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((p) => `<url><loc>${esc(url + p)}</loc></url>`).join("")}</urlset>`,
      { headers: { "content-type": "application/xml", "netlify-cdn-cache-control": "public, max-age=3600" } });
  }
  if (path === "/") return html(home(url, d));
  if (path === "/directory") return html(directory(url, d));
  if (path === "/open-a-business") return html(openBusiness(url, d));
  const cp = CAT_PAGES.find((x) => "/" + x.path === path);
  if (cp) return html(categoryPage(url, d, cp));
  if (path.startsWith("/business/")) { const b = d.businesses.find((x) => x.slug === context.params?.slug); return b ? html(business(url, d, b)) : html(notFound(url, path), 404); }
  if (path.startsWith("/space/")) { const s = d.spaces.find((x) => x.slug === context.params?.slug); return s ? html(space(url, d, s)) : html(notFound(url, path), 404); }
  return html(notFound(url, path), 404);
};

export const config = { path: ["/", "/directory", "/business/:slug", "/open-a-business", "/space/:slug", "/sitemap.xml", "/robots.txt",
  "/restaurants", "/bars", "/coffee-and-bakeries", "/grocery-stores", "/shopping", "/barbers-and-salons", "/gyms", "/services"] };
