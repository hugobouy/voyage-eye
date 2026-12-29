# Architecture

Accepted. Decisions: [decisions.md](decisions.md).

## Flow

```
Feeds ──> Providers ──> Journey ──> Path finder ──> Scene ──> Preview
(daily     (one per      (common     (OSM rails)     (pure     └──> MP4 export
snapshots)  source)       model)                     f(frame))
```

## Folders

| Folder | Contents |
|---|---|
| `src/core` | The common model: journeys, legs, stops, paths. No trains, feeds or interface |
| `src/modes` | What is specific to a kind of transport. `rail` finds the line a train follows, `indicative` joins the stops of a ferry or a bus |
| `src/providers` | One folder per data source. `trainline` reads the list of stations, `gtfs` and `netex` the saved timetables, `ports` is our list of ferry ports |
| `src/server` | The local API, and where journeys are saved |
| `src/scene` | What the video shows: draws any frame of it |
| `src/export` | Turns the frames into an MP4 file |
| `src/web` | The interface, in the browser |
| `tests` | The browser test of the main path. The other tests are next to the code they check |
| `experiments` | Small tests that answer one question. Not part of the app |
| `scripts` | Installing and starting the app, saving the timetables every day, adding past ones, preparing rail data, checking routes, making the small maps of the looks and the pictures of the README |
| `docs` | Short pages for people. `in-depth` has the detailed documents, `brand` the logo, `media` the pictures of the README |
| `data`, `exports` | Downloaded data and videos, on your computer only, never in git |

A folder's own configuration sits inside it. The root keeps only what applies to the whole project.

## Modules

Each module is a folder in `src`, created when it is first needed. `biome.json` rejects imports that cross the
boundaries between `core`, `providers`, `modes`, `server` and `web`: extend it when adding a module.

| Module | Responsibility | Must not know about |
|---|---|---|
| `core` | Journey, Leg, Stop, Path, Provenance; interfaces | Trains, feeds, UI |
| `providers/*` | One per source or format: fetch, normalise. `gtfs` and `netex` read several feeds each; what is particular to each feed is in their `feeds.ts`. What they share, choosing a saved copy, is in `providers/copies.ts`. `ports` is a list written by hand | Other providers, UI |
| `modes/rail` | Path finding on rails, train categories | Feeds, video |
| `modes/indicative` | A smooth curve through the stops and via points, for ferries and buses | Feeds, video |
| `scene` | Draws frame *n* of a journey: camera, line, labels | Feeds, network, clock |
| `export` | Steps through frames, encodes MP4 | What the scene shows |
| `server` | Local API, storage, jobs, secrets | UI |
| `web` | Interface | Feed formats |

**Front end and back end (D4).** `web` talks to `server` only through a [documented HTTP API](api.md). It never reads
local files or databases, and the API never exposes file paths. `server` never depends on `web`. Preview and
export run in the browser, so a hosted server would not have to encode video. Hosting would still need work
on users, storage and limits; none of that is planned now.

A new country adds a provider. A new mode, such as the plane, is added to `Mode` in `core`,
with its path finder in `server/main.ts`: its own `modes/*` module, or `modes/indicative`. The compiler then lists what is
missing: its icon (`scene/icons.ts`) and its words (`web/mode-text.ts`). Neither should require changes to `export`. The `scene` takes the
icon from the mode, but dashes a line only because its path says `isIndicative`.

A journey is a list of legs, each with its own mode, stops, provenance, via points and path. `scene` draws them all: `trip.ts`
joins their paths and says where the traveller is on each frame. The journey's page adds, changes, moves and removes legs, and
shows all of them on one map. A video needs the path of every leg.

`web/leg-routes.ts` keeps the path of each leg while the page is open, and asks again only for the leg that changed. It also saves
the via points: one request at a time for each leg, ignoring answers for a leg that was changed or removed meanwhile.
What has started goes on after leaving the page. Once all of it has ended, the list of journeys is read again, for the distances.

The page of a journey is `web/JourneyPage.tsx`. `web/JourneyTabs.tsx` holds what its two tabs share: the paths, the options of the video and the
export. A tab is made when it is first opened, and then only hidden. So the map keeps its view, and an export goes on. A hidden
preview does not play, and loads its new scene only when it is seen again. The address says which tab is open (`web/use-open-journey.ts`).

Everything on this page is inside its column, which is the only thing that scrolls. The map or the preview is a part of its tab, but placed on
the page and not in the column, so it stays in sight (`.journey-page` in `web/styles.scss`). The other pages scroll as a whole, and
`web/use-page-scroll.ts` brings the list of journeys back to where it was.

During an export, the tab of the route is disabled as a whole. A change that still arrives, such as a leg saved just before, waits
on the tab of the video until the export has ended (`web/use-held.ts`). `web/use-leave-guard.ts` keeps the journey on the page until the user agrees to
stop the export: the address has changed by then, and "Stay" puts it back.

The options of the video are saved with the journey (`web/use-video-options.ts`): half a second after the last change, one request at a
time, and at once when the user leaves the page. The server keeps them when the legs change, and forgets a name of the title when that end
of the journey gets another station. So does the open page. The server does not know the looks and colours, which belong to `scene`.

The forms for a new journey and the settings are in a panel (`web/SidePanel.tsx`), because Carbon has no stable one. It is the browser's own `<dialog>`, which keeps
the focus inside and gives it back. It stays on the page when closed, on every page, so that nothing typed is lost.

The page warns, without refusing, when a leg starts more than 20 km from the end of the one before, or is dated before it
(`web/leg-text.ts`). Changing trains across a city or walking to a port is less than that: Caen station is 14 km from its port.

## Settings

The theme and the way to write dates and distances are kept in the browser (`localStorage`), not on the server. `web/settings.ts` reads them,
with the default for anything missing or damaged, and `web/use-settings.ts` gives them to the page and to other tabs. A small script in
`web/index.html` sets the theme before the first picture, so that the page never flashes in the other one.

Dates and distances are written by `core/format.ts` alone, in fixed languages, never the one of the computer. The scene does not read the
settings: they are in the `VideoProject` it receives (`format`), so that a frame depends only on the project and its number.

## Common model

```ts
interface Journey {
  legs: Leg[];                     // in travel order, never empty
}

interface Leg {
  mode: 'rail' | 'ferry' | 'bus';
  operator?: string;               // may be unknown when entered by hand
  serviceName: string;             // "TGV INOUI 6607"
  serviceDate: string;             // local date of departure, also after midnight
  calls: Call[];                   // ordered
  provenance: {
    kind: 'scheduled' | 'observed' | 'manual';
    sourceId: string;
    snapshotDate?: string;
    credit?: string;               // what the licence of the timetable asks to write
    shortCredit?: string;          // what remains of it next to a link to docs/credits.md, if less
  };
}

interface Call {
  station: StationRef;             // id, name, coordinates, IANA time zone
  arrival?: string;                // ISO 8601 with offset
  departure?: string;
}

interface Path {
  line: LngLat[];
  distance: number;                // metres
  passes: number[];                // where each stop and via point is on the line
  isIndicative?: boolean;          // the line only joins the points: the real route is not known
}

interface PathFinder {
  // A via point says which two calls it lies between. Fails with an error naming the stop or via point at fault.
  find(calls: Call[], options?: { via?: ViaPoint[] }): Promise<Path>;
}
```

A saved leg also has an `id`, its via points, and a sketch of its route once it was found (`SavedLeg` in `core/api.ts`).

Known traps: services running past midnight, London–Paris time zones, trains that split or
join, one train under several numbers, and one station under different ids in each feed.

## Train search

1. Each timetable source picks the copy to use for the date (rules in `src/providers/copies.ts`) and reads the trains
   of that day and of the day before, for trains still running after midnight.
2. The server links each stop to our station list by its UIC code, or to the nearest station within 1,500 m when the stop
   has no code. A stop that is not in the list keeps the name and position of the timetable. A code always wins over the
   position, however far: the only wrong codes found are corrected in the list (`data-sources.md`).
3. A train is found when passengers can board at the first station and get off later at the second. Entries of the station
   list within 400 m count as one station, because large stations have several.
4. Trains with the same name and stations, leaving and arriving at the same times, are shown once: Renfe lists parts of a
   train as separate trains, and has some trains in two feeds. A train without any number in its name is left out when the
   same operator has one with a number, between the same stations at the same minutes: Trenitalia's trains in France.
5. Only that part of the train becomes a leg. Saving repeats the search, so the page cannot change what the
   timetable says.

Times are written with the time zone of each station, and the date is the local one at departure. The page shows them as
clocks at the stations do, and adds "(local times)" when the clocks at both ends differ.

The page then asks which stops have no railway in our data (`hasTrackNear` in `modes/rail`), to warn before saving. It is
a request of its own so that the search never waits for the rail network. Building the network pauses regularly: it held up
the server for 1.6 s, now for less than 0.1 s at a time (2026-12-27).

Nothing is stored: the last date searched stays in memory. A first search takes about 1 second, the next ones on the
same date a few milliseconds.

Trenitalia's file is much larger: 320 MB of XML. Reading it takes 3 to 6 seconds, of which 2 for the XML alone, in small
pieces, so that the server still answers other requests (it never stopped for more than 0.1 s). What we need of it is
small, about 40 MB, so the last two copies read stay in memory: another date then takes about 0.3 seconds, without
answering anything else. The wait comes back when the server restarts or when a date needs another copy. We preferred that
to a cache on disk, which would need its own format, version and cleaning. Reconsider it if people complain about the
wait. Measured 2026-12-27.

## What is covered

`server/coverage.ts` joins what each module knows. A timetable names the countries of its trains (`feeds.ts`) and the days of its copies, and
`providers/missing.ts` lists the known gaps. `modes/rail/regions.ts` lists the regions of `scripts/rail-network.sh`: a test compares them.
Neither the timetables nor the rail network are read for it.

The page only hides the one it was opened from (`web/App.tsx`, `web/use-leave-guard.ts`), which stays mounted: forms and maps are as they were when it closes. The side panel closes meanwhile, and
opens again on coming back.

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

## Path finder for trains

1. Cut OpenStreetMap railways into pieces of track between junctions, 500 m long at most.
2. Search for the fastest path (Dijkstra), using speed limits. Trains cannot turn by more than 60° at a junction.
3. A station means any piece of track that ends within 500 m of its point, closer ones preferred. No platform is
   chosen (D7).
4. At a stop the train continues, or reverses at a high cost, as at a terminus. To reverse it may go up to 1 km from the
   station, because the points to its next line can be beyond the platforms (Alcázar de San Juan).
5. The tracks are chosen for the journey as a whole, not stop by stop.

**Gauge.** Spain has two networks: 1668 mm for conventional lines, 1435 mm for most high-speed ones. The path finder keeps
them apart. A track with three rails exists once in each network, so sharing it does not let a train change. The
networks only join at the gauge changers that trains such as the Alvia drive through, which OpenStreetMap marks with
`railway=gauge_conversion` (30 in Spain). A track without a gauge in the map belongs to both. Metre gauge lines are left out.

**Data.** Users download a ready-made file with `npm run setup` ([D8](decisions.md)). It is made by `scripts/rail-network.sh`, which downloads the regions listed at its top, one at a time, and writes `data/rail/ways.opl`:
only the tracks trains can use, only the tags the path finder reads, and the gauge changers. Seven regions make 137 MB,
loaded in about 4 s with 1.4 GB of memory (2026-12-27).

The user corrects a wrong path with via points: same 500 m rule, but the train cannot reverse there. They are saved with
the leg. The page only lets the user place them from zoom 9, because 500 m is too small to aim at further out.

Checked by tests on tiny networks, by `npm run check:routes` on real ones, and once against a brute-force search on
about 80,000 random networks (2026-12-27).

## Indicative line

For ferries and buses, without sea routes or road data: a curve (centripetal Catmull-Rom) through all stops and via points
in order. Between two points alone it is a straight line on the map, which may cross land. The user bends it with via
points, placed anywhere.

## Export

1. Fix the project: legs with their paths, names, look, colour of the route, length, texts shown, way to write dates and
   distances. Then the file: 3840×2160, 2560×1440 or 1920×1080, at 60 or 30 frames per second.
2. For each frame, compute the scene from the frame number alone. The scene always counts 60 frames per second: a file at 30 has every
   second one, so the movement and the length are the same.
3. Draw the map at the chosen size and wait until all its tiles are loaded, then draw the route and all texts over it. The map
   itself has no text: MapLibre's labels depend on earlier frames, and would run into the title.
4. Encode as H.264 MP4, BT.709. At most 60 Mbps in 4K at 60 frames per second, and as much for each pixel at the other sizes. At 30 it is
   two thirds rather than half, because neighbouring frames differ more. A quiet map needs less: about 25 Mbps in 4K at 60 (2026-12-28).

The page asks the browser whether it can encode the choice. If not, it proposes the closest smaller size, or 30 frames per second when no size
works at 60. It never changes the choice by itself.

A still image is a PNG of the frame in the preview, at the chosen size. It is drawn on a canvas of its own, because reading the one of the
video would slow the export and change its colours. The page makes one file at a time, to spare memory.

Preview and export share the same scene code, so what is previewed is what is exported.
The [4K export test](../../experiments/export-4k/README.md) proved these steps and lists the traps.

## Saved journeys

`src/server/journey-store.ts` keeps them in `voyage-eye.sqlite`, in the data folder: one row per journey, with its legs and
the options of its video as JSON. The date of the first leg has its own column, to sort the list. The order of the rows says which one was
added last. Each change is read and written in one transaction. The file says which version wrote it (`user_version`):

| Version | Content |
|---|---|
| 1 | Journeys without legs |
| 2 | Journeys with legs. Since phase 4 they can also have options for the video, and legs a sketch. A version from before opens the file, but loses the options of a journey when it changes its legs |

**Sketches.** The list of journeys (`web/journey-sketch.ts`) needs a line and a distance, but calculating a route loads the rail network. So the server saves a sketch of
each route it finds (`src/server/sketch.ts`): 60 points at most, and the distance. A sketch says which stations and via points it was made for. One that
no longer matches its leg is not saved, and is left out when the journey is read or changed, also when the route arrived late or an older version
of the app moved a via point.

**File of journeys.** The user can save all journeys to a file, as a backup or for another computer, and add them back (`src/server/journeys-file.ts`).
The file is made of the journeys as they are saved, so its `version` goes up whenever a saved journey gets something new, and older files must still be
read. The checks must accept everything the app saves: a new field needs its check there, and its case in the test that saves and adds back one journey of
each kind. Journeys are added in one transaction, in the order of the file, so "recently added" is the same on a new computer.

The server opens `voyage-eye.sqlite` only once it has its port. If the port is used, by another copy of the app for example, it stops
with a message and changes nothing.

A file of version 1 is converted when the server starts. It first saves a copy next to the file,
`voyage-eye-before-legs.sqlite`, then converts all journeys in one transaction, or none. Without a new copy it does not
convert, and the server does not start: if there is already a copy, move it elsewhere. When copying or converting fails,
the copy just made is removed, so that the next start can try again. A file of a newer version is refused.

An old app on another port may have the file open during the conversion, and go on writing journeys without legs. They are
converted at the next start.

## Development environment

Node.js 26 (LTS) or newer, with npm. Node.js runs the server's TypeScript directly, so only `web` has a build step.
In development (`npm run dev`), Vite serves the page on port 5173 and forwards `/api` to the server on port 8787. Both listen on
127.0.0.1 only. Vite does not check for proxies on its own files, and serves the whole folder of the project, with `data`: another reason to
never open it to a network. It lets no other website show the page in a frame.

## Installation and start

`npm run setup` (`scripts/setup.mjs`) says what it will download, asks once, then does each part even if another one failed: the rail
network, the list of stations, today's timetables, those of the archive. A file gets its final name only once it is complete and checked, so it can
be stopped at any time. A rail network that is already there is never replaced without `--replace-rail`.

`npm start` (`scripts/start.ts`) builds the page, in about 3 seconds, and serves it with the API from one server, on port 5173: the address must stay the same,
because browsers keep the settings for each address. `server/page.ts` serves the files:

- They are read into memory at the start. No address can lead to another file, and a new build does not disturb an app that is running.
- Only the names of this computer are answered, and never a request with the headers that proxies add. This catches an app opened to a network by
  mistake, but not every proxy: nginx adds none by default. Other websites cannot use the files either. All this holds for the API too.
- A link may open the page, but not in a frame.
- A `Content-Security-Policy` lets the page load and run only its own files, and talk only to this server and to OpenFreeMap. Something new that the page
  needs from elsewhere must be added there: a browser test fails otherwise. `npm run dev` only forbids frames.

Downloads have limits. The rail network and the list of stations must have the SHA-256 written in the code. Timetables change every day, so
they cannot: a download stops at 200 MB (`scripts/read-body.mjs`), and a GTFS table that would unpack to more is refused.

## Two copies side by side

These environment variables change where the app runs, for example to have two copies of it side by side:

| Variable | Default | Meaning |
|---|---|---|
| `VOYAGE_EYE_PORT` | 5173 | Port of the page: the one to open |
| `VOYAGE_EYE_API_PORT` | 8787 | Port of the server in development. `npm start` has only the port of the page |
| `VOYAGE_EYE_DATA` | `data` | Folder of the server's data: journeys, stations, timetables, rail network. `setup`, `snapshot.mjs` and `archive.mjs` use it too. The shell scripts and `check:routes` always use `data` |

`VOYAGE_EYE_PORT=5183 VOYAGE_EYE_API_PORT=8797 VOYAGE_EYE_DATA=/tmp/voyage-eye npm run dev`

In PowerShell on Windows: `$env:VOYAGE_EYE_PORT=5183; npm start`
