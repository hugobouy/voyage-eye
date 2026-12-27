# Contributing

## Branches

- `main` always works. After the initial commit, nothing is committed to it directly.
- One short-lived branch per task, from an up-to-date `main`: `<type>/<short-description>`,
  for example `feat/station-search` or `docs/phase-0-findings`.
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

## Before a pull request

- Checks and tests pass, or the description says what does not and why.
- Docs are updated in the same change, including `docs/status.md`.
- New dependencies and data sources have their licence recorded.
- No downloaded data, secrets or personal details in the diff.
