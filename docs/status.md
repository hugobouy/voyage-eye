# Status

Handover between sessions. Keep it to one page: replace old text, do not append a log.

**Updated:** 2026-12-27. **Phase:** 0 and 1 (first video, France) are done, 2 (four countries) is next.
A journey can be entered by hand, saved and deleted, its route shown on a map and corrected, and its video
exported in one of five looks. A French train can also be found by stations and date.

## Done

- Assessment, sources, proposed architecture and design, roadmap.
- Seven feeds (SNCF, Trenitalia France, Eurostar, Renfe domestic and international, Trenitalia, Italo)
  are saved daily by a launchd job on the owner's Mac. It runs at login and at 09:05, 13:05 and 19:05,
  and skips feeds already saved that day. A day with the Mac switched off is still lost.
- Three of the four [reference journeys](reference-journeys.md) found in past timetables.
- All four routes computed locally with OpenRailRouting; they follow the expected lines.
- Our own path finder (`src/modes/rail`), without Java: same routes as OpenRailRouting on all four trains.
- Italo file read: usable, with traps listed in the reference journeys.
- 4K 60 fps export tested in the browser: 54 fps, repeatable frames, valid file, right colours on YouTube.
  Findings and open points are in [the experiment](../experiments/export-4k/README.md).
- Manual journey entry: date, train, optional operator and stations, without times. Built with Carbon; the page and the
  server talk through the [local API](api.md). Reviewed by a second agent, and tried in the built-in browser.
- Route on a map, with via points to add, drag and remove. Tried in the built-in browser with the real server and rail
  data: Paris – London 491 km, Paris – Marseille 750 km, or 799 km with a via point at Dijon.
- Video (`src/scene`, `src/export`) in five looks: preview, 4K 60 fps export, credits to copy. A real Paris – London
  clip took about 10 s to export: 480 frames, 27 MB, no jump between frames. The other looks give larger files and take
  longer: 45 MB and under 30 s for Night, on another route.
- Train search by two stations and a date, in the saved timetables of SNCF, Trenitalia France and Eurostar. Tried in the
  built-in browser with the real data: TGV 8805 of 11 December found, saved, its route shown (303 km) and its video previewed.
- TypeScript project: `core`, `providers/trainline` (stations), `providers/gtfs` (timetables), `modes/rail`, `server` and `web`. `npm run check`
  runs lint, types, tests and build, and also enforces the module boundaries. The GitHub workflow runs the same
  command.

## Next, in order

1. Browser test of the main path, before phase 2 changes its screens.
2. Ferry and bus entered by hand, with a dashed line and an icon for the type of transport. The owner needs
   Holyhead – Dublin for an upcoming video. Icon position to be chosen from renders (P11 in the [decisions](decisions.md)).
3. Rail data for Belgium, the Netherlands and western Germany (see the first limitation below).
4. The rest of phase 2, following the [roadmap](roadmap.md): Spain first. Its feeds are GTFS too, so they fit in
   `src/providers/gtfs/feeds.ts`, but both use `calendar.txt`, which the reader refuses for now.

Small, any time: `npm run check` with a Node.js older than 26 fails with 16 unclear test errors. Say which version is needed.

Also check that the daily job has saved copies since 27 December: `scripts/daily-snapshot.sh status`.
Until then it has not been seen saving a new day by itself.

## Known limitations

- **Trains found but without a route:** rail data covers France, Great Britain and Italy only. On 27 December 2026, 86 of 121
  Eurostar trains and 697 of 4,975 SNCF trains had a stop elsewhere. The part travelled works if all its stops are covered.
  The user is only told in the route view, after saving.
- **No backup:** `data/snapshots`, `data/archive` and `data/voyage-eye.sqlite` cannot be made again. The project does not copy
  them anywhere.
- **Great Britain:** no timetable search, manual entry only. The schedule needs an account that takes days
  (see [data sources](data-sources.md)), which breaks "plug and play" (D3). Routing works.
- **Spain, Ouigo:** its timetable seems to need an API key, so the same rule applies. Iryo: no source found.
- **Past journeys on a new installation:** daily copies start on the day of installation. Earlier trains
  need the monthly archive or manual entry.
- **Rail network:** building it takes large downloads and osmium. The result is small (60 MB of filtered
  data for three countries), so we will publish it ready-made (D8). Not done yet.

## Manual entry

- Saved journeys are in `data/voyage-eye.sqlite`, the station list in `data/stations`. **Do not delete the first one:**
  it holds the owner's journeys.
- **Search order:** "edinburgh" lists Waverley third and "milano c" lists Centrale third. "firenze smn" finds nothing.
- A saved journey cannot be edited, only deleted and entered again.
- Stations of any country are accepted, but rail data covers only France, Great Britain and Italy so far.
- Not checked: screen readers, Safari, Firefox. The planned browser test should include a shared name (Lens) and a quick
  Tab after typing: both once chose the wrong station.
- `.npmrc` blocks install scripts, because Carbon's packages run a telemetry script. Do not allow it.

## Train search

- **Dates covered:** from 26 December 2026 on, thanks to the daily copies. Before that, only what `data/archive` holds:
  SNCF from 3 August to 12 December 2026, Eurostar from 4 December.
- Only direct trains, and only departures up to today, like manual entry.
- Trenitalia France has no train numbers: its trains are called "Trenitalia". The name cannot be changed once saved.
- Coupled trains appear once per part, at the same time. The user picks the number on the ticket.
- On the first day a copy covers (26 December for SNCF), trains boarded after midnight that left the day before are missing.
- After an update of a feed, a new copy may no longer be readable: the server log says so and an older copy is used.
- Not checked: screen readers, Safari, Firefox.

## Route on the map

- The background map comes from OpenFreeMap, so it needs an internet connection. The route itself does not.
- The base map shows railways from zoom 13 only, so `src/web/route-map.ts` adds its own layer.
- `Path.passes` tells where each stop and via point is on the line. The video can use it too.
- If the last save fails after leaving the route view, nothing tells the user.
- Not checked: screen readers, touch, Safari, Firefox.

## Video

- The owner approved the looks and the pace.
- Pace: `PULL_BACK` and `CLOSER` in `src/scene/camera.ts`, `JOURNEY` in `timeline.ts`.
- The names in the title start as station names, and the look as Atlas. The user can change them, but they are not saved.
- Looks are in `src/scene/looks.ts`, and what the map shows in `base-map-style.ts`.
- Between 1.5 and 3 s the map can show no town name, because towns are chosen for the final view.
- Not checked: Safari, Firefox, screen readers, a hidden tab during export. The browser test of the main path
  (`CONTRIBUTING.md`) is still to be written.

## Path finder

`scripts/rail-network.sh` writes `data/rail/ways.opl` (275 MB) from the extract in `data/routing/osm`. Limits, none
blocking for now:

- **Loading** takes 6 s and about 1 GB of memory, at the first route shown after the server starts. Prepare the data once, together with the file to publish (D8).
- **Speed:** about 0.3 s per leg between two stops: 3 s measured with 11 stops, 5.8 s with 20. It runs again after each change of via point,
  and the server answers nothing else meanwhile.
- **Passing near counts as stopping.** Arras – Lille Flandres – Dunkerque passes 448 m from Flandres instead of
  entering it. A via point within 500 m of a stop changes little. A smaller radius may help: compare on the map.
- **Spain:** only standard gauge is read, so conventional Spanish lines (1668 mm) are missing.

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
