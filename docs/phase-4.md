# Plan of phase 4: look and user experience

How to build the items of the [roadmap](roadmap.md), written and accepted by the owner on 2026-12-28. What it should look like is in [design.md](design.md) and
[brand.md](brand.md). Delete this file when the phase is done: what remains true belongs in the other documents.

**Not in this phase:** French, the camera "Follow, then zoom", vertical videos, satellite pictures.

## How we work

- Each task is one pull request into the branch `phase-4`, checked and reviewed before the next one that needs it.
- The app works after each task. The new pages come after what they show, so nothing is built twice.
- Every task updates its tests and documents. Tasks 5, 7 and 8 change the screens of the browser test (`tests/main-path.spec.ts`): the same
  behaviour is checked on the new screens, never less.
- The journeys of the owner are only touched after a copy of `data/voyage-eye.sqlite` outside `data`. Development uses another data folder
  (`VOYAGE_EYE_DATA`).

## The mockup

The [mockup](https://claude.ai/artifact/RFjF2R7Ldf8YCyQYx4m9Ud) is private to the owner: read it with the artifact tools. `project/Main.dc.html` holds all screens,
and `project/Brand.dc.html` the brand. It is a picture of the goal, not code to copy: it does not use Carbon.

- Its journeys are samples: dates and most distances are invented, and all tiles open Paris to Nantes.
- Not working in it: export, still image, copy credits, zoom of the map, "Change", "Add a leg".
- Where it differs from this plan or from `brand.md`, the documents win. Known: coral on Blueprint, and the dates in "What is covered".

## Order

| Task | Effort | Needs |
|---|---|---|
| 1. Saved options and sorting | M | – |
| 2. Video: length, colour, texts | M | 1 |
| 3. Export: size, frames per second, still image | S–M | 1 |
| 4. Short credits | S | – |
| 5. New style, top bar and settings | M | – |
| 6. Sketch and distance of a journey | S–M | 1 |
| 7. Journeys page | M | 5, 6 |
| 8. One page for a journey | M–L | 2, 3, 5 |
| 9. The five looks on the route map | M | 8 |
| 10. What is covered | S–M | 5 |
| 11. Final check | M | All |

Tasks 1 and 5 can start together: they change different files, except `JourneyList.tsx`, where task 1 only adds the sorting.
Task 9 is the least certain: start it with a test of the five looks at several zooms, before building the button.

## Tasks

### 1. Saved options and sorting

- `SavedJourney` gets an optional `video`: names of the title, look, length, colour of the route, texts shown, size, frames per second.
  What is missing has its default value, so older journeys open as before.
- **No conversion of the file.** The options go in the JSON of the journey. Changing a leg must keep them: today
  `journey-store.ts` writes the legs alone.
- `PUT /api/journeys/:id/video` replaces them. The server checks their form and size, not whether a look exists: looks belong to `scene`. The page uses the
  default for one it does not know.
- A name is saved only when the user changed it, and forgotten when that end of the journey gets another station.
- `GET /api/journeys?sort=added` gives the last one added first. The order of the rows already says so, also for journeys saved before.
  The page remembers the choice in the browser.
- The video page saves its present choices, names and look, one request at a time as for via points.
- Also: keep the hidden map of `src/scene/base-map.ts` at the top of the page and out of its height, the suspect for the very tall video page.
  The owner checks in the browser where it was seen.

**Done when** names and look come back after a restart, also after a leg was changed, and a copy of the owner's file opens with all its journeys.

### 2. Video: length, colour, texts

- **Length:** short, normal or long: 6, 8 or 12 seconds for one leg. Several legs keep their extra time in the same proportion, so 24 seconds
  at most. The page shows the seconds. Check the short one on a long route: the camera must not rush.
- **Colour of the route:** that of the look, or one of four others. The line ahead is a paler version of it.
  Light looks: blue `#1f4fa8`, green `#1c6b45`, purple `#6b3fa0`, black `#222222`. Dark looks: white `#ffffff`, coral `#ff9a82`, sky blue `#8fe3f0`,
  mint `#a5ecb8`. Calculated on 2026-12-28 with the rules of `looks.test.ts`: all pass, except coral on Blueprint, where the icon has 4.07 instead of
  4.5. Find a paler coral there. The test covers every colour on every look.
- When the look changes from light to dark or back, the colour returns to that of the look.
- **Texts:** date, train, distance and "Made with Voyage Eye" can each be hidden. The texts below move up. The credit of the map always stays.
- **"Made with Voyage Eye, free on GitHub"** is a line of text above the credit of the map, of the same size. No logo there: Blueprint is a mid tone,
  where the logo must not be. Names of places also avoid this line.

**Done when** one frame of each look and colour was looked at, at phone size too, and the same frame gives the same picture twice.

### 3. Export: size, frames per second, still image

- 3840×2160, 2560×1440 or 1920×1080. 60 or 30 frames per second.
- The scene keeps counting 60 frames per second. An export at 30 draws every second one, so the movement is the same.
- The bit rate follows the number of pixels. The page checks what the browser can encode for the chosen size, and proposes a smaller one if it cannot.
- **Still image:** a PNG of the frame shown in the preview, at the chosen size, drawn on a canvas of its own. Reading the pixels of the canvas of the video
  would slow the export and change its colours.

**Done when** a file of each size and speed was checked for size, number of frames and length, and one was watched.

### 4. Short credits

- A page `docs/credits.md` with everything the sources ask for: licences, design of the map, stations, and what the solid and dashed lines mean.
- The short text: OpenStreetMap with its address, each timetable with its operator and date, and a link to that page. The first part is the same for every
  video, so several clips need it once, with the timetables of each.
- **Until the repository is public the link leads nowhere.** The page then offers the full text first, as today, and the short one second. One constant
  changes this in phase 5.
- Keep the words that Renfe and the Spanish access point ask for. The final check of the licences is in phase 5.

**Done when** the full page has everything that the present text can contain, and a test compares both for one source of each kind.

### 5. New style, top bar and settings

- The colours of `brand.md` replace those of Carbon through its theme, in one file. The same for corners and type sizes. Links are underlined.
- Logo, tab icon and top bar with "Settings". "What is covered" comes with task 10.
- **Settings,** kept in the browser, not on the server: light, dark or as the system. Dates as "12 September 2026" or
  "September 12, 2026". Kilometres or miles.
- Dates and distances change in the whole app, in the video and in the credits. For the video they are part of the project given to the scene, so that a frame still
  depends only on the project and its number.
- The field for a date is the browser's own and follows the language of the browser, not this setting. Say so below the setting. Replace the
  field only if this confuses people.
- Errors, warnings and success keep Carbon's colours. Check them on the new backgrounds.

**Done when** every page was looked at in light and dark, with the keyboard too, and no component has a colour of its own.

### 6. Sketch and distance of a journey

- The list needs a line and a distance, but routes are calculated, which loads 1.4 GB. So each leg keeps a sketch: at most 60 points, the distance,
  and whether it is indicative. The route itself is still calculated each time.
- The server saves it when it has calculated the path of a leg, only if the leg still has the same stations and via points. Any change of them removes it.
- A leg without a sketch shows its stops joined by a pale line, and the list says "No distance yet: its route is not found" instead of a distance. This concerns the
  journeys already saved, once each.

**Done when** the sketch is right after a via point was moved, and never comes from an older route.

### 7. Journeys page

- One tile for each journey: sketch in the colours of its look, name, train or types of transport, date, distance. Two or more stay in a row while there
  is room for 340 px each.
- "Add a journey" opens the present forms in a panel at the side. After saving, the new journey opens. Closing the panel keeps what was typed.
- Deleting stays on the tile, with its confirmation. Provenance is not on the tile, but on the page of the journey (rule 4 of `AGENTS.md`).
- Empty, loading and error states, and the focus after closing, deleting and coming back.

**Done when** the browser test adds journeys from the panel, and 50 journeys show without delay.

### 8. One page for a journey

- The column on the left has the tabs Route and Video. The map or the preview fills the rest. On a narrow window the column comes first.
- The addresses stay: `#journey/<id>` and `#journey/<id>/video`. Back and reload work as now.
- **Route:** legs, via points, "Add a leg", "Make the video". The form of a leg takes the place of the list, and the map stays.
- **Video:** names, look, colour, length, texts. Below the preview: position, export, still image, credits.
- Routes are found once for both tabs. An export goes on when the user looks at the other tab, and stops on leaving the journey, after a
  warning.
- A leg without a route says so on both tabs.

**Done when** all cases of the present browser test pass on the new page: several legs, via points, a cancelled form, export.

### 9. The five looks on the route map

- The button "Map look" on the map opens five small maps, one for each look. The choice is the one of the video.
- The route map takes its colours from `looks.ts`, but keeps what it needs to work: names of places, railways and roads. The video has none of these.
- The selected leg, the other legs, the via points and the outdated line must stay easy to tell apart in each look. This replaces blue and grey in
  `design.md`.
- Changing the look keeps the view, the via points and a marker being moved.
- The five small maps are pictures made once from our own rendering: `createBaseMap` of `src/scene/base-map.ts` gives a canvas for a view and a look, as was
  done for the mockup. They come with the credit of the map. Record their licence in `data-sources.md`.

**Done when** a via point was placed in each look, and in all of them names could be read at zooms 6, 9 and 13, and railways at 9 and 13. The map
has no railways below zoom 8.

### 10. What is covered

- A table of countries: which timetables can be searched, what is missing (Ouigo España, Iryo, Trenord), and whether routes follow the rails.
- The server gives it (`GET /api/coverage`), because sources and regions are its knowledge (rule 5). For each timetable: the first and last day a copy was saved
  on this computer, from the names of the folders. It does not promise that every day between is covered: that needs reading each file, and the search already says so
  for the date asked.
- A computer without any copy says how to get them.
- The search and an empty result link to it.

**Done when** it is right with the owner's data and with an empty data folder.

### 11. Final check

- `npm run check`, `npm run check:routes`, and one 4K export of a train, of a ferry and of several legs.
- An independent review of the pages and data, and one of the video, as in phases 2 and 3.
- Safari and Firefox: open each page and look at the preview. Correct what blocks, list the rest.
- The owner makes a video from a new journey. Then one pull request to `main`, merged by the owner.

## Risks

| Risk | What we do |
|---|---|
| Saved journeys are damaged | No conversion. A copy outside `data` first, and tests on files of the present version |
| Names and railways cannot be read in Night or Blueprint | Test before building (task 9). If needed, the route map gets its own variant of the look |
| The new page breaks what phases 1 to 3 made safe: via points, late answers, focus | Move the present components and hooks rather than write new ones |
| Carbon resists the new style | Change its tokens, and only a few rules on top. Accept a small difference with the mockup |
| Short credits published with a dead link | The full text stays first until the repository is public |
