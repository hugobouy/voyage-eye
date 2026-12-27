# Design (proposed)

Two separate things to design: the **tool** and the **video**. They share nothing by default.

## The tool: adopt an existing system

| System | For | Against |
|---|---|---|
| **[Carbon](https://carbondesignsystem.com/)** (IBM), recommended | Complete written guidance on layout, wording, states and accessibility, which people and agents can follow. Suits data-heavy tools | Recognisably IBM without theming |
| [Spectrum 2](https://react-spectrum.adobe.com/) (Adobe) | Made for creative software, strong accessibility | Looks like an Adobe product |
| [Primer](https://primer.style/) (GitHub) | Clean and compact | Shaped around GitHub's own needs |
| Material 3 (Google) | Very complete | Feels like an Android app |

Carbon and Spectrum are Apache-2.0; Primer's React library is MIT.

shadcn/ui is left out on purpose. It is good, but it is a starting kit rather than a set of
guidelines, and its default look is exactly the one associated with generated apps.

### Rules

1. Use the system's components and tokens. No custom colours, spacing or shadows in the UI.
2. No gradients, glass effects, glow, emoji as icons, or decorative cards.
3. One primary action per screen. The map gets the space.
4. Write plainly: "Export video", not "Create your magic journey".
5. Design loading, empty, error and partial-data states along with the main one.
6. Say where data comes from: "Timetable from 3 November", not just a time.
7. Meet WCAG 2.2 AA, including keyboard use.

## The video: its own identity

This is what viewers see, so it deserves real design work rather than a UI kit.

- Quiet base map: few labels, low contrast. The route is the only strong colour.
- Information in this order: where, date, which train, then distance. No departure or arrival
  times in the first version (D2).
- Text readable on a phone: check every template at phone size, not only in 4K.
- Slow eased camera moves. No bouncing.
- Keep text inside safe margins, clear of the YouTube player controls.
- Fonts under an open licence (SIL OFL) so exports and the repository are both clear.
- No operator logos: they are trademarks. Use names in text.

### Looks

The user picks one next to the title names. Only the colours and what the map shows change: camera, texts and layout are the
same. All are in `src/scene/looks.ts`. Approved by the owner on 2026-12-27, from renders of a real route.

| Look | Map | Route |
|---|---|---|
| Atlas (default) | Cream land, blue-green sea | Deep red |
| Countryside | Green land, grey cities, blue rivers, white glaciers | Red |
| Night | Dark land, cities like lights | Yellow |
| Paper | Almost white, pale grey cities | Red |
| Blueprint | Deep blue, light blue cities | Yellow |

- Woods, farmland and grass fade out as the camera pulls back, because the map has almost none of them below zoom 7.
- Every text must have a contrast of at least 3 with land and water. A test checks it.

### Type of transport

- **Line:** solid when it follows a known path, dashed when it is only indicative, such as a ferry or a bus. The credits say so
  too. The gaps stay at fixed places on the ground, so that they never slide while the camera moves. New ones open in
  the middle of long dashes when the camera is close (`src/scene/dashes.ts`).
- **Icon:** a train, bus or ferry on the moving dot (position proposed, P11), seen from the front and always upright. It has no
  fine details, because it is about 14 pixels high on a phone. A test checks its contrast in all five looks. We drew the
  three ourselves (`src/scene/icons.ts`): Carbon has no ferry.

### In every look

- IBM Plex Sans.
- 8 seconds. The camera starts close on the departure, follows the train while pulling back, and ends on the whole route.
- Texts on the left third, the route on the right.
- Few town names, chosen once for the final view, so that none appears or disappears by itself.
