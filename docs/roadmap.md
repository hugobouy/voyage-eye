# Roadmap

**Status:** accepted. **Current phase:** 2, not started. Phases 0 and 1 are done.

Each phase ends with something you can check. No dates: a phase starts when the previous one
is done. Daily snapshots are the exception and keep running from phase 0 onwards.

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

- [ ] Browser test of the main path (`CONTRIBUTING.md`), before its screens change
- [ ] Rail data for Belgium, the Netherlands and western Germany: most Eurostar trains go there. Until then, warn in the
      search results
- [ ] Spain
- [ ] Great Britain, with manual entry only (its schedule needs an account, see D3)
- [ ] Italy
- [ ] Cross-border trains and time zones
- [ ] Older dates from the monthly archive, where licences allow it

**Done when** one real journey per country exports correctly, using manual entry where no
feed is available.

## Phase 3: Public release

- [ ] More video options
- [ ] Ready-made rail network file, published under ODbL (D8)
- [ ] Simple installation, tested on a clean machine
- [ ] Final licence review, including written confirmation for Italy
- [ ] Licence file, contribution guide, screenshots

**Done when** someone else can install it and export a video without help.

## Later

Journeys with several legs, other countries, then other modes: bus, ferry, plane.
