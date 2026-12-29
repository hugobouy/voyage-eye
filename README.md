# Voyage Eye

Turn a train journey into an animated 4K map video.

Pick two stations and a date, choose the train you took, see its route on the real
tracks, and export a clip of up to 3840×2160 at 60 fps for your travel video.

**Status:** early development. You can find a train of SNCF, Eurostar, Renfe, Trenitalia (Italy and France) or Italo by stations and date, or enter a train, ferry or bus journey by hand, correct its route on a map, and export its video. See [current status](docs/status.md).

- [Assessment](docs/assessment.md): what is feasible, and the main risks
- [Roadmap](docs/roadmap.md): phases and current status
- [Data sources](docs/data-sources.md): feeds, coverage, licences
- [Credits](docs/credits.md): the sources of the videos, for their viewers
- [Architecture](docs/architecture.md): structure and stack
- [Local API](docs/api.md): how the page talks to the server
- [Design](docs/design.md): layout, design system and rules
- [Brand](docs/brand.md): logo, colours and type
- [Decisions](docs/decisions.md): what is decided and what is still open
- [Contributing](CONTRIBUTING.md): branches, commits, pull requests

To run it, with Node.js 26 or newer: `npm install`, then `npm run setup`, which downloads the railways and timetables (about 140 MB), then
`npm start`, and open http://127.0.0.1:5173. The next times, only `npm start`.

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
| `scripts` | Installing and starting the app, saving the timetables every day, adding past ones, preparing rail data, checking routes and making the small maps of the looks |
| `docs` | Decisions, plans, sources and design |
| `data`, `exports` | Downloaded data and videos, on your computer only, never in git |

[Architecture](docs/architecture.md) lists the modules still to come. A folder's own configuration sits inside it; the
root keeps only what applies to the whole project.

First scope: trains in France, Italy, Spain and Great Britain. Runs locally.

**Licence:** the code is under the [MIT licence](LICENSE). Timetables, maps and stations keep [their own licences](docs/data-sources.md), and
videos need [credits](docs/credits.md). The ready-made rail network file is OpenStreetMap data, under the ODbL.
