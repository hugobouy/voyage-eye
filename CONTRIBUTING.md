# Contributing

Problems and ideas are welcome as [issues](https://github.com/hugobouy/voyage-eye/issues), and so are pull requests. For a security problem,
follow [SECURITY.md](SECURITY.md) instead. For a large change, open an issue first, so that nobody works for nothing.

New here? [How it works](docs/how-it-works.md) explains the app in one page. [The list of documents](docs/README.md) says what is where.
The documents call the maintainer of the project "the owner".

## Start

You need Git and Node.js 26 or newer.

1. Fork the repository on GitHub, clone your fork, and make a branch from `main`.
2. `npm install`, then `npm run setup`, which downloads the railways and timetables. The tests do not need them.
3. `npm run dev` starts the app on http://127.0.0.1:5173, and follows your changes.
4. `npx playwright install --only-shell chromium` once, then `npm run check` runs every check. `npm run format` corrects the formatting.
5. Push the branch to your fork, and open a pull request to `main`.

## Branches and commits

- One branch for each task, with a name such as `feat/station-search` or `docs/phase-0-findings`. Keep pull requests small.
- A pull request becomes one commit on `main` (squash merge). Nothing is committed to `main` directly, and it is never force-pushed.
- Commits and titles of pull requests follow [Conventional Commits](https://www.conventionalcommits.org/): `<type>(<optional scope>): <summary>`,
  for example `feat(providers): read Eurostar GTFS`.
  - **Types:** `feat` new behaviour, `fix` bug fix, `docs` documents only, `refactor` same behaviour in other code, `test` tests only,
    `chore` tools, dependencies and scripts.
  - **Scope,** a module: `core`, `providers`, `rail`, `scene`, `export`, `server`, `web`.
  - **Summary** in English, imperative, lower case, no final full stop, 72 characters at most. A `!` marks a breaking change, as in
    `feat(core)!: rename call to stop`.
- One logical change in each commit. Say *why* in its body, when it is not obvious.

For the maintainer: a phase of the roadmap has its own branch, for example `phase-4`. Its tasks are merged there, after their checks and a review.
One final pull request then goes to `main`, and the owner merges it. Branches are deleted once merged.

## What a pull request needs

- `npm run check` passes, or the description says what does not and why.
- New behaviour has a test, and a bug fix has a test that failed before. Never weaken a test to make it pass.
  [Tests](docs/in-depth/testing.md) says what is covered, and which checks to run by hand.
- The documents are updated in the same change. After a change of the interface, `scripts/screenshots.mjs` makes the pictures of the README again. The
  maintainer keeps the [status](docs/in-depth/status.md) up to date.
- No downloaded data, secrets or personal details.
- Something new, such as a dependency, a timetable, a font or an icon, has a licence that allows commercial use, because videos may be
  monetised. Runtime dependencies need an open-source licence approved by the OSI. Write the licence down: data in
  [data sources](docs/in-depth/data-sources.md), other items in the description.

## Contributions made with AI agents

They are welcome, on these conditions:

- **A human supervises the agent,** has read and understood the whole change, and answers for it: also for the questions of the review.
- **The guidelines are followed strictly:** this page and [AGENTS.md](AGENTS.md), which agents must read first.
- **The description says that an agent was used.**

A pull request that does not respect them is rejected.

## Licence of your contribution

The code is MIT ([LICENSE](LICENSE)). By opening a pull request you agree that your contribution is under this licence. Data keep
[their own licences](docs/data-and-licences.md).

The finished page (`dist`) is built on each user's computer, and we do not distribute it. Someone who does must add the licences of what
is inside: Vite can list them (`build.license`). The font files carry theirs (IBM Plex Sans, SIL OFL 1.1).
