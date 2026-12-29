# Teaser

Makes the teaser of Voyage Eye, 41.4 seconds in 4K at 60 frames per second, and the short clip of the README. The maps are drawn by
`src/scene` and the 4K file is made by `src/export`, so what is shown is what the app makes. The journeys are invented.

| File | Content |
|---|---|
| `storyboard.ts` | What is shown when, and the captions: start here to change the teaser |
| `film.ts` | Draws one frame: the journeys, and how one shot grows over the one before |
| `brand.ts` | The opening, the app, the captions and the end |
| `journeys.ts`, `prepare.ts` | The journeys. The second asks a running app for their routes, and takes pictures of the app |
| `main.ts`, `render.ts` | The page that makes the files, and the command that runs it |
| `webp.ts` | Joins still pictures into an animated WebP, because browsers only make still ones |
| `credits.ts` | The credits for the description of the video, from those that the app writes |

## Run it

It needs Playwright's Chromium (`npx playwright install chromium`), Google Chrome for the pictures of the app, a network connection for the map, and timetables from May to July and for 26 December 2026 (`npm run setup`).

1. Start a copy of the app without journeys, in a data folder of its own that has the timetables and the rail network
   ([variables](../../docs/in-depth/architecture.md)): `VOYAGE_EYE_PORT=5391 VOYAGE_EYE_DATA=/path/to/copy npm start`
2. `node experiments/teaser/prepare.ts http://127.0.0.1:5391` saves the five journeys in that copy. To run it again, start from an empty copy again.
3. `node experiments/teaser/render.ts draft` makes a small video, and a sheet with a picture every half second.
4. `node experiments/teaser/render.ts final` makes the 4K video, one of 1080p below 10 MB, the sheet and the credits, in about a minute.
5. `node experiments/teaser/render.ts clip` makes the clip. Copy it to `docs/media/clip.webp`.

Everything is saved in `exports/teaser`, which git ignores. To look at a transition closely, for example from 12.4 s to 13.2 s:
`node experiments/teaser/render.ts sheet draft.mp4 12.4 13.2 0.05 5`

## Good to know

- A frame depends only on its time and on what `prepare.ts` saved, as in the app.
- The credit of the map is in each journey. It is also written over the shots before and after them while a map is partly in sight.
- Every journey is shown from its departure to its arrival, then as a whole for about a second. `src/scene/timeline.ts` says when it arrives.
- The clip is one journey that grows over itself. It starts once the journey fills the picture, and ends just before that moment comes
  again: so it repeats without a jump.
- The app is photographed in Google Chrome because its date field follows the language of the computer. Playwright's Chromium always writes
  the month first. On 26 December every timetable has a copy, so the app has no missing trains to announce.
- The 1080p file has its own encoder settings, because the export of the app always gives the most bits.
- Publish the video with the text of `credits.txt`: the sources require it.
