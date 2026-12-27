# Roadmap

**Status:** accepted. **Current phase:** 0, in progress.

Each phase ends with something you can check. No dates: a phase starts when the previous one
is done. Daily snapshots are the exception and keep running from phase 0 onwards.

## Phase 0: Prove the data

- [x] Script that saves copies of the timetables (`scripts/snapshot.mjs`)
- [ ] Run it every day automatically
- [x] Open the Italian file: are the Frecce in it? Yes
- [x] Find a British source that allows commercial use: Network Rail open data
- [ ] Open the British schedule feed (needs a Network Rail account)
- [ ] Compute the four [reference journeys](reference-journeys.md) with our own router and compare
      them with the real lines
- [ ] Confirm or change the proposed stack in `decisions.md`

**Done when** we know, for each country, which source we use, and the four routes look right.

## Phase 1: First video (France)

- [ ] Project setup: modules, tests, automatic checks
- [ ] Search by stations and date, then choose a train
- [ ] Manual journey entry
- [ ] Route on the map, with via points to correct it
- [ ] One video style, with preview, 4K 60 fps export and credits

**Done when** you use an exported clip in a real YouTube video.

## Phase 2: Four countries

- [ ] Spain
- [ ] Great Britain, if the terms allow it
- [ ] Italy
- [ ] Cross-border trains and time zones
- [ ] Older dates from the monthly archive, where licences allow it

**Done when** one real journey per country exports correctly, using manual entry where no
feed is available.

## Phase 3: Public release

- [ ] More video styles and options
- [ ] Simple installation, tested on a clean machine
- [ ] Final licence review, including written confirmation for Italy
- [ ] Licence file, contribution guide, screenshots

**Done when** someone else can install it and export a video without help.

## Later

Journeys with several legs, other countries, then other modes: bus, ferry, plane.
