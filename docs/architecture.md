# Architecture (proposed)

Nothing here is built. Status of each choice: `docs/decisions.md`.

## Flow

```
Feeds ──> Providers ──> Journey ──> Path finder ──> Scene ──> Preview
(daily     (one per      (common     (OSM rails)     (pure     └──> MP4 export
snapshots)  source)       model)                     f(frame))
```

## Modules

| Module | Responsibility | Must not know about |
|---|---|---|
| `core` | Journey, Stop, Path, Provenance; interfaces | Trains, feeds, UI |
| `providers/*` | One per source: fetch, snapshot, normalise | Other providers, UI |
| `modes/rail` | Path finding on rails, train categories | Feeds, video |
| `scene` | Draws frame *n* of a journey: camera, line, labels | Feeds, network, clock |
| `export` | Steps through frames, encodes MP4 | What the scene shows |
| `server` | Local API, storage, jobs, secrets | UI |
| `web` | Interface | Feed formats |

A new country adds a provider. A new mode (bus, ferry, plane) adds a `modes/*` module with
its own path finder. Neither should require changes to `scene` or `export`.

## Common model

```ts
interface Journey {
  mode: 'rail';                    // more later
  operator: string;
  serviceName: string;             // "TGV INOUI 6607"
  serviceDate: string;             // local operating day, not always the calendar day
  calls: Call[];                   // ordered
  provenance: {
    kind: 'scheduled' | 'observed' | 'manual';
    sourceId: string;
    snapshotDate?: string;
  };
}

interface Call {
  station: StationRef;             // id, name, coordinates, IANA time zone
  arrival?: string;                // ISO 8601 with offset
  departure?: string;
}

interface PathFinder {
  find(calls: Call[], options: { via?: LngLat[] }): Promise<Path>;
}
```

Known traps: services running past midnight, London–Paris time zones, trains that split or
join, one train under several numbers, and one station under different ids in each feed.

## Proposed stack

| Need | Choice | Licence | Why |
|---|---|---|---|
| Language | TypeScript | Apache-2.0 | One language across the app |
| UI | React, Vite | MIT | Widely known by contributors and agents |
| Design system | Carbon | Apache-2.0 | See `design.md` |
| Map | MapLibre GL JS | BSD-3-Clause | Open source, tested at 4K |
| Encoding | WebCodecs with Mediabunny | MPL-2.0 | Hardware encoding, no FFmpeg install |
| Local server | Hono on Node.js | MIT | Small |
| Storage | SQLite | Public domain | One file, enough for this volume |
| Rail routing | OpenRailRouting, run locally | Apache-2.0 | Purpose-built for rails. Needs Java |
| Tests, formatting | Vitest, Playwright, Biome | MIT, Apache-2.0 | – |

**Alternative considered: [MOTIS](https://github.com/motis-project/motis)** (MIT). One program that reads
GTFS and NeTEx, searches trains and computes shapes from OpenStreetMap. Tempting, but it is
built to plan future trips over one current timetable, while we need simple lookups across many
past snapshots. Reconsider it if NeTEx import or OpenRailRouting proves painful in phase 0.

**pfaedle** also computes shapes, but is GPL-3.0. Usable as a separate tool, not as a library.

## Export

1. Fix the project: journey, path, style, duration, size.
2. For each frame, compute the scene from the frame number alone.
3. Draw the map at 3840×2160, wait until all its tiles are loaded, then draw overlays.
4. Encode as H.264 MP4, BT.709, 60 fps, 53–68 Mbps.

Preview and export share the same scene code, so what is previewed is what is exported.

## Development environment

Vite 8 needs Node.js 20.19+ or 22.12+. The assessment machine has 22.4.1, so update first.
