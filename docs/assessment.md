# Assessment

Checked 2026-12-27. "Tested" means tried directly; "reported" means a third party says so.

## Verdict

Feasible with free data and open-source software. The video side is low risk. The
difficult part is **history**: operators publish future timetables, not past ones.

| Requirement | Result |
|---|---|
| Station, date, list of trains | Yes, from open timetables in all four countries, with a gap in Spain (Iryo) |
| Past dates | Partly. Public monthly archive from January 2026, plus our own snapshots from now on |
| Trains that *actually* ran | Great Britain only (14 days free). Elsewhere: the timetable |
| Route on real tracks | Yes, by routing on OpenStreetMap rails (tested) |
| 4K 60 fps video | Yes, in the browser with hardware encoding (tested) |
| One European API | No. There is a common *format* and a legal duty to publish, not a common API |

## 1. History

- The SNCF feed on 27 December starts on 26 December. Each new file replaces the last.
- The [Transitous archive on Zenodo](https://zenodo.org/records/24858425) keeps dated copies
  of European feeds, one snapshot a month from 2026-01-19, and supports fetching a
  single feed out of the archive.
- A monthly snapshot misses changes made later in the month. SNCF says its timetable
  includes changes known by 17:00 the day before, so **daily** snapshots are far closer
  to what ran.

**Consequence:** a small daily snapshot job is the first thing worth building. Every day
without it is a day that cannot be fully recovered.

For a travel video the timetable is normally enough: the stops and route are the same even
when the train was late. Missing trains can be handled by manual entry (below).

## 2. Track geometry

SNCF and Trenitalia France feeds contain no route shapes, so paths have to be computed.
[OpenRailRouting](https://github.com/geofabrik/OpenRailRouting) (Apache-2.0) does this on
OpenStreetMap. Tested on its public demo, endpoints only, no intermediate stops:

| Route | Distance | Points | Comment |
|---|---|---|---|
| Paris Gare de Lyon – Lyon Part-Dieu | 429 km | 2,349 | Plausible for the high-speed line |
| Rome Termini – Milan Centrale | 565 km | 2,128 | Plausible for the high-speed line |
| Madrid Atocha – Barcelona Sants | 660 km | 3,718 | Longer than expected (about 620 km): probably left the high-speed line |
| London King's Cross – Edinburgh | 665 km | 4,108 | Longer than expected (about 630 km): probably a detour |

So: route through every intermediate stop, choose a profile by train type, and let the user
fix a route by adding a via point. The demo server is for experiments only, and later refused our script (403); the app must run its own.

Country map files are large: France 5.1 GB, Italy 2.3 GB, Great Britain 2.2 GB, Spain 1.5 GB.
Only the rail network needs to be kept after filtering.

## 3. Video export

Measured on this Mac (M1 Pro, Chromium 156), in the browser:

| Test at 3840×2160 | Result |
|---|---|
| H.264 encoding, hardware | 49 fps |
| HEVC encoding, hardware | 50 fps |
| MapLibre map, camera moved on each frame | median 3 ms, 95th percentile 9.5 ms |

These are separate, short tests on simple content. The map figure does not include all GPU
work, so the full pipeline will be slower. At about 49 fps, a 30-second clip (1,800 frames)
needs at least 37 seconds. Export runs frame by frame, so a slow machine makes export
longer, never choppy.

YouTube recommends MP4, H.264 and BT.709, at
[53–68 Mbps for 4K at high frame rates](https://support.google.com/youtube/answer/1722171).

[Remotion](https://www.remotion.dev/docs/license/faq) is the well-known alternative. It is
free for individuals but not open source, and larger companies must pay, so every
contributor would inherit that. Not recommended here.

## 4. Risks

| Risk | Impact | Response |
|---|---|---|
| History before snapshots begin | High | Monthly archive, then manual entry |
| Non-commercial terms versus a monetised channel | High | Decided (D1): only sources that allow commercial use |
| No feed found for Iryo (Spain) | Medium | Manual entry |
| Wrong track chosen | Medium | Intermediate stops, profiles, via points |
| Matching stations between feeds | Medium | Use the open Trainline station list |
| Feeds change address or terms | Medium | One isolated provider per source |

**Manual entry** (choose stations in order, times optional) covers any gap and any old trip.
It uses the same routing and export, so it is cheap and belongs in the first version.

## 5. Next steps

See the [roadmap](roadmap.md).
