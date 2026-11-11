#!/usr/bin/env bash
# Builds the Northeast India map file for offline maps (P11.4); see docs/offline-maps.md.
# Needs the pmtiles CLI (brew install pmtiles). Downloads only the Northeast, about 250 MB.
set -euo pipefail

# The Northeast, Sikkim, north Bengal and Bhutan, cut around most of Bangladesh
# (its dense cities would add ~100 MB riders here don't need). Under 300 MiB so
# `wrangler r2 object put` can upload it.
REGION="$(dirname "$0")/ne-india-region.geojson"
OUT="${1:-ne-india.pmtiles}"
# Protomaps' daily OpenStreetMap build: today's, or pass a date as BUILD=YYYYMMDD.
BUILD="${BUILD:-$(curl -s https://build-metadata.protomaps.dev/builds.json | python3 -c 'import json,sys; print(json.load(sys.stdin)[-1]["key"].split(".")[0])')}"

echo "Extracting build ${BUILD} to ${OUT}..."
pmtiles extract "https://build.protomaps.com/$BUILD.pmtiles" "$OUT" --region="$REGION" --maxzoom=14
pmtiles show "$OUT" | head -20
