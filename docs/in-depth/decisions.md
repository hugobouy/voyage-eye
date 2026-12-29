# Decisions

Statuses: **Accepted**, **Proposed** (recommended, not confirmed), **Open** (needs an answer).

## Accepted

| Decision | Date |
|---|---|
| Web app running locally | 2026-12-27 |
| Trains first, modular for other modes | 2026-12-27 |
| France, Italy, Spain, Great Britain first | 2026-12-27 |
| Export at up to 3840×2160, 60 fps. Smaller sizes and 30 fps can be chosen since phase 4 | 2026-12-27 |
| Open source once ready; private for now | 2026-12-27 |
| Project knowledge lives in Markdown in the repository | 2026-12-27 |
| D1. Videos may be monetised: only use sources whose terms allow commercial use. Excludes the free Realtime Trains tier and the BusOne Trenitalia feed (including its copies in the Transitous archive) | 2026-12-27 |
| Roadmap phases, starting with phase 0 | 2026-12-27 |
| Great Britain: Network Rail open data instead of gb-transit, because of D1 | 2026-12-27 |
| D2. The timetable is enough. Train times help the user recognise their train; the first version of the video does not show them. Differences of a few minutes are acceptable | 2026-12-27 |
| Short-lived branches, squash merge, Conventional Commits. See `CONTRIBUTING.md` | 2026-12-27 |
| The main agent coordinates and delegates substantial work to subagents. See `AGENTS.md` | 2026-12-27 |
| D3. Plug and play: the tool must work without creating any account. Sources that need one are optional extras at most | 2026-12-27 |
| Manual journey entry is the fallback wherever no timetable is available (was P2) | 2026-12-27 |
| Great Britain: no timetable search for now, manual entry only, because of D3 | 2026-12-27 |
| MIT licence for our code (was P7) | 2026-12-27 |
| D4. Front end and back end are clearly separated, so that the app could be hosted on a server one day | 2026-12-27 |
| D5. Avoid requiring Java when possible | 2026-12-27 |
| Our own small path finder, without Java (was P6). Tested: it matches OpenRailRouting on the four reference routes | 2026-12-27 |
| TypeScript for the front end and the back end | 2026-12-27 |
| D6. Keep the tool simple, so that it is easy to understand and contribute to | 2026-12-27 |
| D7. The first version shows the railway line, not the exact track or platform (replaces P9) | 2026-12-27 |
| Daily feed snapshots, because past timetables disappear (was P1) | 2026-12-27 |
| Build France end to end first: good official feed, clear licence (was P3) | 2026-12-27 |
| Carbon for the interface (was P4) | 2026-12-27 |
| MapLibre, WebCodecs and Mediabunny for the map and video (was P5) | 2026-12-27 |
| D8. Publish a small ready-made rail network file, under ODbL with OpenStreetMap credit. Timetables are still downloaded by each user from the operators, never redistributed (replaces P8) | 2026-12-27 |
| Few, fast tests that arrive with the code they protect; heavier checks run locally (was P10). See `testing.md` | 2026-12-27 |
| Station names and positions come from the Trainline list, at a fixed version, downloaded once when the server first starts | 2026-12-27 |
| Hand-entered journeys carry no times (D2) | 2026-12-27 |
| The video comes before the train search in phase 1: journeys can already be entered by hand | 2026-12-27 |
| First video style: Atlas, camera following the train, 8 seconds. See `design.md` | 2026-12-27 |
| Via points are saved with the journey. The path is calculated each time, not stored, so better rail data improves old journeys | 2026-12-27 |
| Five looks for the video, chosen in the video view, Atlas by default. Added to phase 1. See `design.md` | 2026-12-27 |
| Train search: search the last copy of a timetable saved by the day of travel. If it does not cover that day, try up to five older ones, then the first one saved later. The last copy by that day knows the latest changes; one saved after the journey has usually forgotten it | 2026-12-27 |
| Train search: a copy covers a day only if it has at least a tenth of the trains of its busiest day. SNCF's copy of 3 August has 11,039 trains on 11 December, then 1 a day from the 13th | 2026-12-27 |
| Train search: the page names the timetables that do not cover the date. An empty list must not look like "no such train" | 2026-12-27 |
| Train search: a saved train keeps only the part travelled, with its planned times and the credit of its timetable. The video does not show the times (D2) | 2026-12-27 |
| Ferry and bus are added in phase 2, entered by hand. Their line is a simple curve: no sea routes or road data to download | 2026-12-27 |
| A line that does not follow a known path is dashed in the video, so that it is not taken for the real route | 2026-12-27 |
| Journeys with several types of transport get their own phase, before the public release | 2026-12-27 |
| A train found in two timetables is shown once: same name, stations and times. A train without a number is dropped when the same operator has a numbered one at the same minutes | 2026-12-27 |
| The search never waits for the rail network. The page asks afterwards which stops have no rail data, and warns before saving | 2026-12-27 |
| Italian timetables are read again after each start of the server, and the last two copies stay in memory. No cache on disk | 2026-12-27 |
| Past timetables come from the Transitous archive only when the catalogue names an official source we may use, listed in `scripts/sources.json` | 2026-12-27 |
| Ferry ports are our own short list, with positions from Wikidata (CC0). A ferry search gives ports first, then stations, so that a missing port blocks nobody | 2026-12-27 |
| Spain: each track gauge is a separate network, joined only at the gauge changers of OpenStreetMap | 2026-12-27 |
| Wrong station positions are corrected in a short list of our own, rather than guessed from the timetables | 2026-12-27 |
| The icon for the type of transport is on the moving dot, where the viewer already looks. Beside the name of the train it was hard to see on a phone (was P11) | 2026-12-28 |
| Phase 3: a journey is a list of legs. Each leg has its own type of transport, stops, provenance, via points and path | 2026-12-28 |
| The video lasts 8 seconds for one leg, 2 more for each other leg, 16 at most. Each leg gets a minimum time, so that a short bus ride is seen | 2026-12-28 |
| Between two legs the dot crosses the gap, but no line is drawn and no distance is counted: how the traveller got across is not known | 2026-12-28 |
| Saved journeys are converted to legs in one transaction, after saving a copy of the file | 2026-12-28 |
| Phase 4 is the look and the user experience of the app. The public release becomes phase 5 | 2026-12-28 |
| French and the camera "Follow, then zoom" wait until after the public release, to keep phase 4 small | 2026-12-28 |
| New layout, from a mockup: journeys first, then one page for each with the tabs Route and Video. See `design.md` | 2026-12-28 |
| Our own accent colour and rounder corners, on top of Carbon. Replaces the rule "no custom colours". See `brand.md` | 2026-12-28 |
| IBM Plex Sans for the app and the videos | 2026-12-28 |
| The route map and the video share the same five looks, chosen once for each journey. No satellite pictures | 2026-12-28 |
| The user picks the colour of the route among a few, each tested on the look, rather than any colour | 2026-12-28 |
| The options of the video are saved with the journey | 2026-12-28 |
| A simplified line and the distance of each leg are saved for the list of journeys only. The route itself is still calculated each time | 2026-12-28 |
| Videos say "Made with Voyage Eye" by default. The user can remove it, but not the credit of the map | 2026-12-28 |
| The text to paste gets shorter: OpenStreetMap with its address, each timetable with its date, and a link to the full credits on GitHub | 2026-12-28 |
| The logo: an eye whose lower lid is a route between two stations, in ink and poppy red. Buttons are ink, never red. Replaces the blue-green accent. See `brand.md` | 2026-12-28 |
| Phase 4 adds to the saved journeys without converting the file: what is missing has a default value | 2026-12-28 |
| The page offers the short credits first, and the full ones below. It was the other way round until version 1.0.0, while the repository was private | 2026-12-29 |
| The first public release is for local use only. Hosting on a server is a possible future release (D4 still holds) | 2026-12-29 |
| The public release includes the Italian timetables. The Ministry's written reply to another project is enough for D1, and we do not ask it ourselves. What stays uncertain is in `data-sources.md` | 2026-12-29 |
| French becomes multi-language support, in a future release | 2026-12-29 |
| The first release does not wait for a test on a real Windows or Linux computer: automatic tests on GitHub's machines are enough, and the README says so | 2026-12-29 |
| Installation is Node.js, `npm install`, `npm run setup` and `npm start`. No installer and no Docker. The least to build and maintain (D6). It asks users to open a terminal (was P12) | 2026-12-29 |
| Journeys can be saved to a file and added back. The app does not copy the timetables: the user copies the folder `data`. Journeys cannot be made again, and the file is also a way to move to another computer (was P13) | 2026-12-29 |
| Documents in two levels: short pages for people in `docs`, details for agents and advanced users in `docs/in-depth` | 2026-12-29 |
| Contributions made with AI agents are welcome when a human supervises them and answers for them. They must follow the guidelines strictly, or they are rejected. See `CONTRIBUTING.md` | 2026-12-29 |

## Open

None.

## Proposed

None.
