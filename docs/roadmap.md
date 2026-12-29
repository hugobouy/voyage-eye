# Roadmap

**Status:** accepted. **Current phase:** 5, plan accepted on 2026-12-29. Phases 0 to 4 are done.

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

**Done when** the owner makes a video from a new journey in the new layout, and the journeys already saved still open. Accepted by the owner on 2026-12-29.

## Phase 5: Public release

The first release runs on the user's own computer only: see [decisions](decisions.md). Tasks are in order, because the README and the teaser show the final screens and commands.

- [ ] 1. Ready-made rail network file (D8): about 41 MB compressed, with its date, its checksum and the ODbL notice. Attached to a GitHub release, not in git.
      Made and checked, with its description in `scripts/rail-network.json`. Still to do: attach it to its release ([how](data-sources.md))
- [x] 2. `npm run setup`: checks Node.js, then downloads the rail network and the timetables, today's and past ones. Says the size first, can be
      interrupted and run again, and needs neither `osmium` nor a shell script
- [x] 3. `npm start`: the finished page and the API from one server, at one address. `npm run dev` stays for contributors
- [x] 4. Save all journeys to a file, and add them back from one
- [ ] 5. Light security review of the local app, by an independent agent, and its fixes:
      requests from other websites and other computers, also through a proxy; downloaded files that are damaged, hostile or huge; files read by task 4;
      what the page loads from outside; dependencies and GitHub workflows; secrets in the whole git history.
      `SECURITY.md` says that the app has no login and must not be put on a network, and how to report a problem
- [x] 6. Clean-up before anyone can read it: `LICENSE` (MIT), personal details in the docs, issue forms, dependency updates, version 1.0.0 with its
      [release notes](release-notes/1.0.0.md). Still to do on GitHub, with task 11: description, topics and settings, and a last look at the old pull requests
- [ ] 7. Test on clean machines. The agent: a GitHub workflow, started by hand, that installs the app as the README says on macOS, Windows and Linux,
      then exports a short video in Chrome and checks the file. The owner: a whole export in Safari and Firefox on the Mac
- [x] 8. README for users: a short clip, what the app does, installation, a first video in five steps, what is covered, common problems,
      the memory and disk space needed, and what was tested: Windows and Linux by automatic tests only.
      The technical part moves to `CONTRIBUTING.md` and `docs`. Screenshots use invented journeys
- [x] 9. Teaser of 20 to 30 seconds, made with the app: several looks, a journey of several legs, short titles, invented journeys, the credits its
      sources require. Silent, unless the owner chooses music whose licence allows it
- [x] 10. Final licence review: dependencies, fonts, map, rail network file, short credits (Renfe), teaser, and any news on the
      Italian timetables. Nothing stops the release: [result and risks that stay](data-sources.md#final-licence-review)
- [ ] 11. Publish, in this order: the owner makes the repository public, then the release with the rail network file. Check the
      links to GitHub in the video and the credits, offer the short credits first, turn on private reports of security problems, protect `main`, and
      install once more from the public address. Open an issue that asks contributors to try real Windows and Linux computers. Announce it only after that

**Done when** the app installs from its public address on clean machines, following only the README, and exports a video.

**Open item, does not hold the release:** nobody has tried a real Windows or Linux computer. GitHub's machines have no graphics card, so the speed of a 4K
export and the look of the video there are not known. A contributor can check it later.

## Future releases

Not planned in detail, in no order:

- **Multi-language support,** in the interface and in the videos. Texts are written in about 40 files.
- **Hosting on a server,** for several users. Needs accounts, journeys kept apart, and limits on searches.
- **Camera "Follow, then zoom":** stays close until the destination, then shows the whole route. To test on short, long and mixed
  journeys: it needs a longer video, and town names chosen for the close view.

Also: vertical videos, buses that follow the real roads (needs road data, not tested), other countries, planes.
