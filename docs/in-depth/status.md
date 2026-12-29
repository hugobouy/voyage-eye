# Status

Handover between sessions. Keep it to one page: replace old text, do not append a log.

**Updated:** 2026-12-29. **Phase:** 5 (public release), on the branch `phase-5`. Tasks 1 to 10 are done, except the publication of the file of task 1, see the [roadmap](roadmap.md).
Trains can be found by stations and date in France, Spain, Italy and on Eurostar. British trains, ferries and buses are
entered by hand. A journey has one or several legs, each with its own type of transport. It gets a route on a map, which can be
corrected, and one video in one of five looks. Journeys are shown as tiles, and each one has a page with the tabs Route and Video.

## Done

- **Phases 0 to 4:** search in the timetables of seven sources, entry by hand, routes on the real railways of seven regions, journeys of several legs, five looks,
  export in up to 4K. What each phase brought is in the [roadmap](roadmap.md).
- **Installation:** `npm install`, `npm run setup`, `npm start`. The ready-made rail network is made and checked, but not published yet.
- **Journeys to a file and back,** from the settings.
- **Two independent reviews** of phase 5, security and licences. Nothing serious was found. What was left is in [SECURITY.md](../../SECURITY.md) and below.
- **README** with screenshots, and a teaser made with the app (`experiments/teaser`).
- **Clean machines:** a workflow installs the app on macOS, Windows and Linux and exports a video, see [tests](testing.md). It uses a short invented railway
  until the ready-made file is published.
- **Documents in two levels:** short pages for people in `docs`, details here. `npm test` checks the links between them.

## Next, in order

1. The owner reviews the final pull request and merges `phase-5` into `main`.
2. Task 11, publication. The rail network file must be published before anyone can install the app. Look at the answer to the Italian
   association, due by 17 January 2027 ([open point](data-sources.md)).
3. Once the rail network file is published: run the workflow "Install" from `main` with the past timetables. Its page must say that the published
   file was used. Then remove the replacement in `tests/clean-install` (`ways.opl`, and its part of `check-setup.mjs`).
4. The owner decides on a backup of all of `data`: the file of journeys does not contain the timetables.

The daily job of the owner saves new timetables by itself. Its weak points, none seen in practice: nothing tells the user when it fails (look at
`data/snapshots/job.log`), a day is lost if the computer is off or offline at all its runs, and only the first bytes of a download are checked.

## Known limitations

- **Holyhead – Dublin:** the straight line crosses the tip of Holy Island: a via point at sea avoids it.
- **Trains without a route:** no rail data for Switzerland, Luxembourg, southern Germany and Portugal. On 27 December, no
  Eurostar train had such a stop, and 690 of 4,975 SNCF trains did. A station near a track can still have no connecting line.
  One leg without a route blocks the video of the whole journey.
- **No backup:** nothing in `data` is copied to another disk. The journeys can be saved to a file. Timetables saved by the daily job cannot be downloaded again.
- **A backup over 20 MB,** thousands of journeys, can be saved but not added back.
- **Security, left as they are:** a proxy that leaves no mark is not detected, Italian timetables unpack without a limit, and a redirect to `http` is followed
  for daily timetables.
- **Great Britain:** manual entry only, because the schedule needs an account (D3).
- **Spain:** Ouigo seems to need an API key, no source was found for Iryo. Renfe's file may list a few coaches as trains.
- **Italy, licence:** the timetables may be used free of charge if the source is named, but nobody has confirmed it for monetised videos in
  so many words. Accepted by the owner, see [data sources](data-sources.md).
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

- Saved journeys are in `data/voyage-eye.sqlite`. **Do not delete it.** A file from before phase 3 is converted at the first
  start, and older versions cannot open it any more. `voyage-eye-before-legs.sqlite` is the copy made just before.
- A train from a timetable cannot be corrected by hand: it is searched again, or entered by hand and marked so.
- A new leg always opens on the train search, also where it has no trains (Great Britain).
- After a ferry, the departure of the next train is not filled in, because trains do not stop at ports.
- Bus stops are not listed: the user chooses the nearest railway station.
- If the server takes more than 30 seconds to save a new journey, the page says it failed: saving again can then add it twice.
- A journey saved before phase 4 gets its sketch and distance once its page has been opened.
- `.npmrc` blocks install scripts, because Carbon's packages run a telemetry script. Do not allow it.

## Route and path finder

- The rail network takes about 5 s and 1.4 GB of memory to load, on the first route or the first search with results.
- About 0.3 s between two stops. It runs again after each change of via point.
- **Passing near counts as stopping.** Arras – Lille Flandres – Dunkerque passes 448 m from Flandres instead of entering it.
- Ulldecona – Tortosa – L'Aldea gets a detour of 370 km: the train reverses where no stop is listed.
- The background map comes from OpenFreeMap, so it needs an internet connection. The route itself does not.
- If the last save fails after leaving the page of a journey, nothing tells the user.
- After choosing a leg, only zooming out shows the whole journey again: a button would help. Names near the edge can be cut.
- When a leg changes in another browser tab, the map does not move to its new route.
- Below 448 px of height, the whole page of a journey scrolls.
- Going back to a version before phase 4 is safe to read journeys. Changing a leg there removes the choices for the video of that journey.
- If the server takes seconds to answer after Cancel in the form of a leg, a via point added meanwhile can be lost. Only seen with
  an artificial delay.
- If only port 8787 is taken by an older copy of the app, `npm run dev` says so, but its page opens and talks to the older copy.
- **Unexplained:** the map was drawn too small once, at the first start of the development server.

## Video

- Pace: `PULL_BACK` and `CLOSER` in `src/scene/camera.ts`, `MOVEMENT` in `timeline.ts`. Looks: `src/scene/looks.ts`.
- If saving the choices of the video fails twice and the user leaves the page, they are lost without a message.
- Two browser tabs on the video of one journey: the last one changed replaces the choices of the other.
- The camera can cross fast between two legs that start far apart, faster still in the long length ([design](design.md)).
- A hidden date is left out of the video, the credits and the name of the file. The credits still say when the timetable was saved.
- A single word of about 58 letters as departure gets no name on the map.
- Between 1.5 and 3 s the map can show no town name, because towns are chosen for the final view.
- Names fade before the credit of the map, but the route and the dots of stops can still pass over it.
- Where several stops are very close, one can have a dot without a name.
- Journeys saved before 1.0.0 with a Renfe train name the archive in their credits, even when it was not used.
- Between two legs, the icon can pass over the name of the station for a moment. The names of the two ends avoid it.

**Checked by the owner** on 2026-12-28: the journey page in Safari, Zen (made from Firefox) and Chrome, and on 2026-12-29 a whole
export in Safari 27 and Firefox 149. **Not checked anywhere:** screen readers and touch.
The agent cannot test Safari (its remote automation is off) or Firefox (it does not start in the agent's restricted shell).
