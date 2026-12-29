# Local API

The only way `web` talks to `server` (D4). Types are in `src/core/api.ts`. JSON everywhere, on 127.0.0.1 only.

| Request | Answer |
|---|---|
| `GET /api/health` | `{ "status": "ok" }` |
| `GET /api/stations?q=mars&mode=rail` | `{ "stations": Station[] }`: at most 20, best match first. Empty when `q` has fewer than 2 letters. With `mode=ferry`, ports come first, then stations. Without `mode`, as for a train |
| `GET /api/trains?date=2026-12-17&from=<station id>&to=<station id>` | `TrainSearchResult`: direct trains by time of departure, and every timetable we know. One without `snapshotDate` does not cover the date |
| `GET /api/trains/stops-without-track?date=…&from=…&to=…` | `{ "stationIds": string[] }`: the stops of the trains of the same search that have no railway in our data within 500 m. A train with one of them has no route |
| `GET /api/coverage` | `Coverage`: for each country, the timetables with its trains, known gaps and whether there are railways; for each timetable, the first and last day a copy was saved on this computer; and whether it has the rail network |
| `GET /api/journeys?sort=added` | `{ "journeys": SavedJourney[] }`, the last one added first. With `sort=date` or without `sort`: latest date of the first leg first |
| `POST /api/journeys` with `NewLeg` | `201` and the `SavedJourney`, with one leg |
| `POST /api/journeys/from-train` with `NewTrainLeg` | `201` and the `SavedJourney`, with one leg. Repeats the search. `404` when it no longer finds the train |
| `GET /api/journeys/:id` | The `SavedJourney` |
| `DELETE /api/journeys/:id` | `204` |
| `PUT /api/journeys/:id/video` with `VideoOptions` | The `SavedJourney`. Replaces all options of the video |
| `POST /api/journeys/:id/legs` with `NewLeg` | `201` and the `SavedJourney`, with one more leg at the end |
| `POST /api/journeys/:id/legs/from-train` with `NewTrainLeg` | The same, with a train. Repeats the search, like the request above |
| `PUT /api/journeys/:id/legs/order` with `NewLegOrder` | The `SavedJourney`. `legIds` has the id of each leg exactly once, in the new order |
| `PUT /api/journeys/:id/legs/:legId` with `NewLeg` | The `SavedJourney`. Replaces the leg, which keeps its id and is now `manual`, also if it came from a timetable |
| `PUT /api/journeys/:id/legs/:legId/from-train` with `NewTrainLeg` | The `SavedJourney`. Replaces the leg by a train found again in the timetable |
| `DELETE /api/journeys/:id/legs/:legId` | The `SavedJourney` without the leg. `409` for its only leg: delete the journey instead |
| `PUT /api/journeys/:id/legs/:legId/via` with `NewViaPoints` | The `SavedJourney`. Replaces all via points of the leg, without checking that a route exists. `409` when the leg no longer has the `mode` and `stationIds` of `course` |
| `GET /api/journeys/:id/legs/:legId/path` | The `Path` of the leg, whose `sketch` is saved at the same time: line, distance, and where each stop and via point is on the line. `isIndicative` is true when the line only joins these points, as for a ferry or a bus |
| `GET /api/journeys-file` | `JourneysFile`: all journeys as they are saved, for the user to keep in a file |
| `POST /api/journeys-file` with `JourneysFile` | `{ "added", "alreadyThere" }`: how many journeys of the file were added with their ids, and how many were left out because their id is already there. `400` when anything in the file is wrong: then none is added |

In a `Coverage`, `domestic` names the timetables with trains inside the country, and `international` those that have, but for
a few, only its trains from or to another one. `missing` gives trains that no timetable has, with the reason in English. `railwaysOnlyIn` names the regions when the
railways do not cover the whole country. All of this is about the app in general. Only `saved` and `hasRailNetwork` depend on the
computer. `saved` is missing without any copy. It comes from the names of the folders, so it does not promise that every day between is covered.

A `SavedJourney` is an `id` and its `legs`, in travel order, never empty. Each leg has its own `id`, which never changes, its own
stops, provenance and via points, and so its own path. A journey is created with one leg, and has at most 20.

`video` has what the user chose for the video (`VideoOptions` in `src/core/video.ts`). Each option is optional, and so is `video`: what is
missing has its default value. An unknown option is refused.

| Option | Value |
|---|---|
| `from`, `to` | `{ "name", "stationId" }`: a name for the title, of 1 to 60 characters, and the station it was written for |
| `look`, `routeColour` | An id: at most 40 small letters, digits and hyphens. The server does not know which ones exist, and the page uses the default for one it does not know |
| `length` | `short`, `normal` or `long` |
| `hiddenTexts` | A list of `date`, `train`, `distance`, `made-with` |
| `size` | `3840x2160`, `2560x1440` or `1920x1080` |
| `fps` | `60` or `30` |

The options stay when the legs change. Only a name is removed, as soon as the journey starts (`from`) or ends (`to`) at another station than
its `stationId`. A name sent for another station is not saved either: the page may show the journey as it was before.
A page left open in another tab replaces all options with its own when something is changed on it.

A leg that is replaced keeps its via points if its type of transport and its stations are the same, in the same order.
Otherwise they are removed: the page says so before saving.

`mode` is `rail`, `ferry` or `bus`. A `NewLeg` without it is by train. Only a ferry can call at a port.

A leg entered by hand has 2 to 100 stations, never the same twice in a row. `serviceName` and `operator` have at most 100
characters. A leg has at most 50 via points, each between two of its calls (`afterCall`). They are kept in travel order.
They are sent with the `course` they were placed for: the type of transport and the station ids of the leg as the page shows it.

A `JourneysFile` (`src/core/journeys-file.ts`) has a `format`, always `voyage-eye-journeys`, a `version`, now 1, and the `journeys`, in the
order they were added. A journey already saved is never changed or removed by a file. The request can have 20 MB, for thousands of
journeys, while the others have at most 64 KB. A file can come from anywhere, so the server checks every field:

- A field it does not know is left out, except an unknown option of the video, which is refused as above.
- Texts have at most 200 characters, credits 1,000, and a leg at most 200 stops: more than what is entered by hand, because timetables have no such limits.
- A leg is `manual`, without any other source, or `scheduled`, with the credit and the day of its timetable. `observed` is refused, because the app never
  writes it. The server cannot know whether a file was changed by hand: it only checks that the app could have written it.
- A sketch is accepted if it was made for the stations and via points of its leg. It is replaced when the path is next asked for.
- A higher `version` is refused, with the `field` `version`. When a journey is wrong, `journey` is its position in the file, from 1, and `field` names what
  is wrong in it. Without `journey`, the file is not one of ours.

Errors are `ApiError` with a `code`:

| Status | Code | Meaning |
|---|---|---|
| 400 | `invalid-request` | `field` names what to correct |
| 403 | `forbidden` | Called by another name than `127.0.0.1` or `localhost`, through a proxy, or by another website |
| 404 | `not-found` | No such journey, leg, train or address. `field` is `trainId` when the search no longer finds the train |
| 409 | `conflict` | Not possible for the journey as it is now: it has 20 legs, only one is left, `legIds` does not match its legs, or via points were placed for other stations. It may have changed in another tab |
| 422 | `path-not-found` | Trains only: no railway near a point, or no way between two points. `failure` says which |
| 503 | `stations-unavailable` | The station list could not be downloaded. The next request tries again |
| 503 | `rail-network-unavailable` | `data/rail/ways.opl` is missing, cannot be read or has no railway in it. The next request tries again |
| 500 | `internal` | A mistake in the server. Details are in its log, not in the answer |

The server downloads the station list (16 MB) when it first starts. A search made meanwhile waits for it.
The rail network is loaded at the first request for the path of a train or for `stops-without-track`, which then takes
about 5 seconds. Other requests are answered meanwhile. Searching trains never loads it: the page asks for
`stops-without-track` after showing the trains. No answer, or an error such as `rail-network-unavailable`, means "not known":
the page then shows no warning, and saving works as usual. An empty list means that every stop has a railway nearby, not
that a route exists: a line can still be missing in between.

Paths are not stored: they are calculated from the stops and via points of the leg each time. The page asks for each leg on its
own, so one without a route does not hide the others.

Each time a path was found, the server saves a `sketch` with the leg, for the list of journeys: `line` with at most 60 points, `distance` in
metres of the whole route, and `isIndicative` as in the path. `madeFor` stands for the stations and via points it was made for, and means nothing
to the page. A sketch is never read from a request, except in a file of journeys. It is missing until the path was asked for once, and again after the stations, type of
transport or via points of the leg changed. So the distance of a journey is only known when each of its legs has a sketch.

A saved journey keeps its own copy of each station's name, position and time zone, so a later station list does not
change it. The stations it already has are accepted in its new or changed legs, even if the list no longer has them.
