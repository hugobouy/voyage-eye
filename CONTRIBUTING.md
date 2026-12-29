# Contributing

Problems and ideas are welcome as [issues](https://github.com/hugobouy/voyage-eye/issues), and so are pull requests. For a security problem,
follow [SECURITY.md](SECURITY.md) instead. For a large change, open an issue first, so that nobody works for nothing.
The documents call the maintainer of the project "the owner".

## Start

You need Git and Node.js 26 or newer.

1. Fork the repository on GitHub, clone your fork, and make a branch from `main`.
2. `npm install`, then `npm run setup`, which downloads the railways and timetables (about 140 MB). The tests do not need them.
3. `npm run dev` starts the page and the API, on http://127.0.0.1:5173, and follows your changes.
4. `npx playwright install --only-shell chromium` once, then `npm run check` runs every check. `npm run format` corrects the formatting.
5. Push the branch to your fork, and open a pull request to `main`.

[AGENTS.md](AGENTS.md) has the rules of the project, for people and coding agents.

## Documents

- [Architecture](docs/architecture.md): folders, modules and stack
- [Local API](docs/api.md): how the page talks to the server
- [Data sources](docs/data-sources.md): feeds, coverage, licences
- [Reference journeys](docs/reference-journeys.md): the routes we check, and the traps of each feed
- [Design](docs/design.md): layout, design system and rules
- [Brand](docs/brand.md): logo, colours and type
- [Roadmap](docs/roadmap.md): phases, and what is next. [Status](docs/status.md): where we are, and the known limits
- [Decisions](docs/decisions.md): what is decided and what is still open
- [Assessment](docs/assessment.md): what was feasible at the start, and the main risks
- [Credits](docs/credits.md): the sources of the videos, for their viewers

After a change of the interface, make the pictures of the README again: `scripts/screenshots.mjs` says how.

## Licences

- **The code is MIT** ([LICENSE](LICENSE)). By opening a pull request you agree that your contribution is under this licence.
- **Data keep their own licences:** see [data sources](docs/data-sources.md) and [credits](docs/credits.md). The ready-made rail network
  file is OpenStreetMap data, under the ODbL.
- **Something new,** such as a dependency, a timetable, a font or an icon, needs a licence that allows commercial use, because videos may be
  monetised. Runtime dependencies need an open-source licence approved by the OSI.
- **The finished page** (`dist`) is built on each user's computer, and we do not distribute it. Someone who does must add the licences of what
  is inside: Vite can list them (`build.license`). The font files carry theirs (IBM Plex Sans, SIL OFL 1.1).

## Branches

- `main` always works. After the initial commit, nothing is committed to it directly.
- Outside contributors work in a fork, and always open their pull request to `main`. The rest of this list is mostly for the maintainer.
- One short-lived branch per task, from an up-to-date `main`: `<type>/<short-description>`,
  for example `feat/station-search` or `docs/phase-0-findings`.
- A phase of the roadmap has its own branch, for example `phase-4`. Its tasks are merged there, after their checks and a review.
  One final pull request then goes to `main`, and the owner merges it.
- Merge through a pull request, using **squash merge**, then delete the branch.
  One pull request becomes one commit on `main`.
- Keep pull requests small, about one roadmap item each.
- Never force-push `main`.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/): `<type>(<optional scope>): <summary>`

| Type | For |
|---|---|
| `feat` | New behaviour for the user |
| `fix` | Bug fix |
| `docs` | Documentation only |
| `refactor` | Same behaviour, different code |
| `test` | Tests only |
| `chore` | Tooling, dependencies, scripts |

- Scope is a module: `core`, `providers`, `rail`, `scene`, `export`, `server`, `web`.
- Summary in English, imperative, lower case, no final full stop, 72 characters at most.
- Use the body to say *why*, when it is not obvious.
- Mark breaking changes with `!`, for example `feat(core)!: rename call to stop`.
- One logical change per commit. The pull request title follows the same format.

Example: `feat(providers): read Eurostar GTFS`

## Tests

The aim is to notice when something that worked stops working, with few tests that are quick to run.

1. **A bug fix starts with a test that fails.** It stays, so the bug cannot come back unnoticed.
2. **New behaviour comes with a test** of what it does, not of how it is written. Skip trivial code and plain layout.
   There is no coverage target.
3. **`npm run check` stays fast and offline:** under a minute, with no network, downloaded data or graphics card.
   Fixtures are tiny and hand-written.
4. **Never weaken a test to make it pass.** If the expected result really changed, say why in the pull request.

| Area | What must keep working | Where |
|---|---|---|
| Providers | A tiny feed gives the right journey. One case per known trap: past midnight, time zones, split trains | `check` |
| Path finder | Junctions, sharp turns, reversals and via points on a tiny hand-made network | `check` |
| Path finder | The [reference journeys](docs/reference-journeys.md) keep their line and length | Local, needs `data/` |
| Server | Each endpoint: one normal answer and one error | `check` |
| Scene | Camera, line and texts for given frame numbers, as plain values | `check` |
| Export | Same frame, same pixels in any order; right size, frame count and timing | Local, needs a graphics card |
| Routes of the legs | Found once, then again only for the leg that changed. Late answers and unsaved via points | `check` |
| Options of the video | Kept when legs change, except a name for another station. Saved one request at a time, and when leaving the page | `check` |
| File of journeys | All that the app saves comes back exactly, in the same order. A damaged file adds nothing, and journeys already there never change | `check` |
| Sketches of the routes | Keep the shape of the line. Never those of an older route, also when it arrives late | `check` |
| Choices of the export | Which frames a file at 30 per second has, bit rate, and what is proposed when the browser cannot encode the choice | `check` |
| Installation | A damaged download is refused, one failure does not stop the others, and a rail network already there is kept | `check` |
| Finished page | Served with the API: other websites get nothing, and the browser accepts all that the page needs | `check` |
| Installation on macOS, Windows and Linux | From the README's commands to a video file | "Install", started by hand |
| Interface | Browser tests of the main path, with one leg and with two: enter a journey, see its route, start the export | `check` |

The browser test is in `tests`, and `npm run test:browser` runs it alone. It needs its own browser, installed once:
`npx playwright install --only-shell chromium`. After an update of Playwright, run this command again.

It uses the real page and server on free ports, with hand-written stations, one railway and an empty map. It never touches
`data`, and fails if the page asks the internet for anything else. It covers what a user does up to the first
percent of the export, then cancels: once for a train, once for a train and its replacement bus. A short case enters a ferry and
looks at its route. Two others check that via points and a cancelled form never change a leg without a word. One selects
legs with a click on their cards, and removes via points inside them. One checks
that the look chosen on the map is that of the video, and leaves the via points, the line and the view as they were. Four are about the
page of a journey: its tabs follow the keyboard and the address and keep what they show, the video follows a leg that changes, an export goes
on in the other tab and leaving asks first, also when the export ends before the answer. One checks that the names, the look and the sorting
come back after the page is loaded again, and two that the list gives the distance of a route that was found, also after leaving its page.
One checks at three sizes that the page of a journey never scrolls, that only its column does, and that the map or the preview stays in sight.
Four are about the first page: it comes back where it was scrolled to, the panel to add a journey keeps what was typed, its fields and lists stay in sight in a low window, and
deleting journeys moves the focus to the next one, with a button that is seen when the pointer or the focus is on its tile.
Three are about the settings: they come back too, a file being exported keeps its own, and the app works when the browser blocks
storage. One uses the finished page, as `npm start` serves it, where the browser refuses what the page is not allowed to load; the others use
the one of `npm run dev`. One saves all journeys to a file and adds them back, after a damaged file was refused. One chooses the size and speed of
the file and saves a still image. One opens "What is covered" from the search and comes back to
what was typed, and one finds a route behind that page. It does **not** cover:

- a finished video file, and how the map and the video look: watch one exported video;
- hardware encoding: the test lets Chromium encode in software, because the machine may have no graphics card, as on
  GitHub. It draws and encodes in 4K there too, at 0.6 to 5 seconds per frame, depending on
  the machine (2026-12-27);
- the search for a train, via points of a train, and browsers other than Chromium.

**On clean machines.** The workflow "Install" follows the README on GitHub's macOS, Windows and Linux: `npm install`, `npm run setup`,
`npm start`. Then `tests/clean-install` does in Google Chrome what a new user does, with the real timetables and map: find a
train, export its video in 1080p, add a ferry, stop the app with Ctrl-C and start it again. It checks the file, and leaves the video,
pictures and logs on the page of the run for 5 days. On macOS and Windows it also runs `npm run check:code`.

- Start it before a release: Actions, "Install", "Run workflow", or `gh workflow run install.yml`. Tick "past" once to download
  the past timetables too. It also runs for pull requests that change it. Not for the others: it downloads much.
- As long as the file of the railways is not published, a line written by hand replaces it, and the page of the run says so.
- It does not cover a 4K export, its speed, or encoding by a graphics card on Windows and Linux: those machines have none.
- On your computer, with an empty data folder: `VOYAGE_EYE_DATA=<folder> VOYAGE_EYE_PORT=5183`, before each of `npm run setup`,
  `node tests/clean-install/check-setup.mjs` and `npx playwright test --config tests/clean-install`.

Each test arrives with the code it protects. Run the local ones when you change that area or update MapLibre or
Mediabunny, and give the result in the pull request. Before a release, run all of them and watch one exported video.

## Before a pull request

- Checks and tests pass, or the description says what does not and why.
- Docs are updated in the same change. The maintainer keeps `docs/status.md` up to date.
- New dependencies and data sources have their licence recorded: data in `docs/data-sources.md`, other items in the description.
- No downloaded data, secrets or personal details in the diff.
