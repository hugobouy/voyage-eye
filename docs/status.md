# Status

Handover between sessions. Keep it to one page: replace old text, do not append a log.

**Updated:** 2026-12-27. **Phase:** 0 is done, 1 (first video, France) in progress.
The project is set up; the page only shows whether the local server answers. All proposals are accepted:
see [decisions](decisions.md).

## Done

- Assessment, sources, proposed architecture and design, roadmap.
- Seven feeds (SNCF, Trenitalia France, Eurostar, Renfe domestic and international, Trenitalia, Italo)
  are saved daily by a launchd job on the owner's Mac. It runs at login and at 09:05, 13:05 and 19:05,
  and skips feeds already saved that day. A day with the Mac switched off is still lost.
- Three of the four [reference journeys](reference-journeys.md) found in past timetables.
- All four routes computed locally with OpenRailRouting; they follow the expected lines.
- Prototype of our own path finder, without Java: same routes as OpenRailRouting on all four trains.
- Italo file read: usable, with traps listed in the reference journeys.
- 4K 60 fps export tested in the browser: 54 fps, repeatable frames, valid file, right colours on YouTube.
  Findings and open points are in [the experiment](../experiments/export-4k/README.md).
- TypeScript project: `core` (journey types), `server` (health endpoint) and `web` (one plain page). `npm run check`
  runs lint, types, tests and build, and also enforces the module boundaries. The GitHub workflow runs the same
  command. Carbon is not installed yet; MapLibre and Mediabunny are, for the experiment.

## Next, in order

Phase 1, following the [roadmap](roadmap.md). One pull request each.

| # | Task | Notes |
|---|---|---|
| 1 | Port the path finder to TypeScript, with tests | Start from the prototype below. Goes in `src/modes/rail` |
| 2 | Manual journey entry | First real screen: install Carbon |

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
- Node.js 26.15.1 (LTS), the official build, is in `~/.local/opt/node-v26.15.1`. The snapshot job uses it: if that
  folder is moved or replaced, run `scripts/daily-snapshot.sh install` again.
- `~/.zshrc` puts that folder first, so new terminals use it. Homebrew's 22.4.1 is still installed and too old for this
  project. It was not updated through Homebrew because that also upgrades 11 libraries, some shared with other programs.
- Installed: Homebrew, Java 22, Maven, `osmium`, `gh` (signed in; this repository uses it for Git over
  HTTPS). Missing: Docker, `ffmpeg`, PDF tools.
- Maven and osmium were installed with `--ignore-dependencies`, because Homebrew wanted to upgrade
  Java and a library Node.js needs. A later `brew install` or `brew upgrade` may do so.
- `python3 -I` was killed when tried (exit 137, cause unknown). Node.js was used instead.
- `data/` is local and ignored by git: `data/snapshots` (daily copies), `data/archive` (three past
  feeds from the Transitous archive) and `data/routing`. **Do not delete the first two:** snapshots
  cannot be downloaded again. A new clone or git worktree does not contain `data/`: use the main checkout.
