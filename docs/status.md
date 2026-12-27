# Status

Handover between sessions. Keep it to one page: replace old text, do not append a log.

**Updated:** 2026-12-27. **Phase:** 0 is done, 1 (first video, France) not started.
No application code yet. All proposals are accepted: see [decisions](decisions.md).

## Done

- Assessment, sources, proposed architecture and design, roadmap.
- Seven feeds (SNCF, Trenitalia France, Eurostar, Renfe domestic and international, Trenitalia, Italo)
  are saved daily by a launchd job on the owner's Mac. It runs at login and at 09:05, 13:05 and 19:05,
  and skips feeds already saved that day. A day with the Mac switched off is still lost.
- Three of the four [reference journeys](reference-journeys.md) found in past timetables.
- All four routes computed locally with OpenRailRouting; they follow the expected lines.
- Prototype of our own path finder, without Java: same routes as OpenRailRouting on all four trains.
- Italo file read: usable, with traps listed in the reference journeys.

## Next, in order

Phase 1, following the [roadmap](roadmap.md). One pull request each.

| # | Task | Notes |
|---|---|---|
| 1 | Update Node.js, then set up the TypeScript project | See "Local environment". Reinstall the snapshot job afterwards |
| 2 | Test 4K 60 fps export in the browser (MapLibre, WebCodecs, Mediabunny) | Main risk left: never tried on this Mac |
| 3 | Port the path finder to TypeScript, with tests | Start from the prototype below |

Also check that the daily job has saved copies since 27 December: `scripts/daily-snapshot.sh status`.
Until then it has not been seen saving a new day by itself.

## Known limitations

- **Great Britain:** no timetable search, manual entry only. The schedule needs an account that takes days
  (see [data sources](data-sources.md)), which breaks "plug and play" (D3). Routing works.
- **Spain, Ouigo:** its timetable seems to need an API key, so the same rule applies. Iryo: no source found.
- **Past journeys on a new installation:** daily copies start on the day of installation. Earlier trains
  need the monthly archive or manual entry.
- **Rail network:** building it takes large downloads and osmium. The result is small (60 MB of filtered
  data for three countries), so we will publish it ready-made (D8). Not done yet.

## Path finder prototype

`data/routing/spike/path.mjs` (65 lines) and `try.mjs`, which compares it with the saved routes. Loading takes
5 s and about 0.9 GB of memory, to be reduced by preparing the data once. To recreate its input there:
`osmium add-locations-to-ways -o rail.osm.pbf ../osm/rail-fr-gb-it.osm.pbf`, then
`osmium cat -t way -f opl,locations_on_ways=true -o ways.opl rail.osm.pbf`.

## OpenRailRouting, for checking only

Everything is in `data/routing` (377 MB, ignored by git, so the scripts exist only on this Mac).
From that folder:

- `results/scripts/router.sh serve` starts the router from the saved graph, on 127.0.0.1:8989 only.
- `node results/scripts/route.mjs` recomputes the routes, `node results/scripts/check.mjs` checks them.
- One graph covers France, Great Britain and Italy. Import took 12 s and 2.5 GB of memory; serving
  uses about 0.55 GB. OpenRailRouting 1.2, commit `e5112194`.
- The 9.6 GB of original extracts were deleted. Rebuilding from newer map data, or adding Spain,
  means downloading from `https://download.geofabrik.de/europe/` again, then `filter.sh` and
  `router.sh import` (remove `graph/fr-gb-it` first).
- Untested: Madrid – Barcelona, which the public demo sent the long way (no Spanish map data here).
  London – Edinburgh is right with our prototype: 632 km.

## Local environment

- Apple M1 Pro, 16 GB memory, about 310 GB free disk.
- Node.js 22.4.1: too old for Vite 8, which needs 20.19+ or 22.12+. Update before phase 1, then run
  `scripts/daily-snapshot.sh install` again and check that the job still works.
- Installed: Homebrew, Java 22, Maven, `osmium`, `gh` (signed in; this repository uses it for Git over
  HTTPS). Missing: `pnpm`, Docker, `ffmpeg`, PDF tools.
- Maven and osmium were installed with `--ignore-dependencies`, because Homebrew wanted to upgrade
  Java and a library Node.js needs. A later `brew install` or `brew upgrade` may do so.
- `python3 -I` was killed when tried (exit 137, cause unknown). Node.js was used instead.
- `data/` is local and ignored by git: `data/snapshots` (daily copies), `data/archive` (three past
  feeds from the Transitous archive) and `data/routing`. **Do not delete the first two:** snapshots
  cannot be downloaded again. A new clone or git worktree does not contain `data/`: use the main checkout.
