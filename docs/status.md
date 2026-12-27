# Status

Handover between sessions. Keep it to one page: replace old text, do not append a log.

**Updated:** 2026-12-27. **Phase:** 0, prove the data. No application code yet.

## Done

- Assessment, sources, proposed architecture and design, roadmap.
- `scripts/snapshot.mjs`: saves seven feeds (SNCF, Trenitalia France, Eurostar, Renfe domestic
  and international, Trenitalia, Italo). Run twice by hand; works, skips unchanged files.
- Three of the four [reference journeys](reference-journeys.md) found in past timetables.

## Next, in order

| # | Task | Waiting for |
|---|---|---|
| 1 | Run the snapshot script daily on the owner's Mac (launchd). Most urgent: missed days may be lost | Owner's OK to install a background job |
| 2 | Run OpenRailRouting locally and compute the four reference routes, through every stop | Owner's OK for 9.6 GB of downloads (France, Italy, Great Britain) and for installing osmium and OpenRailRouting |
| 3 | Open the Network Rail schedule and find the Euston – Chester train | Owner creates a Network Rail open data account. Token goes in `.env`, never in chat |
| 4 | Confirm or change the proposals in [decisions](decisions.md) | Owner |

Not started and not blocked: read the Italo file; find how to get Ouigo España (the Spanish NAP
seems to need a free API key).

## Hints for task 2

- Extracts come from `https://download.geofabrik.de/europe/<country>-latest.osm.pbf`.
- Keep only railways with osmium before building the graph, then delete the originals.
- Paris – London needs France and Great Britain merged into one graph.
- Check paths against landmarks, not only distance: the demo sent Madrid – Barcelona and
  London – Edinburgh the long way when given endpoints only.
- Do not use the public demo server: it refused our script.

## Local environment

- Apple M1 Pro, 16 GB memory, about 312 GB free disk.
- Node.js 22.4.1: too old for Vite 8, which needs 20.19+ or 22.12+. Update before phase 1.
- Installed: Homebrew, Java 22, `gh` (signed in; this repository uses it for Git over HTTPS). Missing: `pnpm`, Docker, `osmium`, `ffmpeg`, PDF tools.
- `python3 -I` was killed when tried (exit 137, cause unknown). Node.js was used instead.
- `data/` is local and ignored by git: `data/snapshots` (daily copies) and `data/archive`
  (three past feeds from the Transitous archive). **Do not delete it:** snapshots cannot be
  downloaded again.
