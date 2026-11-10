#!/usr/bin/env bash
# Builds the Northeast India map file for offline maps (P11.4); see docs/offline-maps.md.
# Needs the pmtiles CLI (brew install pmtiles). Downloads only the Northeast, about 360 MB.
set -euo pipefail

# The Northeast, Sikkim and north Bengal (west, south, east, north).
BBOX="88.0,21.9,97.5,29.5"
OUT="${1:-ne-india.pmtiles}"
# Protomaps' daily OpenStreetMap build: today's, or pass a date as BUILD=YYYYMMDD.
BUILD="${BUILD:-$(curl -s https://build-metadata.protomaps.dev/builds.json | python3 -c 'import json,sys; print(json.load(sys.stdin)[-1]["key"].split(".")[0])')}"

echo "Extracting build $BUILD to $OUT…"
pmtiles extract "https://build.protomaps.com/$BUILD.pmtiles" "$OUT" --bbox="$BBOX" --maxzoom=14
pmtiles show "$OUT" | head -20
