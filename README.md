# McGinley Square Fix-It Map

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
