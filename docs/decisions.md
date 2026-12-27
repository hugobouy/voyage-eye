# Decisions

Statuses: **Accepted**, **Proposed** (recommended, not confirmed), **Open** (needs an answer).

## Accepted

| Decision | Date |
|---|---|
| Web app running locally | 2026-12-27 |
| Trains first, modular for other modes | 2026-12-27 |
| France, Italy, Spain, Great Britain first | 2026-12-27 |
| Export at 3840×2160, 60 fps | 2026-12-27 |
| Open source once ready; private for now | 2026-12-27 |
| Project knowledge lives in Markdown in the repository | 2026-12-27 |
| D1. Videos may be monetised: only use sources whose terms allow commercial use. Excludes the free Realtime Trains tier and the BusOne Trenitalia feed (including its copies in the Transitous archive) | 2026-12-27 |
| Roadmap phases, starting with phase 0 | 2026-12-27 |
| Great Britain: Network Rail open data instead of gb-transit, because of D1 | 2026-12-27 |
| D2. The timetable is enough. Train times help the user recognise their train; the first version of the video does not show them. Differences of a few minutes are acceptable | 2026-12-27 |
| Short-lived branches, squash merge, Conventional Commits. See `CONTRIBUTING.md` | 2026-12-27 |
| The main agent coordinates and delegates substantial work to subagents. See `AGENTS.md` | 2026-12-27 |

## Open

None.

## Proposed

| Id | Decision | Reason |
|---|---|---|
| P1 | Start daily feed snapshots before anything else | Past timetables disappear |
| P2 | Include manual journey entry in the first version | Covers every data gap |
| P3 | Build France end to end first | Good official feed, clear licence |
| P4 | Carbon for the interface | Strongest written guidance |
| P5 | MapLibre, WebCodecs, Mediabunny for video | Open source, tested at 4K |
| P6 | OpenRailRouting run locally | Purpose-built, Apache-2.0 |
| P7 | Apache-2.0 for our code | Permissive, with a patent grant. MIT is a fine simpler option |
| P8 | Users download data themselves; none is redistributed | Avoids ODbL share-alike obligations |
