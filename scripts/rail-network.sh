#!/bin/sh
# Writes the railway tracks of the local OpenStreetMap extract to data/rail/ways.opl, the text file
# read by the path finder. Run it once, and again whenever the extract changes.
# Usage: scripts/rail-network.sh
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
input="$root/data/routing/osm/rail-fr-gb-it.osm.pbf"
output="$root/data/rail/ways.opl"
located="$root/data/rail/located.osm.pbf"
partial="$root/data/rail/ways.opl.partial"

command -v osmium >/dev/null || { echo "osmium not found. On macOS: brew install osmium-tool" >&2; exit 1; }
[ -f "$input" ] || { echo "Missing OpenStreetMap extract: $input" >&2; exit 1; }

mkdir -p "$root/data/rail"
trap 'rm -f "$located" "$partial"' EXIT

# OpenStreetMap ways only refer to their nodes: copy the coordinates into the ways first.
osmium add-locations-to-ways --overwrite -o "$located" "$input"
osmium cat --overwrite -t way -f opl,locations_on_ways=true -o "$partial" "$located"
mv "$partial" "$output"
echo "Written: $output"
