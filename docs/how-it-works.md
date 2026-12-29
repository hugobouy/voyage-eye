# How it works

Voyage Eye is a small web server and a page, both on your own computer. The server reads the timetables, finds the routes and keeps your
journeys. The page, in your browser, shows them, and makes the video.

```
timetables ──> journey ──> route ──> picture ──> preview
               (or by      (on the   (one for    └──> MP4 file
                hand)      railways) each moment)
```

1. **Timetables.** `npm run setup` saves the files that railway companies publish. The search reads the copy that suits the date.
   Only `src/providers` knows these files. The rest of the app does not depend on where a train comes from.
2. **Journey.** A list of legs: a train, a ferry or a bus, with its stops. It says where it comes from, a timetable or your hand. The common
   model is in `src/core`, and the server that keeps the journeys in `src/server`.
3. **Route.** A train follows the railways of OpenStreetMap, from stop to stop and through the points you add. A ferry or a bus gets a dashed
   line that only joins its stops. This is in `src/modes`.
4. **Picture.** `src/scene` draws the map, the line and the texts for any moment of the video. The same moment always gives the same picture.
5. **Video.** `src/export` draws the pictures one after the other, and the browser turns them into an MP4 file. A slow computer takes longer, but the
   video stays smooth.

The page itself is in `src/web`. It talks to the server only through a [local API](in-depth/api.md).

## What guides the choices

- **Simple before clever:** a new contributor must be able to follow the code.
- **Honest about the data:** a timetable is what was planned, and a route is the most likely one. The app says so.
- **No account, no cloud:** everything works on your computer, except the map, which comes from the internet.

## More

[Architecture](in-depth/architecture.md) has all folders, modules, settings and traps. [Decisions](in-depth/decisions.md) says what was chosen and
why, and [design](in-depth/design.md) how the app and the videos look.
