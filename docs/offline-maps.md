# Offline maps (P11.4)

The group map (Ride Mode's Ride together and the "watch a ride" page) can work with no signal along a route that's been saved for offline.

## Why our own tiles and not Mapbox

Mapbox only allows offline maps through the offline feature of its native phone SDKs. Its [Android](https://docs.mapbox.com/android/maps/guides/offline/) and [iOS](https://docs.mapbox.com/ios/maps/guides/offline/) guides say offline data must come from Mapbox's servers through those SDKs, and may not be redistributed or bundled. Our maps are web maps (Mapbox GL JS) inside the app, so we can't store Mapbox tiles on the phone.

Instead, the offline map uses:
- **The data:** OpenStreetMap, built by [Protomaps](https://protomaps.com) (ODbL; the map shows "© OpenStreetMap · Protomaps").
- **One file:** the Northeast, cut from Protomaps' daily planet build into one PMTiles file, which we host ourselves.
- **The renderer:** MapLibre.

Every other map in the app stays on Mapbox.

## How it works

- **Which map:** with `VITE_MAP_TILES_URL` set, the group map uses MapLibre and our tiles (`src/lib/map/engine.ts`). Without it, it's Mapbox as before, and no "Save map" button shows.
- **Tile order:** every tile goes through the `tw://` protocol (`src/lib/map/ownTiles.ts`):
  1. a tile saved on the phone;
  2. otherwise the hosted file, read with an HTTP range request;
  3. otherwise blank.
- **Save map for offline** (`src/components/road/SaveMapButton.tsx`) appears in three places:
  - in Ride Mode, under "Save for this trip";
  - under the group map;
  - on each trip in `/offline`.

  It saves the tiles from `tilesForRoute` (`src/lib/offline/tiles.ts`):
  - z5–8 for the route's whole box;
  - z9–11 for a 10 km strip each side;
  - z12–14 for a 3 km strip each side.

  A save holds at most 8,000 tiles. A longer route loses the deepest zooms first and says so.
- **Storage:** tiles go in IndexedDB (`tiles` store) and are shared between saved maps. A tile is deleted when the last trip or ride that needs it is deleted.
- **Sizes:** about 2 MB for 90 km of road (Tezpur to Bomdila, 311 tiles).
- **Fonts and icons** (`public/map/`) ship with the app:
  - in the Android app they're inside the APK;
  - on the website the service worker caches them when a map is saved.

  MapLibre's worker is precached.

## Hosting the file (one-time setup)

1. **Build the file** (about 240 MB; needs `brew install pmtiles`). It's cut to `scripts/ne-india-region.geojson`: the Northeast, Sikkim, north Bengal and Bhutan, leaving out most of Bangladesh, which keeps it under wrangler's 300 MiB upload limit:

   ```bash
   scripts/build-map-tiles.sh ne-india.pmtiles
   ```

2. **Host it** where range requests and CORS work. The recommendation is Cloudflare R2: it charges nothing for downloads, and its 10 GB free tier covers this.
   - Create a bucket, for example `tripweave-maps`, and upload `ne-india.pmtiles`. Upload with `npx wrangler r2 object put tripweave-maps/ne-india.pmtiles --file ne-india.pmtiles --remote` (up to 300 MiB; use `rclone` for anything bigger).
   - Turn on public access, with a custom domain or the `r2.dev` URL (`npx wrangler r2 bucket dev-url enable tripweave-maps`). Ours is `https://pub-a88beddc12034d908cb4f09367f972b2.r2.dev/ne-india.pmtiles`.
   - Add this CORS policy:

     ```json
     [
       {
         "AllowedOrigins": ["https://ridgeloom.in", "https://www.ridgeloom.in", "https://ridgeloom.netlify.app", "https://localhost", "http://localhost:8080"],
         "AllowedMethods": ["GET", "HEAD"],
         "AllowedHeaders": ["range", "if-match"],
         "ExposeHeaders": ["etag"],
         "MaxAgeSeconds": 86400
       }
     ]
     ```

     `https://localhost` is the Android app's origin.

3. **Set the URL** in Netlify's environment variables (and in `.env` for local work), then redeploy and rebuild the app:

   ```
   VITE_MAP_TILES_URL="https://<your-bucket-domain>/ne-india.pmtiles"
   ```

   For local testing, a path on the dev server also works, for example `/__dev/tezpur-tawang.pmtiles` in `public/`. Don't commit the file.

## Refreshing the map

OpenStreetMap keeps improving. Rebuild and re-upload the file every few months under the same name. Maps already saved on phones keep their old tiles until they're saved again.
