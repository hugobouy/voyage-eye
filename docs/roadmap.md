# Roadmap

**Status:** accepted. **Current phase:** 3, built and checked, waiting for the owner's review. Phases 0 to 2 are done.

Each phase ends with something you can check. No dates: a phase starts when the previous one
is done. Daily snapshots are the exception and keep running from phase 0 onwards.

## To check on 29 December 2026

- [ ] **Anglesey on the background map.** OpenFreeMap's version `20261220_080001_pt` draws this Welsh island as sea
      ([their issue](https://github.com/hyperknot/openfreemap/issues/165)). The corrected version was announced for
      29 December. Open https://tiles.openfreemap.org/planet: once it names `20261227_080001_pt` or later, look at a video
      frame that shows the island. If the island is there, delete the branch `test/anglesey-map`, tick this item, and
      update `status.md` and `data-sources.md`. If not, read the issue again and tell the owner.

## Phase 0: Prove the data

- [x] Script that saves copies of the timetables (`scripts/snapshot.mjs`)
- [x] Run it every day automatically (`scripts/daily-snapshot.sh`)
- [x] Open the Italian file: are the Frecce in it? Yes
- [x] Find a British source that allows commercial use: Network Rail open data
- [x] Compute the four [reference journeys](reference-journeys.md) with our own router and compare
      them with the real lines (the British stop list is incomplete)
- [x] Confirm or change the proposed stack in `decisions.md`

**Done when** we know, for each country, which source we use (or that it is manual entry), and the four routes look right.

## Phase 1: First video (France)

- [x] Project setup: modules, tests, automatic checks
- [x] Short test of 4K 60 fps export in the browser, before building on it
- [x] Path finder in TypeScript, tested on the reference routes
- [x] Manual journey entry
- [x] Route on the map, with via points to correct it
- [x] Search by stations and date, then choose a train
- [x] One video style, with preview, 4K 60 fps export and credits
- [x] Choice of five looks for the video

**Done when** you use an exported clip in a real YouTube video. Declared done by the owner on 2026-12-27.

## Phase 2: Four countries

- [x] Browser test of the main path (`CONTRIBUTING.md`), before its screens change
- [x] Ferry and bus, entered by hand, one per journey. The line is a smooth curve through the stops and via points, starting
      with Holyhead – Dublin. Needs a short list of ports
- [x] Dashed line wherever the real path is not known
- [x] Icon in the video showing the type of transport
- [x] Rail data for Belgium, the Netherlands and western Germany: most Eurostar trains go there. Until then, warn in the
      search results
- [x] Spain
- [x] Great Britain, with manual entry only (its schedule needs an account, see D3)
- [x] Italy
- [x] Cross-border trains and time zones
- [x] Older dates from the monthly archive, where licences allow it

**Done when** one real journey per country exports correctly, using manual entry where no
feed is available, and the Holyhead – Dublin ferry exports too. Checked on 2026-12-27, accepted by the owner on 2026-12-28.

## Phase 3: Several types of transport in one journey

- [x] A journey made of several legs, each with its own type of transport, for example train, replacement bus, train
- [x] Enter, change and reorder the legs. A leg can come from the train search or be entered by hand
- [x] One video for the whole journey: the icon and the line style change with each leg, and so do the texts
- [x] Credits and provenance for each leg
- [x] Journeys already saved still open

**Done when** a real journey with a train and a replacement bus exports as one video. Checked on 2026-12-28, see `status.md`.

## Phase 4: Public release

- [ ] More video options
- [ ] Ready-made rail network file, published under ODbL (D8)
- [ ] Simple installation, tested on a clean machine
- [ ] Final licence review, including written confirmation for Italy
- [ ] Licence file, contribution guide, screenshots

**Done when** someone else can install it and export a video without help.

## Later

Buses that follow the real roads (needs road data, not tested), other countries, planes.
