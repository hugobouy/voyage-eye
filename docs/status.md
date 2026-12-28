# Status

Handover between sessions. Keep it to one page: replace old text, do not append a log.

**Updated:** 2026-12-28. **Phase:** 4 (look and user experience) is being built on the branch `phase-4`, from its [plan](phase-4.md). Tasks 1 to 7 and 10 are merged
there. Tasks 8 and 9 are built but not merged, and task 11 is the final check: see "Next". The public release is phase 5.
Trains can be found by stations and date in France, Spain, Italy and on Eurostar. British trains, ferries and buses are
entered by hand. A journey has one or several legs, each with its own type of transport. It gets a route on a map, which can be
corrected, and one video in one of five looks.

## Done

- **Phase 0 and 1:** sources, daily copies, path finder, manual entry, route with via points, train search, video.
- **Train search:** SNCF, Trenitalia France, Eurostar, Renfe (two feeds), Trenitalia and Italo. A train in two timetables is
  shown once. A warning names the stops without rail data before the journey is saved.
- **Older dates:** `node scripts/archive.mjs` was run on this Mac: most of 2026 is covered, with holes
  ([table](data-sources.md)).
- **Rail data:** France, Great Britain, Italy, Spain (both gauges), Belgium, the Netherlands and North Rhine-Westphalia.
  `scripts/rail-network.sh` does everything from the download on. 13 reference routes pass.
- **Ferry and bus** by hand, with 129 ports, a dashed indicative line and an icon on the moving dot.
- **Browser test** of the main path, in `npm run check` and on GitHub.
- **The check of phase 2:** on 2026-12-27 one journey per country and Holyhead – Dublin were exported from the app in 4K, about
  9 s each: TGV 8805, Frecciarossa 9544, AVE 3103, Eurostar 9013, London – Chester (by hand) and the ferry. None of 40 frames
  sampled in each was blank. An independent review of the whole phase followed, and its findings were fixed. The files are in `exports/phase-2-check`.
- **Journeys of several legs:** legs can be added, changed, moved and removed. The map and the video show all of them: 8 seconds, and
  2 more for each other leg.
- **The check of phase 3:** on 2026-12-28 a real journey of the owner (train, replacement bus, train) was exported in 4K, and two
  independent reviews were made, one of the data and the pages, one of the video. Their findings were fixed.

## Next, in order

1. **On 29 December 2026:** check that Anglesey is back on the background map, as described at the top of the
   [roadmap](roadmap.md).
2. Decide on a backup of all of `data` (see "No backup" below). The saved journeys alone were copied on 28 December to
   `~/Documents/voyage-eye-before-phase-4.sqlite`, before phase 4 changes how they are saved.
3. Finish phase 4 from its [plan](phase-4.md), by pull requests into the branch `phase-4`:
   - **Task 8** is [pull request 42](https://github.com/hugobouy/voyage-eye/pull/42). Its independent review was stopped before any result: do it again, then merge.
   - **Task 9** is on the branch `feat/map-looks`, reviewed, without a pull request. Rebase it on task 8 (conflicts in `RouteEditor`, `RouteMap`,
     `RouteView`, `route-map.ts`), put `MapLook` on the map with the video options of `JourneyTabs`, and use `withLook` in `VideoEditor`. Findings to fix:
     the button covers "Loading the map…"; its grid needs `repeat(auto-fit, minmax(5.5rem, 1fr))`; `scripts/map-looks.mjs` needs its own
     `cacheDir`; `design.md` on built-up areas (closer to the land, not paler) and rivers (contrast not covered); a browser test that changes the look.
   - **Task 11** has not started, except `npm run check:routes`: all 13 routes passed on 28 December. Export one short and one long video too.
   - **The owner decides:** a thin outline for the distance over cities; how to test Safari (its remote automation is off).
   The owner merges the last pull request into `main`.
4. Ask the owner in which browser the video page is very tall. Suspect: the map kept
   out of sight (`src/scene/base-map.ts`), though Chrome and the engine of Safari ignore it. Firefox was not tested.
5. Before the public release: written confirmation for the Italian data.

The daily job saves new days by itself: on 28 December it fetched all 7 sources at 09:09, without errors. Its weak points, none seen
in practice: nothing tells the user when it fails (look at `data/snapshots/job.log`), a day is lost if the Mac is off or offline
at all its runs, and only the first bytes of a download are checked.

## Known limitations

- **Anglesey:** until OpenFreeMap serves its version of 27 December, the background map draws this island as sea
  ([details](data-sources.md)). The branch `test/anglesey-map` already uses that version, for the
  video only: do not merge it. The owner's checkout left it for `phase-4` on 28 December.
- **Holyhead – Dublin:** the straight line crosses the tip of Holy Island: a via point at sea avoids it.
- **Trains without a route:** no rail data for Switzerland, Luxembourg, southern Germany and Portugal. On 27 December, no
  Eurostar train had such a stop, and 690 of 4,975 SNCF trains did. A station near a track can still have no connecting line.
  One leg without a route blocks the video of the whole journey.
- **No backup:** `data/snapshots`, `data/archive` and `data/voyage-eye.sqlite` are not copied to another disk. Snapshots and saved
  journeys cannot be made again.
- **Great Britain:** manual entry only, because the schedule needs an account (D3).
- **Spain:** Ouigo seems to need an API key, no source was found for Iryo. Renfe's file may list a few coaches as trains.
- **Italy:** Trenord is not in the file. Italo has nothing before 26 December 2026, and cannot be searched from Treviso.
- **Unexplained:** one test render of Paris – Lyon came out empty, once, during development. It never happened in the app.

## Train search

- The first search after the server starts takes about 5 to 9 s, because Trenitalia's file is large. Then 1 to 2 s for a new date.
- Between two monthly copies of the archive, times can be weeks old. SNCF from August to 12 December uses the copy of 3 August.
- Only direct trains, and only departures up to today, like manual entry.
- Trenitalia trains in France can still appear twice on dates when its two timetables differ by a few minutes (2 October).
- Trains with two numbers appear under each: the user picks the one on the ticket.
- SNCF night trains can be an hour off on the two nights a year when clocks change.
- After an update of a feed, a new copy may no longer be readable: the server log says so and an older copy is used. The damaged one is tried
  again at each search, which takes a few seconds for Trenitalia.

## Manual entry

- Saved journeys are in `data/voyage-eye.sqlite`. **Do not delete it:** it holds the owner's journeys. It was converted to legs on 28
  December, so versions before phase 3 cannot open it. `voyage-eye-before-legs.sqlite` is the copy made just before.
- **Search order:** "edinburgh" lists Waverley third and "milano c" lists Centrale third. "firenze smn" finds nothing.
- A train from a timetable cannot be corrected by hand: it is searched again, or entered by hand and marked so.
- A new leg always opens on the train search, also where it has no trains (Great Britain).
- After a ferry, the departure of the next train is not filled in, because trains do not stop at ports.
- Bus stops are not listed: the user chooses the nearest railway station.
- `.npmrc` blocks install scripts, because Carbon's packages run a telemetry script. Do not allow it.

## Route and path finder

- The rail network takes about 5 s and 1.4 GB of memory to load, on the first route or the first search with results.
- About 0.3 s between two stops. It runs again after each change of via point.
- **Passing near counts as stopping.** Arras – Lille Flandres – Dunkerque passes 448 m from Flandres instead of entering it.
- Ulldecona – Tortosa – L'Aldea gets a detour of 370 km: the train reverses where no stop is listed.
- The background map comes from OpenFreeMap, so it needs an internet connection. The route itself does not.
- If the last save fails after leaving the route view, nothing tells the user.
- After choosing a leg, only zooming out shows the whole journey again: a button would help. Names near the edge can be cut.
- When a leg changes in another tab, the map does not move to its new route.
- If the server takes seconds to answer after Cancel in the form of a leg, a via point added meanwhile can be lost. Only seen with
  an artificial delay.
- If only port 8787 is taken by an older copy of the app, `npm run dev` says so, but its page opens and talks to the older copy.
- **Unexplained:** the map was drawn too small once, at the first start of the development server.

## Video

- Pace: `PULL_BACK` and `CLOSER` in `src/scene/camera.ts`, `MOVEMENT` in `timeline.ts`. Looks: `src/scene/looks.ts`.
- If saving the choices of the video fails twice and the user leaves the page, they are lost without a message.
- Two tabs on the video of one journey: the last one changed replaces the choices of the other.
- Over a large city, the distance can be hard to read in Countryside, Night and Blueprint. A thin outline would fix it: the owner decides.
- Between 1.5 and 3 s the map can show no town name, because towns are chosen for the final view.
- Names fade before the credit of the map, but the route and the dots of stops can still pass over it.
- Where several stops are very close, one can have a dot without a name.

**Not checked anywhere:** screen readers, touch, Safari, Firefox.

## Local environment

- Apple M1 Pro, 16 GB memory. The owner's app may be running on ports 5173 and 8787: use the `VOYAGE_EYE_*` variables of
  [the architecture](architecture.md) for another copy, with its own data folder.
- Node.js 26.15.1 (LTS), the official build, is in `~/.local/opt/node-v26.15.1`. The snapshot job uses it: if that
  folder is moved or replaced, run `scripts/daily-snapshot.sh install` again.
- `~/.zshrc` puts that folder first, so new terminals use it. Homebrew's 22.4.1 is still installed and too old. It was not
  updated through Homebrew because that also upgrades 11 libraries, some shared with other programs.
- Installed: Homebrew, Java 22, Maven, `osmium`, `gh` (signed in), Playwright's Chromium. Missing: Docker, `ffmpeg`, PDF tools.
- Maven and osmium were installed with `--ignore-dependencies`, because Homebrew wanted to upgrade
  Java and a library Node.js needs. A later `brew install` or `brew upgrade` may do so.
- `data/` is local and ignored by git. **Do not delete `data/snapshots`:** its copies cannot be downloaded again. A new clone or
  git worktree does not contain `data/`.
- `data/rail/ways-fr-gb-it.opl` is the rail network of phase 1, kept as a fallback. `data/routing` also holds OpenRailRouting
  with France, Great Britain and Italy, for checking only: `results/scripts/router.sh serve`, then
  `node results/scripts/route.mjs`, from that folder.
