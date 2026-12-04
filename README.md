# McGinley Square, Jersey City (independent neighborhood site)

A SeeClickFix-style map for the McGinley Square SID only. Anyone can report trash, dumping, lights out, damaged lamp posts, cameras, graffiti, planters and neglected property, with a photo and a pin. The SID works the reports from an admin page.

## What's in it
- `public/index.html`: public map. It shows the SID boundary and every asset layer from the My Maps export, plus open reports colored by status. Has the report form (category, details, photo, GPS or tap-to-pin, optional contact info).
- `public/admin.html`: SID Report Desk. Status (new / acknowledged / in progress / resolved / referred to city), public note, delete, Google Maps link, reporter contact, Copy CSV.
- `netlify/functions/`: API on Netlify Functions + Netlify Blobs. No outside database.
- `public/data/sid.kml`: the asset data. **Add this file (see below).**

## Load your My Maps data
1. Open the "McGinley Square SID" map in My Maps.
2. Click the three dots next to the map title, then **Export to KML/KMZ**.
3. Pick "Entire map", check **Export as KML instead of KMZ**, and download.
4. Rename it to `sid.kml` and put it in `public/data/`.

Each My Maps layer becomes a toggle on the site. Layer names set the colors: anything with "light" or "lamp" is yellow, "camera" blue, "trash"/"can" green, "beautification"/"planter"/"tree" pink. Boundary lines go brick red. A pin named or described "Out", "broken" or "dark" gets a red ring.

To update assets later: edit in My Maps, re-export, replace `sid.kml`, redeploy.

## Deploy
1. Netlify: new site from this folder (or drag-and-drop with the CLI: `netlify deploy --prod`).
2. Site settings > Environment variables: add `ADMIN_KEY` = a long random passphrase. Share it only with SID staff.
3. Admin desk lives at `/admin.html`.

## Staff field walk (trash cans, planters, benches, pole numbers)
Open the site on a phone with `#staff` at the end of the address (e.g. `https://<site>/#staff`) and tap **+ Map an asset**.
Stand next to the item, pick what it is, set its condition, add a photo if useful, tap **Save & next**. GPS places it; drag the green pin if it's off.
The nearest address fills in automatically from GPS. For street lights the PSE&G pole # is optional: type it or just photograph the tag. PSE&G asks for two of: pole #, nearest address, cross street.
The last item type is remembered, so a run of trash cans is one tap each. Needs the same `ADMIN_KEY` as the Report Desk.

## Moving and fixing mapped items
One time: Report Desk → enter key → **Make map items editable** (tap twice). Copies the 74 lights, 9 banners and 5 planters from the My Maps file into the site database with the same icons. Safe to run again; it skips what's already copied.
After that, open the map in staff mode (`/#staff`), tap any item: change its condition, **Move** (drag it, saves on release), or **Remove**.
New items: **+ Map an asset** in staff mode.

## Shop Local directory and vacant storefronts
- **Shop local** (public): every active business, searchable by name and category. "Add your business" lets owners submit a listing; it waits for SID approval on the Report Desk.
- **Spaces for lease** (public): only vacancies marked "Advertise publicly", showing headline, size, use, asking rent and the public leasing contact.
- **Staff**: in `/#staff`, tap **+ Storefront** to add a business or vacant storefront (GPS or tap the map; address fills in). Tap any storefront → **Edit**.
- **Report Desk → Storefronts**: approve or reject listings ("Approve all"), and track each vacancy: status (Vacant, Owner outreach, Leasing, Filled), advertise on/off, owner/landlord contact and outreach log (never public). Copy the vacancy list as CSV.
- **Import storefronts (OpenStreetMap)**: one-time pull of named shops, restaurants and services inside the district (as listings to review) plus anything OSM marks vacant. Safe to rerun. OSM data is © OpenStreetMap contributors (ODbL).

## Commercial leasing
- Yellow banner on the map: "N commercial spaces available" → opens the list and zooms to them. Direct link for flyers and brokers: `/#spaces`.
- Each advertised space shows type (Storefront, Restaurant-ready, Office / upper floor, Lot), size, asking rent, public contact, and a "View full listing" link to the broker's page.
- "I'm interested": prospective tenants leave name, contact and what they'd open. Leads show under that space on the Report Desk (never public).

## Public site (server-rendered for search)
`netlify/functions/site.mjs` renders real HTML from live data: `/` (home), `/directory`, `/business/:slug`, `/open-a-business`, `/space/:slug`, `/sitemap.xml`, `/robots.txt`. Structured data (Place, LocalBusiness, BarOrPub, FoodEstablishment, ItemList) on each page. The interactive map lives at `/map` (staff: `/map#staff`). Pages update automatically as listings change (cached up to 10 minutes).
Independent: not affiliated with the McGinley Square SID or the City of Jersey City (stated in every page footer).
After connecting a custom domain: submit `https://<domain>/sitemap.xml` in Google Search Console.

## Events calendar
- `/events`: the next 14 days, day by day, plus "Have a say" (SID, Community Board, City Council, council members) and "Every week". Home page shows a "Today in McGinley" strip.
- Weekly specials and one-off events live in `netlify/lib/events-data.mjs` (RECURRING and DATED). Edit there and push; Netlify redeploys.
- Anyone can submit an event from `/events#add`. Submissions wait on the Report Desk under **Events calendar**: Approve, Take off calendar, or Delete.
- `/12-minutes`: walk times to the Loew's, PATH and Journal Square restaurants.
