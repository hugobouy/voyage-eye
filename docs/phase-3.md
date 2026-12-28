# Phase 3: several types of transport in one journey

**Status:** approved by the owner on 2026-12-28. Delete this file when the phase is done: what stays true moves to
`architecture.md`, `api.md` and `design.md`.

**Done when** a real journey with a train and a replacement bus exports as one video.

## Main idea

What we call a journey today (type of transport, name, date, stops, provenance) becomes a **leg**. A journey is a list of
legs. Each leg keeps its own via points and its own path, so the two path finders do not change.

```ts
interface Leg { mode; operator?; serviceName; serviceDate; calls; provenance }  // today's Journey
interface Journey { legs: Leg[] }                                               // 1 to 20, in travel order
interface SavedLeg extends Leg { id: string; via: ViaPoint[] }
interface SavedJourney { id: string; legs: SavedLeg[] }
```

## What the user sees

1. **Adding a journey does not change.** A train found or a journey entered by hand is saved with one leg.
2. **The page of a journey lists its legs**, each with its type, name, date, stations and provenance, and the buttons Change,
   Move up, Move down and Remove. The last leg left cannot be removed: the user deletes the journey instead.
3. **"Add a leg"** offers the same two forms, train search and entry by hand. Date and departure are filled in from the end of
   the journey.
4. **Change** opens a leg entered by hand in its form. For a train from a timetable it opens the search, because a corrected
   timetable would no longer be one. Via points stay if the stations stay the same, otherwise the page says they are removed.
5. **The map shows all legs.** Via points are added to the leg selected, the others are dimmed.
6. **The page warns, but does not refuse,** when a leg starts far from the end of the one before, or on an earlier date.

## The video

- **Line, icon and name of the train** change with each leg. The date changes too if a leg is on another day.
- **Distance** is the total. It says "About" from the start if any leg is indicative.
- **Changes** between legs always have a dot, and a name if there is room. Two names at almost the same place count as one.
- **Between two legs** the ends rarely meet exactly: a rail path starts on a track up to 500 m from the station, and Holyhead
  station is not its port. The dot crosses this gap, but no line is drawn and no distance is counted, because we do not know
  how the traveller got across.
- **Time** is shared by distance, with a minimum for each leg. Otherwise 20 km by bus between two long train rides would
  pass in a few frames.
- **Length:** 8 seconds for one leg, 2 more for each other leg, 16 at most.
- **A journey with one leg** gives exactly the same video as before.
- **Credits** list each leg with its provenance. A source used twice is credited once.

## Saved journeys

They exist in one place only, `data/voyage-eye.sqlite`, so the change of format must be safe:

- before converting, the server saves a copy next to it, `voyage-eye-before-legs.sqlite`;
- everything is converted in one transaction, or nothing is;
- a test opens a file of the old format, with and without via points.

An older version of the app refuses the new file, with a clear message. Until the phase is merged, run it with
`VOYAGE_EYE_DATA` on a copy.

## Work, one pull request each

| # | Content | Checked by | Needs |
|---|---|---|---|
| 1 | Legs in `core`, the store and the API; conversion of saved journeys. The page works as before, with one leg | Old file opens, all checks pass, same video frames as before | – |
| 2 | Video of several legs in `scene`: time, line, icon, texts, changes, credits, length | Tests on frame values, and frames looked at on a phone-size picture | 1 |
| 3 | Add, change, move and remove legs, in the server and on the journey's page | Tests of each request and of the forms | 1 |
| 4 | Map with all legs, video of the whole journey, browser test of a train and a bus | Browser test | 2, 3 |
| 5 | Real journeys exported in 4K, independent review, docs | The owner watches the videos | 4 |

2 and 3 touch different modules, so two agents can work on them at the same time.

**API.** Via points and paths move to the leg: `PUT /api/journeys/:id/legs/:legId/via` and `GET …/legs/:legId/path`. One leg
without a route then does not hide the others, and only the leg that changed is calculated again. Added in 3:
`POST …/legs`, `POST …/legs/from-train`, `PUT` and `DELETE …/legs/:legId`, and `PUT …/legs/order`.

## Risks

- **Names at the changes** are the hardest part of the picture: two or three stops close together, next to the line.
- **One leg without a route blocks the video**, as today: a train through Switzerland, for example. Not solved here.

## Not in this phase

A dashed line for trains without rail data, walking legs, real roads for buses, saving the names and look of the video.
