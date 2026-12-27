# Local API

The only way `web` talks to `server` (D4). Types are in `src/core/api.ts`. JSON everywhere, on 127.0.0.1 only.

| Request | Answer |
|---|---|
| `GET /api/health` | `{ "status": "ok" }` |
| `GET /api/stations?q=mars` | `{ "stations": Station[] }`: at most 20, best match first. Empty when `q` has fewer than 2 letters |
| `GET /api/journeys` | `{ "journeys": SavedJourney[] }`, latest service date first |
| `POST /api/journeys` with `NewJourney` | `201` and the `SavedJourney` |
| `GET /api/journeys/:id` | The `SavedJourney` |
| `DELETE /api/journeys/:id` | `204` |

A journey has 2 to 100 stations, never the same twice in a row. `serviceName` and `operator` have at most 100
characters.

Errors are `ApiError` with a `code`:

| Status | Code | Meaning |
|---|---|---|
| 400 | `invalid-request` | `field` names what to correct |
| 403 | `forbidden` | Called by another name than `127.0.0.1` or `localhost` |
| 404 | `not-found` | No such journey, or no such address |
| 503 | `stations-unavailable` | The station list could not be downloaded. The next request tries again |
| 500 | `internal` | A mistake in the server. Details are in its log, not in the answer |

The server downloads the station list (16 MB) when it first starts. A search made meanwhile waits for it.
A saved journey keeps its own copy of each station's name, position and time zone, so a later station list does not
change it.
