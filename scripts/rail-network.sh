#!/bin/sh
# Prepares data/rail/ways.opl, the railway tracks read by the path finder, from OpenStreetMap extracts.
# Needs curl, openssl and osmium. Usage: scripts/rail-network.sh
#
# Each region is downloaded once, checked, reduced to its railways (data/routing/osm/rail-<region>.osm.pbf), and the
# large original is deleted. Regions already there are not downloaded again: delete one to get a newer copy.
set -eu

# Paths on https://download.geofabrik.de/europe. To cover another region, add a line here and in
# src/modes/rail/regions.ts, and run the script again.
regions='
france
great-britain
italy
belgium
netherlands
germany/nordrhein-westfalen
spain
'

server=https://download.geofabrik.de/europe
root=$(cd "$(dirname "$0")/.." && pwd)
extracts="$root/data/routing/osm"
downloads="$extracts/downloads"
output="$root/data/rail/ways.opl"
work="$root/data/rail/work"

fail() {
  echo "$1" >&2
  exit 1
}

extract_of() {
  echo "$extracts/rail-$(basename "$1").osm.pbf"
}

download() {
  region=$1
  # "latest" leads to a dated file. Using that one keeps the file and its checksum together if a new one comes out.
  url=$(curl -fsSIL -o /dev/null -w '%{url_effective}' "$server/$region-latest.osm.pbf")
  file="$downloads/$(basename "$url")"
  echo "Downloading $url"
  # Continues an interrupted download.
  curl -fL --progress-bar -C - -o "$file" "$url"
  expected=$(curl -fsSL "$url.md5" | cut -d ' ' -f 1)
  actual=$(openssl md5 -r "$file" | cut -d ' ' -f 1)
  if [ "$actual" != "$expected" ]; then
    rm -f "$file"
    fail "The checksum of $url is wrong. Run the script again to download it again."
  fi

  # The nodes of the tracks come with them.
  osmium tags-filter --overwrite -o "$downloads/filtered.osm.pbf" "$file" w/railway=rail
  mv "$downloads/filtered.osm.pbf" "$(extract_of "$region")"
  rm -f "$file"
}

command -v osmium >/dev/null || fail "osmium not found. On macOS: brew install osmium-tool"

missing=
for region in $regions; do
  [ -f "$(extract_of "$region")" ] || missing="$missing $region"
done

if [ -n "$missing" ]; then
  echo "To download from $server, one at a time:"
  for region in $missing; do
    bytes=$(curl -fsSIL "$server/$region-latest.osm.pbf" | tr -d '\r' |
      awk 'tolower($1) == "content-length:" { size = $2 } END { print size }')
    [ -n "$bytes" ] || fail "$server has no $region, or cannot be reached."
    echo "  $region: $((bytes / 1000000)) MB"
  done
  printf 'Each one is deleted once reduced to its railways. Continue? [y/N] '
  read -r answer || answer=
  [ "$answer" = y ] || fail "Nothing was downloaded."

  mkdir -p "$downloads"
  for region in $missing; do
    download "$region"
  done
  rmdir "$downloads" 2>/dev/null || true
fi

mkdir -p "$work"
trap 'rm -rf "$work"' EXIT

set --
for region in $regions; do
  set -- "$@" "$(extract_of "$region")"
done
echo "Joining $# regions"
# Neighbours share the tracks that cross their border. When their copies have different dates, keep the newest version.
osmium merge --overwrite -o "$work/merged.osm.pbf" "$@"
osmium time-filter --overwrite -o "$work/newest.osm.pbf" "$work/merged.osm.pbf"
# The path finder uses no other track. Leaving them out here makes the file smaller and faster to read.
osmium tags-filter --overwrite -o "$work/rail.osm.pbf" "$work/newest.osm.pbf" w/railway=rail
osmium tags-filter --overwrite -i -o "$work/tracks.osm.pbf" "$work/rail.osm.pbf" w/service=yard
# OpenStreetMap ways only refer to their nodes: copy the coordinates into the ways.
osmium add-locations-to-ways --overwrite -o "$work/located.osm.pbf" "$work/tracks.osm.pbf"
osmium cat --overwrite -t way -f opl,locations_on_ways=true,add_metadata=false -o "$work/full.opl" "$work/located.osm.pbf"
# The places where Spanish trains change gauge come first. Way lines do not have the tags of their nodes.
osmium tags-filter --overwrite -R -o "$work/changers.osm.pbf" "$work/located.osm.pbf" n/railway=gauge_conversion
osmium cat --overwrite -t node -f opl,add_metadata=false -o "$work/changers.opl" "$work/changers.osm.pbf"
awk '{ print $1, "Trailway=gauge_conversion" }' "$work/changers.opl" >"$work/ways.opl"
# Each line is "w<id> T<tags> N<nodes>". Keep only the tags read by src/modes/rail/track-rules.ts: half the size.
awk '{
  count = split(substr($2, 2), tags, ",")
  kept = ""
  for (i = 1; i <= count; i++)
    if (tags[i] ~ /^(railway|gauge|service|usage|highspeed|maxspeed)=/) kept = kept (kept ? "," : "") tags[i]
  print $1, "T" kept, $3
}' "$work/full.opl" >>"$work/ways.opl"
[ -s "$work/ways.opl" ] || fail "No railway found."
mv "$work/ways.opl" "$output"
echo "Written: $output"
