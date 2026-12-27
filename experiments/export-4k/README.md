# 4K export test

**Question:** can the browser export a map animation at 3840×2160, 60 fps, with repeatable frames?

**Answer:** yes. A 30-second clip takes 33 seconds. Measured on 2026-12-27, Apple M1 Pro, Chromium 156,
MapLibre 6.23.1, Mediabunny 1.66.8.

| Check | Result |
|---|---|
| Speed, 1,800 frames | 54 fps: 14 ms encoding, 4 ms map and overlay per frame (medians) |
| File | H.264, 60 Mbps, 226 MB, 1,800 frames, no timing error. macOS reads it without errors |
| Repeatability | 60 frames drawn by two separate maps in opposite orders: every pixel identical |

The owner uploaded the clip to YouTube on 2026-12-27: its colours match the exported file.

## Run it

`npx vite experiments/export-4k`, then open http://127.0.0.1:5174. The video is saved as `exports/export-4k.mp4`.
The map comes from OpenFreeMap, so it needs a network connection.

## What to keep for the real export

- **Redraw each frame twice more once its tiles are loaded.** Labels depend on the previous redraws. With no or one
  extra redraw, 4 to 6 of the 60 frames changed with the order they were drawn in.
- **Give MapLibre our own clock** (`setNow`), and set `fadeDuration` to 0.
- **Draw the route and texts on a 2D canvas over the map**, using `map.project`. It costs 0.2 ms.
- **Tell MapLibre where its worker is** (`setWorkerUrl`, with Vite's `?worker&url`). Otherwise no tile loads.
- **Do not read pixels from the export canvas.** Chrome then moves it to the CPU: export fell to 37 fps, and the
  colour range in the file changed from limited to full.
- **Leave the colour label as it is.** The file declares BT.709 colours with an sRGB transfer curve, not BT.709
  throughout as YouTube recommends, but the upload looks right.

## Not answered

- The whole file is held in memory: fine for 30 seconds, but longer clips should be written to disk as they go.
- Other browsers and computers.
