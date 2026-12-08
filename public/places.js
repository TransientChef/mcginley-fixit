// Shop Local directory + Available Spaces (vacant storefronts) + staff editor.
{
const wait = setInterval(() => { if (window.SID) { clearInterval(wait); init(window.SID); } }, 50);

function init({ map, addChip, esc, nearestAddress }) {
  const CATS = ["Food", "Café & bakery", "Bar & nightlife", "Shopping", "Grocery & market", "Services", "Health & beauty", "Fitness", "Community", "Other"];
  const CAT_COLOR = { "Food": "#c2410c", "Café & bakery": "#92400e", "Bar & nightlife": "#6d28d9", "Shopping": "#be185d", "Grocery & market": "#15803d", "Services": "#0369a1", "Health & beauty": "#db2777", "Fitness": "#0f766e", "Community": "#4d7c0f", "Other": "#475569" };
  const LABEL = { "Food": "Restaurants", "Grocery & market": "Markets & bodegas", "Community": "Schools, kids & community" };
  const lab = (c) => LABEL[c] || c;
  const CAT_GLYPH = { "Food": "F", "Café & bakery": "C", "Bar & nightlife": "B", "Shopping": "S", "Grocery & market": "G", "Services": "Sv", "Health & beauty": "H", "Fitness": "Fi", "Community": "Co", "Other": "•" };
  const VSTAT = { vacant: ["Vacant", "#d62d20"], outreach: ["Owner outreach", "#e07b00"], leasing: ["Leasing", "#2b6cff"], filled: ["Filled", "#1f9d55"] };
  const USES = ["Retail", "Restaurant", "Office", "Mixed", "Other"];
  const PTYPES = ["Storefront", "Restaurant-ready", "Office / upper floor", "Lot / development", "Other"];
  let key = ""; try { key = sessionStorage.getItem("sidKey") || ""; } catch {}
  const staff = location.hash === "#staff" || !!key;
  const $ = (id) => document.getElementById(id);
  const safeUrl = (u) => (/^https:\/\//i.test(u || "") ? u : "");

  // Small white line symbols (24x24 grid) per category, drawn inside the colored pin.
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
  // Health & beauty covers salons and medical: pharmacies get a pill, doctors/dentists/clinics a medical cross, salons keep the scissors.
  const SYM_PILL = '<rect x="3.5" y="8.5" width="17" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M9.5 9.5l5 5"/>';
  const SYM_PAW = '<circle cx="7" cy="9" r="1.8"/><circle cx="10.5" cy="5.5" r="1.8"/><circle cx="14.5" cy="5.5" r="1.8"/><circle cx="18" cy="9" r="1.8"/><path d="M8.5 16.5c0-2.5 1.6-4.5 3.5-4.5s3.5 2 3.5 4.5c0 1.8-1.5 2.5-3.5 2.5s-3.5-.7-3.5-2.5z"/>';
  const SYM_SHIRT = '<path d="M8 4l-4 3 2 3 2-1v11h8V9l2 1 2-3-4-3c-.5 1.5-2 2.5-4 2.5S8.5 5.5 8 4z"/>';
  const SYM_BANK = '<path d="M3 9l9-5 9 5M5 9v8M9.5 9v8M14.5 9v8M19 9v8M3 20h18"/>';
  const SYM_CAR = '<path d="M5 15l1.5-5h11L19 15M4 15h16v3H4zM7 18v2M17 18v2"/><circle cx="7.5" cy="15.5" r=".5"/><circle cx="16.5" cy="15.5" r=".5"/>';
  const SYM_CHURCH = '<path d="M12 2v6M9.5 4.5h5M6 21V13l6-5 6 5v8zM10 21v-4h4v4"/>';
  const SYM_SCHOOL = '<path d="M3 8l9-4 9 4-9 4zM7 10v5c0 1.5 2.5 3 5 3s5-1.5 5-3v-5M21 8v6"/>';
  const SYM_MED = '<path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z"/>';
  const symFor = (p) => {
    if (p.category === "Health & beauty") {
      const t = ((p.name || "") + " " + (p.blurb || "")).toLowerCase();
      if (/pharm|\brx\b|drug|chemist|cvs|walgreen|rite aid/.test(t)) return SYM_PILL;
      if (/\bmd\b|dds|dent|doctor|\bdr\.?\s|medical|clinic|health|physician|pediatr|urgent|internist|family health|optom|eye care/.test(t)) return SYM_MED;
    }
    const t2 = ((p.name || "") + " " + (p.blurb || "")).toLowerCase();
    if (/\bpets?\b|\bdogs?\b|doggy|\bcats?\b|groom|\bvet\b|veterin|animal|paws|bark/.test(t2)) return SYM_PAW;
    if (p.category === "Services") {
      if (/laundr|dry clean|cleaners|tailor|wash & fold|wash and fold/.test(t2)) return SYM_SHIRT;
      if (/\bbank\b|credit union|checks cashed|atm/.test(t2)) return SYM_BANK;
      if (/auto|tire|towing|car wash|mechanic/.test(t2)) return SYM_CAR;
    }
    if (p.category === "Community") {
      // Name decides first, so a day care that meets in a church ("Day care at Evangelismos Church") gets the school icon.
      const SCHOOL_RE = /school|academy|pre-?k|preschool|day ?care|child ?care|learning|montessori|kids/, CHURCH_RE = /church|chapel|parish|temple|mosque|synagogue|ministr|cathedral/;
      const nm = (p.name || "").toLowerCase();
      if (SCHOOL_RE.test(nm)) return SYM_SCHOOL;
      if (CHURCH_RE.test(nm)) return SYM_CHURCH;
      if (SCHOOL_RE.test(t2)) return SYM_SCHOOL;
      if (CHURCH_RE.test(t2)) return SYM_CHURCH;
    }
    return SYM[p.category] || SYM.Other;
  };
  const bizIcon = (p) => L.divIcon({ className: "", iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28],
    html: `<div class="bpin" style="background:${CAT_COLOR[p.category] || "#475569"}"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${symFor(p)}</svg></div>` });
  // Small yellow tag until you zoom in; the full FOR LEASE badge only at street level (zoom 18+).
  const BIGZ = 18;
  const vacIcon = (p) => map.getZoom() >= BIGZ
    ? L.divIcon({ className: "", iconSize: [58, 34], iconAnchor: [29, 34], popupAnchor: [0, -32],
        html: `<div class="vpin" style="border-color:${(VSTAT[p.status] || VSTAT.vacant)[1]}">FOR<br>LEASE</div>` })
    : L.divIcon({ className: "", iconSize: [18, 18], iconAnchor: [9, 9], popupAnchor: [0, -8],
        html: `<div class="vdot" style="border-color:${(VSTAT[p.status] || VSTAT.vacant)[1]}" title="For lease"></div>` });

  const css = document.createElement("style");
  css.textContent = `.bpin{width:30px;height:30px;border-radius:50% 50% 50% 4px;transform:rotate(-45deg);display:grid;place-items:center;color:#fff;font:800 12px Archivo,sans-serif;border:2px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.45)}
  .bpin{transform:none;border-radius:50%}
  .vpin{background:#ffcf33;color:#1d1a17;border:3px solid;border-radius:7px;font:800 11px/1.05 Archivo,sans-serif;text-align:center;padding:5px 3px;box-shadow:0 2px 8px rgba(0,0,0,.5)}
  .vdot{width:18px;height:18px;border-radius:5px;background:#ffcf33;border:3px solid;box-shadow:0 1px 4px rgba(0,0,0,.45)}
  #leaseBanner{display:none;align-items:center;gap:10px;padding:10px 14px;background:#ffcf33;color:#1d1a17;font-weight:700;cursor:pointer;border:0;width:100%;text-align:left;font-size:15px}
  #leaseBanner span{flex:1}
  .navb{flex:none;min-height:36px;border-radius:999px;border:0;padding:0 14px;font:700 14px Inter;cursor:pointer;background:#1d1a17;color:#fff}
  .navb.v{background:#ffcf33;color:#1d1a17}
  .catrow{display:flex;gap:6px;overflow-x:auto;padding:6px 0 10px}
  .catrow button{flex:none;min-height:34px;border:1px solid var(--line);border-radius:999px;background:#fff;padding:0 12px;font:500 13px Inter;cursor:pointer}
  .catrow button[aria-pressed=true]{background:#1d1a17;color:#fff;border-color:#1d1a17}
  .pl li{cursor:pointer}.pl .meta{font-size:13px;color:var(--muted)}
  .links a{display:inline-block;margin-right:10px;font-weight:600}
  .grid2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
  .seg{display:flex;gap:6px}.seg button{flex:1;min-height:44px;border:1px solid var(--line);border-radius:10px;background:#fff;font:600 14px Inter;cursor:pointer}
  .seg button[aria-pressed=true]{background:#1d1a17;color:#fff}
  .private{background:#fff7e0;border:1px dashed #e0b400;border-radius:10px;padding:2px 12px 12px;margin-top:12px}`;
  document.head.appendChild(css);

  // ---------- Header buttons ----------
  const bar = document.getElementById("bar");
  const shopBtn = document.createElement("button"); shopBtn.className = "navb"; shopBtn.textContent = "Shop local";
  const spaceBtn = document.createElement("button"); spaceBtn.className = "navb v"; spaceBtn.textContent = "Spaces for lease";
  const modes = document.getElementById("modes");
  if (modes) { modes.after(shopBtn); spaceBtn.style.display = "none"; bar.appendChild(spaceBtn); } else { bar.prepend(spaceBtn); bar.prepend(shopBtn); }
  const banner = document.createElement("button"); banner.id = "leaseBanner";
  bar.parentNode.insertBefore(banner, bar);

  // ---------- Sheets ----------
  const mk = (id, html) => { const s = document.createElement("section"); s.className = "sheet"; s.id = id; s.innerHTML = html; document.body.appendChild(s); return s; };
  const closeAll = () => document.querySelectorAll(".sheet.open").forEach((s) => s.classList.remove("open"));
  const open = (s) => { closeAll(); s.classList.add("open"); };

  const shop = mk("shopSheet", `<div style="display:flex;gap:8px;align-items:center"><h2 style="flex:1;margin:0">Shop local</h2><button class="btn alt" data-x>Close</button></div>
    <input id="q" type="search" placeholder="Search pizza, coffee, barber…" style="margin-top:10px" aria-label="Search businesses">
    <div class="catrow" id="cats2"><button aria-pressed="true" data-c="">All</button>${CATS.map((c) => `<button aria-pressed="false" data-c="${esc(c)}"><span class="bpin" style="display:inline-grid;width:18px;height:18px;border-width:1px;vertical-align:-4px;margin-right:4px;background:${CAT_COLOR[c]}"><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${SYM[c]}</svg></span>${esc(lab(c))}</button>`).join("")}</div>
    <ul class="list pl" id="bizList"></ul>
    <p class="muted">Own a business here and don't see it? <a href="#" id="suggestLink">Add your business</a></p>
    <p class="muted" style="font-size:12px">Some listings come from OpenStreetMap contributors.</p>`);
  const spaces = mk("spaceSheet", `<div style="display:flex;gap:8px;align-items:center"><h2 style="flex:1;margin:0">Spaces for lease</h2><button class="btn alt" data-x>Close</button></div>
    <p class="muted">Commercial space available in McGinley Square. Tap one, then "I'm interested" and we'll connect you with the owner or broker.</p>
    <ul class="list pl" id="vacList"></ul>
    <h3 style="font:800 18px Archivo,sans-serif;margin:18px 0 4px">What McGinley Square needs</h3>
    <p class="muted">The neighborhood wants these. Open one here and we'll help you find the space and get started.</p>
    <ul class="list" id="needList"></ul>`);
  const ed = mk("placeSheet", `<h2 id="peTitle">Add a storefront</h2><form id="pe" novalidate>
    <div class="seg" id="peKind"><button type="button" data-k="business" aria-pressed="true">Business</button><button type="button" data-k="vacancy" aria-pressed="false">Vacant storefront</button></div>
    <p class="muted" id="peWhere" style="margin-top:10px">Tap the map or use GPS to set the spot.</p>
    <div class="row" style="margin-top:0"><button type="button" class="btn alt" id="pePick">Pick on map</button><button type="button" class="btn alt" id="peGps">Use my location</button></div>
    <label for="peAddr">Address</label><input id="peAddr" maxlength="120">
    <div data-for="business">
      <label for="peName">Business name</label><input id="peName" maxlength="80">
      <label for="peCat">Category</label><select id="peCat">${CATS.map((c) => `<option value="${esc(c)}">${esc(lab(c))}</option>`).join("")}</select>
      <label for="peBlurb">What's good here (one line)</label><input id="peBlurb" maxlength="300" placeholder="e.g. Best breakfast sandwich on Bergen">
      <label for="peHours">Hours</label><input id="peHours" maxlength="160" placeholder="Mon–Sat 8am–8pm">
      <div class="grid2"><div><label for="pePhone">Phone</label><input id="pePhone" type="tel" maxlength="30"></div><div><label for="peIg">Instagram</label><input id="peIg" maxlength="40" placeholder="@handle"></div></div>
      <label for="peWeb">Website</label><input id="peWeb" maxlength="200" inputmode="url">
      <label for="peOrder">Online ordering link</label><input id="peOrder" maxlength="200" inputmode="url" placeholder="Toast, Slice, ChowNow…">
      <div id="peSubmitter"><label for="peWho">Your name and phone (kept private)</label><input id="peWho" maxlength="160"></div>
      <div id="peBizStatus" style="display:none"><label for="peBs">Listing status</label><select id="peBs"><option value="active">Active (shown)</option><option value="pending">Pending review</option><option value="closed">Closed</option></select></div>
    </div>
    <div data-for="vacancy" style="display:none">
      <label for="peHead">Public headline</label><input id="peHead" maxlength="120" placeholder="Corner retail with big windows on Montgomery">
      <div class="grid2"><div><label for="peSq">Size (sq ft)</label><input id="peSq" maxlength="20" inputmode="numeric"></div>
      <div><label for="peUse">Best use</label><select id="peUse">${USES.map((u) => `<option>${u}</option>`).join("")}</select></div></div>
      <label for="pePt">Property type</label><select id="pePt">${PTYPES.map((u) => `<option>${u}</option>`).join("")}</select>
      <label for="peLink">Listing link (LoopNet, Crexi, broker site)</label><input id="peLink" maxlength="200" inputmode="url">
      <label for="peAsk">Asking rent (optional)</label><input id="peAsk" maxlength="60" placeholder="$35/sq ft or 'Call'">
      <label for="peCon">Public leasing contact</label><input id="peCon" maxlength="160" placeholder="Broker name, phone or email">
      <label for="peVs">Status</label><select id="peVs">${Object.entries(VSTAT).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join("")}</select>
      <label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" id="peList" style="width:auto"> Advertise publicly under "Spaces for lease"</label>
      <div class="private"><p style="font-weight:700;margin:10px 0 0">Staff only (never shown publicly)</p>
        <label for="peLl">Owner / landlord and how to reach them</label><input id="peLl" maxlength="200">
        <label for="peOut">Outreach log</label><textarea id="peOut" maxlength="2000" placeholder="12/3: Left message with owner. Interested in a pop-up."></textarea></div>
    </div>
    <label for="pePhoto">Storefront photo</label><input type="file" id="pePhoto" accept="image/*" capture="environment">
    <input class="hp" id="peHp" tabindex="-1" autocomplete="off" aria-hidden="true">
    <div class="err" id="peErr" role="alert"></div>
    <div class="row"><button type="button" class="btn alt" id="peCancel">Cancel</button><button type="button" class="btn alt" id="peDel" style="display:none;color:#d62d20">Delete</button><button class="btn" id="peSave">Save</button></div>
  </form>`);
  const intr = mk("interestSheet", `<h2>I'm interested</h2><p class="muted" id="inWhat"></p>
    <p class="muted">We'll introduce you to the owner or broker and help with what it takes to open here.</p>
    <label for="inName">Your name</label><input id="inName" maxlength="80" autocomplete="name">
    <label for="inCon">Phone or email</label><input id="inCon" maxlength="120" autocomplete="email">
    <label for="inBiz">What would you open?</label><input id="inBiz" maxlength="200" placeholder="e.g. Coffee shop, barbershop, yoga studio">
    <label for="inMsg">Anything else (optional)</label><textarea id="inMsg" maxlength="1000"></textarea>
    <input class="hp" id="inHp" tabindex="-1" autocomplete="off" aria-hidden="true">
    <div class="err" id="inErr" role="alert"></div>
    <div class="row"><button type="button" class="btn alt" data-x>Cancel</button><button type="button" class="btn" id="inSend">Send</button></div>`);
  let intFor = null;
  function openInterest(p) { intFor = p; $("inWhat").textContent = (p.headline || "Storefront") + (p.address ? " · " + p.address : ""); $("inErr").textContent = ""; open(intr); }
  $("inSend").onclick = async () => {
    $("inErr").textContent = ""; $("inSend").disabled = true;
    try {
      const r = await fetch("/api/places/" + encodeURIComponent(intFor.id) + "/interest", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: $("inName").value, contact: $("inCon").value, business: $("inBiz").value, message: $("inMsg").value, website2: $("inHp").value }) });
      const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || "Couldn't send. Try again.");
      closeAll(); L.popup().setLatLng([intFor.lat, intFor.lng]).setContent(`<div class="pop"><h3>Sent.</h3><p>We'll reach out within a couple of business days.</p></div>`).openOn(map);
      ["inName", "inCon", "inBiz", "inMsg"].forEach((k) => ($(k).value = ""));
    } catch (e) { $("inErr").textContent = e.message; } finally { $("inSend").disabled = false; }
  };
  document.querySelectorAll("[data-x]").forEach((b) => (b.onclick = closeAll));
  shopBtn.onclick = () => { renderBiz(); open(shop); };
  const showSpaces = () => {
    renderVac(); open(spaces);
    const live = places.filter((p) => p.kind === "vacancy" && (staff || p.listed) && p.status !== "filled");
    if (live.length) map.fitBounds(L.latLngBounds(live.map((p) => [p.lat, p.lng])).pad(.4), { maxZoom: 18 });
  };
  spaceBtn.onclick = showSpaces;
  banner.onclick = () => (window.SID.setMode ? window.SID.setMode("lease") : showSpaces());
  window.SID.showSpaces = showSpaces;

  // ---------- Data + map layers ----------
  // Businesses cluster into numbered bubbles when zoomed out and split apart as you zoom in.
  const bizLayer = (L.markerClusterGroup ? L.markerClusterGroup({ maxClusterRadius: 38, disableClusteringAtZoom: 18, showCoverageOnHover: false, spiderfyOnMaxZoom: false,
    iconCreateFunction: (c) => L.divIcon({ className: "", iconSize: [34, 34], html: `<div class="bclu">${c.getChildCount()}</div>` }) }) : L.layerGroup()).addTo(map);
  const vacLayer = L.layerGroup().addTo(map);
  let wasBig = map.getZoom() >= BIGZ;
  map.on("zoomend", () => { const big = map.getZoom() >= BIGZ; if (big === wasBig) return; wasBig = big;
    places.forEach((p) => { if (p.kind === "vacancy" && p._m) p._m.setIcon(vacIcon(p)); }); });
  addChip("Businesses", "#c2410c", bizLayer);
  addChip("Spaces for lease", "#ffcf33", vacLayer);
  let places = [], cat = "", q = "", needs = [];
  fetch("data/needs.json", { cache: "no-cache" }).then((r) => r.json()).then((d) => { needs = d; }).catch(() => {});
  const fitsFor = (p) => needs.filter((n) => n.space && p.address && n.space.toLowerCase() === p.address.toLowerCase()).map((n) => n.type);

  const bizCard = (p) => `${p.photoId ? `<img src="/api/photo/${encodeURIComponent(p.photoId)}" alt="">` : ""}<h3>${esc(p.name)}</h3>
    <p class="muted">${esc(lab(p.category))}${p.address ? " · " + esc(p.address) : ""}</p>${p.blurb ? `<p>${esc(p.blurb)}</p>` : ""}${p.hours ? `<p class="muted">${esc(p.hours)}</p>` : ""}
    <p class="links">${p.phone ? `<a href="tel:${esc(p.phone.replace(/[^\d+]/g, ""))}">${esc(p.phone)}</a>` : ""}${safeUrl(p.website) ? `<a href="${esc(p.website)}" target="_blank" rel="noopener">Website</a>` : ""}${p.instagram ? `<a href="https://instagram.com/${encodeURIComponent(p.instagram)}" target="_blank" rel="noopener">@${esc(p.instagram)}</a>` : ""}</p>`;
  const vacCard = (p) => `${p.photoId ? `<img src="/api/photo/${encodeURIComponent(p.photoId)}" alt="">` : ""}<h3>${esc(p.headline || "Storefront for lease")}</h3>
    <p class="muted">${esc(p.address || "")}</p><p>${[esc(p.ptype || ""), p.sqft ? esc(p.sqft) + " sq ft" : "", esc(p.use || ""), p.asking ? esc(p.asking) : ""].filter(Boolean).join(" · ")}</p>
    ${fitsFor(p).length ? `<p><b>Good fit for:</b> ${esc(fitsFor(p).join(", "))}</p>` : ""}${p.contact ? `<p><b>Contact:</b> ${esc(p.contact)}</p>` : ""}${safeUrl(p.link) ? `<p class="links"><a href="${esc(p.link)}" target="_blank" rel="noopener">View full listing</a></p>` : ""}${staff ? `<p><span class="tag" style="background:${(VSTAT[p.status] || VSTAT.vacant)[1]}">${esc((VSTAT[p.status] || VSTAT.vacant)[0])}</span>${p.listed ? "" : ' <span class="muted">Not advertised</span>'}</p>${p.landlord ? `<p class="muted"><b>Owner:</b> ${esc(p.landlord)}</p>` : ""}` : ""}`;
  const popFor = (p) => () => {
    const d = document.createElement("div"); d.className = "pop";
    d.innerHTML = p.kind === "business" ? bizCard(p) : vacCard(p);
    if (p.kind === "vacancy") { const i = document.createElement("button"); i.className = "btn"; i.style.cssText = "width:100%;margin-bottom:6px;background:#1d1a17"; i.textContent = "I'm interested"; i.onclick = () => { map.closePopup(); openInterest(p); }; d.appendChild(i); }
    if (staff) { const b = document.createElement("button"); b.className = "btn alt"; b.style.width = "100%"; b.textContent = "Edit"; b.onclick = () => { map.closePopup(); openEditor(p); }; d.appendChild(b); }
    return d;
  };

  async function loadPlaces() {
    try { const r = await fetch("/api/places", { headers: staff && key ? { "x-admin-key": key } : {} }); if (!r.ok) return; places = await r.json(); } catch { return; }
    bizLayer.clearLayers(); vacLayer.clearLayers();
    for (const p of places) {
      if (p.kind === "business" && p.status !== "active" && !staff) continue;
      if (p.kind === "business" && p.status === "closed") continue;
      p._m = L.marker([p.lat, p.lng], { icon: p.kind === "business" ? bizIcon(p) : vacIcon(p), title: p.name || p.address || "Storefront", opacity: p.status === "pending" ? .55 : 1 })
        .bindPopup(popFor(p)).addTo(p.kind === "business" ? bizLayer : vacLayer);
    }
    const nLive = places.filter((p) => p.kind === "vacancy" && p.listed && p.status !== "filled").length;
    spaceBtn.textContent = `Spaces for lease (${nLive})`;
    banner.innerHTML = `<span>${nLive} commercial space${nLive === 1 ? "" : "s"} available. Open your business in McGinley Square</span><b>See spaces →</b>`;
    banner.style.display = nLive ? "flex" : "none";
    if (location.hash === "#spaces" && !spaces.dataset.auto) { spaces.dataset.auto = "1"; setTimeout(() => (window.SID.setMode ? window.SID.setMode("lease") : showSpaces()), 600); }
    if (shop.classList.contains("open")) renderBiz();
    if (spaces.classList.contains("open")) renderVac();
  }
  const goTo = (p) => {
    closeAll();
    const layer = p.kind === "business" ? bizLayer : vacLayer;
    if (!map.hasLayer(layer)) document.querySelectorAll("#bar .chip").forEach((c) => { if (c.textContent.trim().startsWith(p.kind === "business" ? "Businesses" : "Spaces for lease")) c.click(); });
    map.setView([p.lat, p.lng], 19); setTimeout(() => p._m && p._m.openPopup(), 400);
  };

  function renderBiz() {
    const ql = q.toLowerCase();
    const list = places.filter((p) => p.kind === "business" && p.status === "active" && (!cat || p.category === cat) &&
      (!ql || [p.name, p.category, lab(p.category), p.blurb, p.address].join(" ").toLowerCase().includes(ql))).sort((a, b) => a.name.localeCompare(b.name));
    $("bizList").innerHTML = list.length ? list.map((p) => `<li data-id="${esc(p.id)}">${p.photoId ? `<img src="/api/photo/${encodeURIComponent(p.photoId)}" alt="" loading="lazy">` : `<div class="bpin" style="background:${CAT_COLOR[p.category]};flex:none"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${symFor(p)}</svg></div>`}
      <div><b>${esc(p.name)}</b><div class="meta">${esc(lab(p.category))}${p.address ? " · " + esc(p.address) : ""}</div>${p.blurb ? `<div>${esc(p.blurb)}</div>` : ""}</div></li>`).join("")
      : `<li class="muted">${places.some((p) => p.kind === "business") ? "Nothing matches. Try another search." : "The directory is being built. Check back soon."}</li>`;
  }
  function renderVac() {
    const list = places.filter((p) => p.kind === "vacancy" && (staff || p.listed) && p.status !== "filled");
    $("vacList").innerHTML = list.length ? list.map((p) => `<li data-id="${esc(p.id)}">${p.photoId ? `<img src="/api/photo/${encodeURIComponent(p.photoId)}" alt="" loading="lazy">` : ""}
      <div><b>${esc(p.headline || p.address || "Storefront")}</b><div class="meta">${esc(p.ptype || "Storefront")} · ${esc(p.address || "")}${p.sqft ? " · " + esc(p.sqft) + " sq ft" : ""}${p.asking ? " · " + esc(p.asking) : ""}</div>
      ${fitsFor(p).length ? `<div class="meta"><b>Good fit:</b> ${esc(fitsFor(p).join(", "))}</div>` : ""}${p.contact ? `<div>${esc(p.contact)}</div>` : ""}${staff ? `<div><span class="tag" style="background:${(VSTAT[p.status] || VSTAT.vacant)[1]}">${esc((VSTAT[p.status] || VSTAT.vacant)[0])}</span>${p.listed ? "" : ' <span class="meta">not advertised</span>'}</div>` : ""}</div></li>`).join("")
      : `<li class="muted">No spaces listed right now.</li>`;
    const live = new Set(list.map((p) => (p.address || "").toLowerCase()));
    $("needList").innerHTML = needs.map((n) => `<li style="display:block;cursor:default"><b>${esc(n.type)}</b><div class="meta">${esc(n.why)}</div>${n.space && live.has(n.space.toLowerCase()) ? `<div style="margin-top:4px"><a href="#" data-goto="${esc(n.space)}">Good fit: ${esc(n.space)} →</a></div>` : ""}</li>`).join("");
  }
  $("bizList").onclick = $("vacList").onclick = (e) => { const li = e.target.closest("li[data-id]"); if (li) goTo(places.find((p) => p.id === li.dataset.id)); };
  $("needList").onclick = (e) => { const a = e.target.closest("[data-goto]"); if (!a) return; e.preventDefault();
    const p = places.find((x) => x.kind === "vacancy" && (x.address || "").toLowerCase() === a.dataset.goto.toLowerCase()); if (p) goTo(p); };
  $("q").oninput = (e) => { q = e.target.value; renderBiz(); };
  $("cats2").onclick = (e) => { const b = e.target.closest("[data-c]"); if (!b) return; cat = b.dataset.c; $("cats2").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); renderBiz(); };

  // ---------- Editor (staff add/edit, public "add your business") ----------
  let editing = null, kind = "business", pos = null, photo = null, picking = false;
  const pin = L.marker([0, 0], { draggable: true, icon: L.divIcon({ className: "", html: '<div style="width:22px;height:22px;border-radius:50%;background:#c2410c;border:3px solid #fff;box-shadow:0 0 0 3px #c2410c"></div>', iconSize: [22, 22] }) });
  const setPos = (ll, auto = true) => {
    pos = ll; pin.setLatLng(ll).addTo(map); $("peWhere").textContent = "Spot set. Drag the orange pin to adjust.";
    if (auto && !$("peAddr").value) nearestAddress(ll).then((a) => { if (a && !$("peAddr").value) $("peAddr").value = a; });
  };
  pin.on("dragend", () => setPos(pin.getLatLng(), false));
  const setKind = (k) => {
    kind = k; $("peKind").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.k === k)));
    ed.querySelector('[data-for="business"]').style.display = k === "business" ? "" : "none";
    ed.querySelector('[data-for="vacancy"]').style.display = k === "vacancy" ? "" : "none";
  };
  $("peKind").onclick = (e) => { const b = e.target.closest("[data-k]"); if (b && !editing) setKind(b.dataset.k); };
  const F = { address: "peAddr", name: "peName", category: "peCat", blurb: "peBlurb", hours: "peHours", phone: "pePhone", instagram: "peIg", website: "peWeb", order: "peOrder",
    headline: "peHead", ptype: "pePt", link: "peLink", sqft: "peSq", use: "peUse", asking: "peAsk", contact: "peCon", landlord: "peLl", outreach: "peOut" };

  function openEditor(p, publicSuggest = false) {
    editing = p || null; photo = null; $("pe").reset(); $("peErr").textContent = "";
    $("peTitle").textContent = p ? "Edit " + (p.name || p.address || "storefront") : publicSuggest ? "Add your business" : "Add a storefront";
    $("peKind").style.display = publicSuggest || p ? "none" : "flex";
    $("peSubmitter").style.display = publicSuggest ? "" : "none";
    $("peBizStatus").style.display = staff && p && p.kind === "business" ? "" : "none";
    $("peDel").style.display = p ? "" : "none";
    setKind(p ? p.kind : "business");
    if (p) {
      for (const [k, id] of Object.entries(F)) if (p[k] !== undefined) $(id).value = k === "instagram" && p[k] ? "@" + p[k] : p[k];
      if (p.kind === "vacancy") { $("peVs").value = p.status || "vacant"; $("peList").checked = !!p.listed; }
      else $("peBs").value = p.status || "active";
      setPos(L.latLng(p.lat, p.lng), false);
    } else { pos = null; map.removeLayer(pin); }
    open(ed);
  }
  $("suggestLink").onclick = (e) => { e.preventDefault(); openEditor(null, !staff); };
  $("pePick").onclick = () => { picking = true; closeAll(); const h = document.getElementById("hint"); h.textContent = "Tap the storefront on the map"; h.style.display = "block"; };
  map.on("click", (e) => { if (!picking) return; picking = false; document.getElementById("hint").style.display = "none"; setPos(e.latlng); open(ed); });
  $("peGps").onclick = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => { const ll = L.latLng(p.coords.latitude, p.coords.longitude); setPos(ll); map.setView(ll, 19); },
    () => { $("peErr").textContent = "Couldn't get your location. Pick on the map."; }, { enableHighAccuracy: true, timeout: 12000 }) : ($("peErr").textContent = "No GPS here. Pick on the map.");
  $("peCancel").onclick = () => { closeAll(); map.removeLayer(pin); };
  $("pePhoto").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const img = await createImageBitmap(f); const s = Math.min(1, 1400 / Math.max(img.width, img.height)); const c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); photo = c.toDataURL("image/jpeg", .78);
    } catch { $("peErr").textContent = "Couldn't read that photo."; }
  };
  $("peDel").onclick = async (e) => {
    try { key = sessionStorage.getItem("sidKey") || key; } catch {}
    if (e.target.dataset.armed !== "1") { e.target.dataset.armed = "1"; e.target.textContent = "Tap again"; return; }
    const r = await fetch("/api/places/" + encodeURIComponent(editing.id), { method: "DELETE", headers: { "x-admin-key": key } });
    if (r.ok) { closeAll(); map.removeLayer(pin); loadPlaces(); } else $("peErr").textContent = "Couldn't delete. Check the staff key.";
  };
  $("pe").onsubmit = async (e) => {
    e.preventDefault(); $("peErr").textContent = "";
    try { key = sessionStorage.getItem("sidKey") || key; } catch {}
    if (!pos) return void ($("peErr").textContent = "Set the spot on the map first.");
    if (kind === "business" && !$("peName").value.trim()) return void ($("peErr").textContent = "Add the business name.");
    const body = { kind, lat: pos.lat, lng: pos.lng, photo, website2: $("peHp").value };
    for (const [k, id] of Object.entries(F)) body[k] = $(id).value;
    if (kind === "vacancy") { body.status = $("peVs").value; body.listed = $("peList").checked; }
    else if (editing) body.status = $("peBs").value;
    if (!staff) body.submitter = $("peWho").value;
    $("peSave").disabled = true; $("peSave").textContent = "Saving…";
    try {
      const r = await fetch(editing ? "/api/places/" + encodeURIComponent(editing.id) : "/api/places", { method: editing ? "PATCH" : "POST",
        headers: { "content-type": "application/json", ...(key ? { "x-admin-key": key } : {}) }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(r.status === 401 ? "Staff key not accepted. Re-enter it on the Report Desk." : d.error || "Save failed");
      closeAll(); map.removeLayer(pin);
      if (d.pending) L.popup().setLatLng(pos).setContent(`<div class="pop"><h3>Thanks!</h3><p>We'll review your listing and publish it shortly.</p></div>`).openOn(map);
      loadPlaces();
    } catch (err) { $("peErr").textContent = err.message; }
    finally { $("peSave").disabled = false; $("peSave").textContent = "Save"; }
  };

  if (staff) {
    const add = document.createElement("button"); add.className = "btn"; add.textContent = "+ Storefront";
    add.style.cssText = "position:fixed;z-index:950;right:14px;bottom:calc(84px + env(safe-area-inset-bottom));background:#c2410c;color:#fff;min-height:48px;box-shadow:0 4px 14px rgba(0,0,0,.3)";
    add.onclick = () => openEditor(null); document.body.appendChild(add);
  }
  loadPlaces();
}
}
