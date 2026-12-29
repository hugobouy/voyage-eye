# Agent guide

Voyage Eye is a local web app that turns a past train journey into an animated map
video (3840×2160, 60 fps). It will be open source. Trains first (FR, IT, ES, GB);
other transport modes later.

## Read first

| Working on | Read |
|---|---|
| Anything | `docs/in-depth/status.md` (where we are, what is next), `docs/in-depth/roadmap.md` (phases), `docs/in-depth/decisions.md` (Proposed is not Accepted) |
| Feeds, licences, history | `docs/in-depth/data-sources.md`, `docs/in-depth/reference-journeys.md` (test cases, feed traps) |
| Branches, commits, pull requests | `CONTRIBUTING.md` |
| Tests | `docs/in-depth/testing.md` (what is covered, which checks to run by hand) |
| Modules, domain model, export | `docs/in-depth/architecture.md` |
| What the page asks the server | `docs/in-depth/api.md` |
| UI or video look | `docs/in-depth/design.md`, `docs/in-depth/brand.md` (logo, colours, type) |

## Rules

1. **Licences.** Before adding a dependency, dataset, font, icon or map style, check its
   licence and record it: data in `docs/in-depth/data-sources.md`, other items in the PR
   description. Runtime dependencies must have an OSI-approved licence.
   Data sources must allow commercial use, because videos may be monetised (D1).
2. **No data in git.** Feeds, OSM extracts and caches live in `/data`, which is ignored.
   Test fixtures are tiny and hand-written.
3. **No secrets in git or in browser code.** API tokens are used by the local server only.
4. **Be honest about the data.** Never present a timetable as proof that a train ran.
   Every journey carries its provenance: `scheduled`, `observed` or `manual`.
5. **Provider details stay in the provider.** Nothing outside a provider module knows about
   SNCF, Renfe, GTFS or NeTEx.
6. **Train specifics stay in the rail module.** The core speaks of journeys, stops and paths.
7. **Export is deterministic.** Rendering is a pure function of (project, frame number):
   no wall clock, no `Math.random()`, no CSS animation in the video scene.
8. **Attribution is a feature.** Exports always come with the credits their sources require.
9. **Respect services.** Do not scrape, work around blocks, or depend on demo servers.
10. **Keep it simple.** Prefer the plain solution a new contributor can follow. Add complexity only for
    a problem we have actually met.
11. **Keep folders clear.** App code goes in its module in `src`, one-off tests in `experiments`, configuration next to
    the code it configures. Do not add files to the root unless a tool requires it. Update the folder table in
    `docs/in-depth/architecture.md` when a folder is added.
12. **Two levels of documents.** Short pages for people go in `docs`, details in `docs/in-depth`. A short page links to the details, and never
    repeats numbers or dates that change. Never move `docs/credits.md`: published videos link to it.
13. **A human answers for your work.** In a pull request, say that an agent was used. One that does not follow this page and
    `CONTRIBUTING.md` strictly is rejected.

## Delegation

The owner asks for subagents to be used by default, so that the main conversation stays short
and keeps the overview.

- **The main agent** plans, talks to the owner, makes decisions, reviews results, and updates
  `docs/in-depth/status.md`.
- **Subagents** do work that produces a lot of output: web research, inspecting feeds, exploring
  code, implementing a self-contained task, running long checks.
- **Do it directly** when it takes only a few short steps. Delegating has a cost too.
- **Brief each subagent fully:** goal, files to read, limits, what "done" means. It does not see
  the conversation.
- **Ask for a short report:** the result, evidence, files changed, open problems. No raw output.
- **Run in parallel** only when tasks are independent, and never let two agents edit the same files.
- **Check before accepting:** look at the diff or rerun the key check. A report is not proof.
- **Permissions do not widen.** What needs the owner's approval still does when delegated;
  subagents bring such questions back to the main agent.

## Commands

- `npm run setup` downloads what the app needs to `data`: railways, stations, timetables. It keeps what is there. Options are in `scripts/setup.mjs`.
- `npm start` builds the page and serves it with the API, on http://127.0.0.1:5173, as users do.
- `npm run dev` starts the API and the page for development, at the same address: the page changes when a file is saved.
- `npx vite experiments/export-4k` starts the 4K export test, on http://127.0.0.1:5174.
- `npm run check` runs every check: lint, types, tests, build. `npm run format` fixes formatting.
- `npm run check:routes` checks the reference routes on the local rail network: run it whenever `src/modes/rail` changes.
- `scripts/rail-network.sh` makes a newer rail network from OpenStreetMap, for maintainers. `node scripts/pack-rail-network.mjs <date>` then makes
  the file that `npm run setup` downloads ([steps](docs/in-depth/data-sources.md)).
- `node scripts/snapshot.mjs [source-id ...]` saves the current timetables to `data/snapshots`.
  Sources are listed in `scripts/sources.json`. `--missing` skips those already fetched today.
- `node scripts/archive.mjs [--list] [source-id ...]` adds past timetables of 2026 to `data/archive`, from the Transitous archive.
- `scripts/daily-snapshot.sh install | uninstall | status` manages the daily background job (macOS).

## Keeping docs useful

- Update `docs/in-depth/status.md` at the end of each task, so a new session can continue from it alone.
- Tick items in `docs/in-depth/roadmap.md` when they are done and checked, and update the current phase.
- When what the app does or plans changes, correct the short pages too: `README.md`, `docs/what-is-next.md` and the others in `docs`.
- `npm test` checks the links between documents.
- Record a decision in `docs/in-depth/decisions.md` in the same change that relies on it.
- Mark facts about external services with the date checked. They change often.
- Correct outdated text rather than adding a note beside it.
