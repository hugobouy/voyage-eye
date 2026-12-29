# Roadmap

**Status:** accepted. **Current phase:** 4, built and waiting for the owner. Phases 0 to 3 are done.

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

**Done when** a real journey with a train and a replacement bus exports as one video. Checked and merged by the owner on 2026-12-28.

## Phase 4: Look and user experience

Layout in [design.md](design.md), logo and colours in [brand.md](brand.md).

- [x] Brand: logo and its files, colours and type
- [x] 1. Options of the video saved with the journey, and journeys sorted by date of travel or recently added. The very tall video
      page the owner saw is gone: the page now has the height of the window
- [x] 2. Video: length, colour of the route, which texts are shown, and "Made with Voyage Eye"
- [x] 3. Export: size, 60 or 30 frames per second, still image
- [x] 4. Shorter credits to paste, and a page with the full ones
- [x] 5. New style and top bar. Settings: light or dark, date format, kilometres or miles
- [x] 6. Sketch and distance of each journey, for the list
- [x] 7. Journeys page, with the forms in a panel at the side
- [x] 8. One page for a journey, with the tabs Route and Video
- [x] 9. The five looks on the route map too, chosen on the map and used for the video
- [x] 10. What is covered: countries, timetables and saved copies
- [x] 11. Final check: exports and two independent reviews
- [x] 12. After the owner's first look: pages that fit the window, controls as in the mockup, outlines in the colour of the map
- [x] Look at it in Safari, Firefox (Zen) and Chrome: done by the owner on 2026-12-28

**Done when** the owner makes a video from a new journey in the new layout, and the journeys already saved still open.

## Phase 5: Public release

- [ ] Ready-made rail network file, published under ODbL (D8)
- [ ] Simple installation, tested on a clean machine
- [ ] Final licence review, including written confirmation for Italy and the short credits (Renfe, Italy)
- [ ] Licence file, contribution guide, screenshots
- [ ] Once the repository is public: check the links to GitHub in the video and the credits, and offer the short credits first

**Done when** someone else can install it and export a video without help.

## Later

After the public release:

- **French,** in the interface and in the videos. Texts are written in about 40 files.
- **Camera "Follow, then zoom":** stays close until the destination, then shows the whole route. To test on short, long and mixed
  journeys: it needs a longer video, and town names chosen for the close view.

Also: vertical videos, buses that follow the real roads (needs road data, not tested), other countries, planes.
