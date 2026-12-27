# Architecture

Accepted, being built. Decisions: `docs/decisions.md`.

## Flow

```
Feeds ──> Providers ──> Journey ──> Path finder ──> Scene ──> Preview
(daily     (one per      (common     (OSM rails)     (pure     └──> MP4 export
snapshots)  source)       model)                     f(frame))
```

## Modules

Each module is a folder in `src`, created when it is first needed. `biome.json` rejects imports that cross the
boundaries between `core`, `providers`, `modes`, `server` and `web`: extend it when adding a module.

| Module | Responsibility | Must not know about |
|---|---|---|
| `core` | Journey, Stop, Path, Provenance; interfaces | Trains, feeds, UI |
| `providers/*` | One per source or format: fetch, normalise. `gtfs` and `netex` read several feeds each; what is particular to each feed is in their `feeds.ts`. What they share, choosing a saved copy, is in `providers/copies.ts` | Other providers, UI |
| `modes/rail` | Path finding on rails, train categories | Feeds, video |
| `scene` | Draws frame *n* of a journey: camera, line, labels | Feeds, network, clock |
| `export` | Steps through frames, encodes MP4 | What the scene shows |
| `server` | Local API, storage, jobs, secrets | UI |
| `web` | Interface | Feed formats |

**Front end and back end (D4).** `web` talks to `server` only through a [documented HTTP API](api.md). It never reads
local files or databases, and the API never exposes file paths. `server` never depends on `web`. Preview and
export run in the browser, so a hosted server would not have to encode video. Hosting would still need work
on users, storage and limits; none of that is planned now.

A new country adds a provider. A new mode (bus, ferry, plane) adds a `modes/*` module with
its own path finder. Neither should require changes to `export`. The `scene` only learns two things about a mode: its icon,
and whether the line is indicative (dashed).

Planned: ferry and bus first, one mode per journey (roadmap, phase 2), then journeys with several legs (phase 3). Build the
first so that the mode and "indicative" can later belong to a leg instead of the whole journey.

## Common model

```ts
interface Journey {
  mode: 'rail';                    // more later
  operator?: string;               // may be unknown when entered by hand
  serviceName: string;             // "TGV INOUI 6607"
  serviceDate: string;             // local date of departure, also after midnight
  calls: Call[];                   // ordered
  provenance: {
    kind: 'scheduled' | 'observed' | 'manual';
    sourceId: string;
    snapshotDate?: string;
    credit?: string;               // what the licence of the timetable asks to write
  };
}

interface Call {
  station: StationRef;             // id, name, coordinates, IANA time zone
  arrival?: string;                // ISO 8601 with offset
  departure?: string;
}

interface PathFinder {
  // A via point says which two calls it lies between. Fails with an error naming the stop or via point at fault.
  find(calls: Call[], options?: { via?: ViaPoint[] }): Promise<Path>;
}
```

Known traps: services running past midnight, London–Paris time zones, trains that split or
join, one train under several numbers, and one station under different ids in each feed.

## Train search

1. Each timetable source picks the copy to use for the date (rules in `src/providers/copies.ts`) and reads the trains
   of that day and of the day before, for trains still running after midnight.
2. The server links each stop to our station list by its UIC code, or to the nearest station within 1,500 m when the stop
   has no code. A stop that is not in the list keeps the name and position of the timetable.
3. A train is found when passengers can board at the first station and get off later at the second. Entries of the station
   list within 400 m count as one station, because large stations have several.
4. Trains with the same name and stations, leaving and arriving at the same times, are shown once: Renfe lists parts of a
   train as separate trains, and has some trains in two feeds.
5. Only that part of the train becomes a journey. Saving repeats the search, so the page cannot change what the
   timetable says.

Nothing is stored: the last date searched stays in memory. A first search takes about 1 second, the next ones on the
same date a few milliseconds.

Trenitalia's file is much larger: 320 MB of XML. Reading it takes 3 to 6 seconds, of which 2 for the XML alone, in small
pieces, so that the server still answers other requests (it never stopped for more than 0.1 s). What we need of it is
small, about 40 MB, so the last two copies read stay in memory: another date then takes about 0.3 seconds, without
answering anything else. The wait comes back when the server restarts or when a date needs another copy. We preferred that
to a cache on disk, which would need its own format, version and cleaning. Reconsider it if people complain about the
wait. Measured 2026-12-27.

## Stack

| Need | Choice | Licence | Why |
|---|---|---|---|
| Language | TypeScript | Apache-2.0 | One language across the app |
| UI | React, Vite | MIT | Widely known by contributors and agents |
| Design system | Carbon | Apache-2.0 | See `design.md` |
| Map | MapLibre GL JS | BSD-3-Clause | Open source, tested at 4K |
| Encoding | WebCodecs with Mediabunny | MPL-2.0 | Hardware encoding, no FFmpeg install |
| Local server | Hono on Node.js | MIT | Small |
| Unpacking timetables | fflate | MIT | Small, no dependencies |
| Reading NeTEx | saxes | ISC | Reads XML piece by piece, and refuses a damaged file |
| Storage | SQLite | Public domain | One file, enough for this volume |
| Rail routing | Our own path finder | MIT | No Java (D5), in `src/modes/rail`. Checked against OpenRailRouting |
| Tests, formatting | Vitest, Playwright, Biome | MIT, Apache-2.0 | – |

**Alternative considered: [MOTIS](https://github.com/motis-project/motis)** (MIT). One program that reads
GTFS and NeTEx, searches trains and computes shapes from OpenStreetMap. Tempting, but it is
built to plan future trips over one current timetable, while we need simple lookups across many
past snapshots. Reconsider it if importing NeTEx proves painful.

**pfaedle** also computes shapes, but is GPL-3.0. Usable as a separate tool, not as a library.

## Path finder

1. Cut OpenStreetMap railways into pieces of track between junctions, 500 m long at most.
2. Search for the fastest path (Dijkstra), using speed limits. Trains cannot turn by more than 60° at a junction.
3. A station means any piece of track that ends within 500 m of its point, closer ones preferred. No platform is
   chosen (D7).
4. At a stop the train continues, or reverses at a high cost, as at a terminus.

5. The tracks are chosen for the journey as a whole, not stop by stop.

The user corrects a wrong path with via points: same 500 m rule, but the train cannot reverse there. They are saved with
the journey. The page only lets the user place them from zoom 9, because 500 m is too small to aim at further out.

Checked by tests on tiny networks, by `npm run check:routes` on real ones, and once against a brute-force search on
about 80,000 random networks (2026-12-27).

## Export

1. Fix the project: journey, path, look, duration, size.
2. For each frame, compute the scene from the frame number alone.
3. Draw the map at 3840×2160 and wait until all its tiles are loaded, then draw the route and all texts over it. The map
   itself has no text: MapLibre's labels depend on earlier frames, and would run into the title.
4. Encode as H.264 MP4, BT.709, 60 fps, 60 Mbps at most. A quiet map needs less: about 27 Mbps.

Preview and export share the same scene code, so what is previewed is what is exported.
The [4K export test](../experiments/export-4k/README.md) proved these steps and lists the traps.

## Development environment

Node.js 26 (LTS) or newer, with npm. Node.js runs the server's TypeScript directly, so only `web` has a build step.
In development, Vite serves the page on port 5173 and forwards `/api` to the server on port 8787. Both listen on
127.0.0.1 only.
