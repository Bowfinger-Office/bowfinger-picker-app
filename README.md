# Bowfinger Office Parts Picker

Source for the office Parts Picker site: [bowfinger-picker-office.netlify.app](https://bowfinger-picker-office.netlify.app).

This is the **v2.3.4 (Dec 2)** app (parts, barcodes, locations, and UI). It is the office copy only.

## How orders load

The app fetches `orders.json` from the public repo [Bowfinger-Office/bowfinger-picker-orders](https://github.com/Bowfinger-Office/bowfinger-picker-orders) (GitHub API, then the raw URL). It does **not** rely on a copy of `orders.json` deployed with this site. New orders are published to that orders repo and do not require a Netlify redeploy.

Do not put the app inside `bowfinger-picker-orders`. Every order push would trigger a Netlify build.

## Deploy

Push to `main`. Once this repo is linked to the `bowfinger-picker-office` Netlify site, Netlify will auto-deploy static files from the repo root (no build command).

App files deployed:

- `index.html`
- `data.js`
- `layout.js`
- `match.js`
- `README.txt`

## Local notes

The working copy and ingest/publish scripts live on the office machine under `picker-office/`. Rebuild `data.js` from `locations.csv` with `python3 build_app.py`. Publish orders with `publish_orders.sh` (orders repo only).
