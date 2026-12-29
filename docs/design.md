# Design

Two things to design: the **tool** and the **video**. They share the font and, from phase 4, the looks of the map. Logo, colours and
type of the tool are in [brand.md](brand.md).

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

1. Use Carbon's components and spacing. Colours, corners and type sizes come from [brand.md](brand.md) and are set in `src/web/theme.scss`,
   through the tokens of Carbon where they exist, never in a single component.
2. No gradients, glass effects, glow, emoji as icons, or decorative cards. The picture of a journey is its real route, not decoration.
3. One primary action per screen. The map gets the space.
4. Write plainly: "Export video", not "Create your magic journey".
5. Design loading, empty, error and partial-data states along with the main one.
6. Say where data comes from: "Timetable from 3 November", not just a time.
7. Meet WCAG 2.2 AA, including keyboard use.

### Layout

Accepted by the owner on 2026-12-28, from the [mockup](https://claude.ai/artifact/RFjF2R7Ldf8YCyQYx4m9Ud) (private).

- **Nothing scrolls that does not have to.** The page of a journey is exactly as high as the window. The map or the preview is always in
  sight, and only the column beside it scrolls, when it is too long. The other pages scroll below the top bar. There is no footer.
- **Top bar** on every page, always in sight: logo, "What is covered", "Settings".
- **Settings** open in the same side panel as "Add a journey": the way to write dates, kilometres or miles, light, dark or as the
  system. Each applies at once, in the whole app, in the video and in its credits. They are kept in the browser.
  Below them, "Backup of your journeys" has two buttons of the same weight, "Save to a file" and "Add from a file", a note that the timetables are not in the
  file, and the result: how many journeys were added and how many were already there, or what is wrong with the file. The empty list of journeys says that it is there.
- **Journeys** is the first page, centred and at most 1280 px wide: a tile for each, two or more in a row while each has 340 px. It has a sketch of the route in the colours of
  its video, then the two ends, the train or the types of transport, and the date and the distance on one line. A leg whose route was not found yet is a pale
  line through its stops. The whole tile is a link to the journey, and the button to delete is beside its name. With a mouse, this button is only seen
  while the pointer or the focus is on the tile. It is always seen on a touch screen. Where the data comes from
  is said on the page of the journey. A select sorts them by date of travel or recently added.
- **"Add a journey"** opens the forms in a panel at the side, 460 px wide, or as wide as the window on a phone. A note says where trains can be
  found, with a link to "What is covered". The form of a leg is the same, in the column of the tab Route. The form to enter a journey by hand is
  longer than most windows, and scrolls in its panel. A side panel closes with its button, with Escape, or with a click beside it. A saved journey opens at once. Closing the panel
  keeps what was typed. It cannot be closed while a journey is being saved, so that a failure is always seen.
- **One page for a journey:** a column of 360 px on the left, with the name, the date, the distance and two tabs, Route and Video. The map or
  the preview fills the rest, to the edges of the window. Each tab has its address and stays as the user left it, also where its column was scrolled to, except that the
  preview goes back to its end after a change of the route.
- **Route:** a card for each leg, with its stops on a line in the colour of the route, where its data comes from and its distance. With more than
  four stops, those in the middle are folded ("7 more stops"). With several legs, only the selected card shows all this. Right under
  its stops are its via points, numbered as on the map and each with a button to remove it, or how to correct the line with one. The other cards
  say how many they have. A click anywhere on a card selects it, as "Show on the map" does, which is the way for the keyboard and for screen
  readers. Below the cards: "Add a leg". "Make the video" stays at the bottom of the column. The form of a leg takes the place of
  all this. The map stays, but via points wait until the form is closed, because the form counts them.
- **On the map:** the help and "Add at the map centre" in one row at the top, the buttons to zoom, "Map look" and the credit. The view of a route leaves
  room for them. On a small map the help is only in the column, in the card with the via points. The view is fitted
  again when the map gets another size, unless the user has moved it.
- **Map look:** a button on the map opens the five looks, as small maps. It is the same choice as on the tab Video, and is saved with the journey. If it
  cannot be saved, a message above both tabs says so.
- **Video:** the names, the five looks in one row, the colours, the length and the texts in the column. Beside it, the preview has the
  height that is left, at 16:9. Below it one row to play, then one row for all that leaves the app: size, speed, "Export video",
  "Save a still image", "Copy credits" and "See credits", which opens the full and the short ones.
- **The progress of an export** takes the place of the line of help below this row, and "Cancel" that of "Export video". Messages come below. The preview
  gets smaller for them. When it would get less than half of the height, what is below it scrolls instead, and the preview never leaves the window.
- **An export goes on** while the user looks at the tab Route, which shows its progress. Until the file is saved nothing can be changed on either
  tab, because the page and its credits must match the file. Leaving the journey asks first, since it stops the export. "What is covered"
  does not leave it.
- **What is covered:** as wide as Journeys, with plain tables that only have a line below each row. At its end it has the credits of the data (stations, railways, map). It starts with a table of countries, with the timetables that can be searched and whether routes follow the rails. It also says
  from which days this computer has copies of each timetable, because a new user has none of ours, and gives the commands to get them. It is
  a page of its own (`#coverage`), also linked from the search. The page it was opened from stays as it was.
- **In a window narrower than 960 px,** the map or the preview is at the top, with 40 % of the height but at least 208 px, and everything else scrolls below it. Only in a
  window less than 448 px high, as with a large zoom, does the whole page scroll. A phone
  held sideways has the column beside the map, as a large window.
- **What must fit** (checked on 2026-12-28 with one leg of four stops and a name on two lines): every control of both tabs, without scrolling, from
  1280 x 720. In windows less than 760 px high the parts of the column are closer to each other for that. A browser test checks it.

Not drawn in the mockup, but kept: deleting a journey, moving and removing legs, the list of via points, the credits, and all loading and
error states.

### Controls

Carbon is used for buttons, fields, the search of stations, dialogs, the slider and messages. Its lists of radio buttons took too much height, so
three kinds of choices are ours, in `src/web/Choice.tsx`. They are the browser's own radio buttons, drawn differently: the arrow keys, the names and
the announcements are the usual ones.

| Kind | For | The chosen one |
|---|---|---|
| Segments | Length, type of transport, settings. The tabs of Carbon look the same | A raised tile with a border, bold text |
| Pictures | The look of the map | A thick frame, bold name |
| Swatches | The colour of the route | A thick ring, and its name beside the title |

- The main button of a form is as wide as its fields.
- Use segments for two to four short options, and a select where there is less room or the options are long.
- Each option is at least 36 px high. Focus is a line outside what shows the choice. With the colours imposed by the system, borders still show both.

### Map of a journey

The map has the look of the video, and the colour chosen for its route. It also shows names, roads and railways, which the video has not.
`src/web/route-map-style.ts` draws it, with the colours of `src/scene/looks.ts`. Legs are told apart by width and pattern, never by colour
alone, and every line has an edge in the colour of the stops:

| | Colour | Drawn as |
|---|---|---|
| Selected leg | The route | 5 px, larger stations and names |
| Other legs | The soft text | 3 px, smaller stations and names |
| Line being found again, or when the server failed | That of its leg | Hollow: two thin lines, or hollow dashes |
| Via points | The route | A disc of 32 px with its number. Stations are small rings |
| Railways | `rail`, neutral | 1 to 1.5 px, without an edge. The tiles have them from zoom 8 |

- A leg whose route cannot be found has no line, only its stops and via points. The page says why.
- The via points are those of the selected leg, and a click on the map always concerns it. The list of legs says which one it is, with a
  bar and a pressed button.
- **Built-up areas are closer to the land than in the video:** from close, a city fills the map, and lines and names could not be read
  on it. Atlas has them on this map only. The woods and rivers of Countryside are a little paler too. Nothing else in the ground differs.
- A test checks each look with each colour of the route: names have a contrast of 4.5 with their edge, lines and railways 3 with the
  ground. Looked at on 2026-12-28 at zooms 6, 9 and 13, over a city, a coast and mountains.
- **"Map look"** opens the five looks as small maps. Changing the look changes only colours: the view, the
  lines and a via point being moved stay. A click on the map closes the choice, without adding a via point. The button is disabled during an export.
- Via points and the focus of the map have the colours of the look. What floats over it (buttons, help, choice of the look, credit) has those of the
  page, light or dark, with a shadow.
- Each leg is solid or dashed as in the video. No line joins two legs, because we do not know how the traveller got across.
- The map opens on the whole journey. "Show on the map" moves it to a leg. Otherwise it stays where the user moved it.
- A leg without a route says so in its card, and again above "Make the video" when there are several (only their number above two), and on the tab Video, which need all of them.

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

The user picks one on the tab Video. Only the colours and what the map shows change: camera, texts and layout are the
same. All are in `src/scene/looks.ts`. Approved by the owner on 2026-12-27, from renders of a real route.

| Look | Map | Route |
|---|---|---|
| Atlas (default) | Cream land, blue-green sea | Deep red |
| Countryside | Green land, grey cities, blue rivers, white glaciers | Red |
| Night | Dark land, cities like lights | Yellow |
| Paper | Almost white, pale grey cities | Red |
| Blueprint | Deep blue, light blue cities | Yellow |

- Woods, farmland and grass fade out as the camera pulls back, because the map has almost none of them below zoom 7.
- Every text must have a contrast of at least 3 with land, water, woods, farmland, grass and ice. A test checks it, with each colour of the route.
- **Outlines** keep borders and the route away from the letters. An outline has at each pixel the colour of the ground below it: the sea over
  the sea, a wood over a wood, also when a name crosses a coast. So it hides what disturbs, and is not seen itself.
- **Over a city,** texts with a contrast below 3, or 4.5 for the two small lines at the bottom, get the ground without cities and rivers
  instead. There the outline can be seen, but the text would be hard to read without. It concerns the names of towns in
  Countryside, Night and Blueprint, the small lines in these looks, the distance in many of their colours, and date and train in Blueprint.
- The title has no outline: it is clear enough over a city, which a test checks, and an outline of such large letters is slow to draw.
- **How:** the map is copied while it is drawn, before cities and before borders, and texts are outlined with these copies
  (`src/scene/base-map.ts`). A 4K export took 8 % longer for it (2026-12-28). Water is drawn below cities and again over them, so coasts are
  very slightly sharper than with water drawn once.

### Colour of the route

That of the look, or one of four others. The distance and the moving dot have it too.

| Looks | Colours |
|---|---|
| Light: Atlas, Countryside, Paper | Blue `#1f4fa8`, green `#1c6b45`, purple `#6b3fa0`, black `#222222` |
| Dark: Night, Blueprint | White `#ffffff`, coral `#ff9a82`, sky blue `#8fe3f0`, mint `#a5ecb8` |

- **Coral is paler on Blueprint,** `#ffaa96`: the usual one gives the icon a contrast of 4.07, and it needs 4.5.
- **The line ahead** is halfway between the colour of the route and that of the land. It is then at least as visible as in the looks
  themselves, which keep their own.
- From a light look to a dark one, or back, the colour returns to that of the look.
- All 25 combinations were looked at on 2026-12-28, at 3840 pixels and at the size of a phone.

### Length

| | One leg | Each other leg | At most |
|---|---|---|---|
| Short | 6 s | 1.5 s | 12 s |
| Normal | 8 s | 2 s | 16 s |
| Long | 12 s | 3 s | 24 s |

- **Only the ride takes more or less time.** Texts fade in as fast and the end stays still for as long, because the eye
  needs the same time in every video. The shortest leg and the crossings between legs also keep their time, as long as they fit.
  With many legs they get a share of the movement instead, and are then shorter in a short video.
- **A short video starts from less close,** so the map passes about as fast as in a normal one. A test follows the camera on several
  routes in the three lengths.

### Texts

- Date, train, distance and "Made with Voyage Eye" can each be hidden. The texts below move up. The title and the credit of the map
  always stay.
- What is hidden is not in the credits to paste or in the name of the file either: someone may hide the date because it is private. The sources stay, with the day each
  timetable was saved, which can be close to the date of travel.
- "Made with Voyage Eye, free on GitHub" is a line of text just above the credit of the map, of the same size, and without the logo.
  Like the credit, it is too small to read on a phone held upright.

### Type of transport

- **Line:** solid when it follows a known path, dashed when it is only indicative, such as a ferry or a bus. The credits say so
  too. The gaps stay at fixed places on the ground, so that they never slide while the camera moves. New ones open in
  the middle of long dashes when the camera is close (`src/scene/dashes.ts`).
- **Icon:** a train, bus or ferry on the moving dot, seen from the front and always upright. It has no
  fine details, because it is about 14 pixels high on a phone. A test checks its contrast in all five looks. We drew the
  three ourselves (`src/scene/icons.ts`): Carbon has no ferry.

### Several legs

Timings are at the top of `src/scene/timeline.ts`.

- **Time** is shared by distance, after each leg has received 1.2 seconds. With many legs that is too much: each then gets at least
  70 % of an equal share.
- **Every leg starts and ends at rest,** like a train, so nothing jumps at a change. The dot then crosses to the next
  departure in 0.2 to 1 second, depending on how far it is. No line is drawn there, and the distance does not move.
- **Icon and texts** change as the next leg starts, not during the crossing: the traveller is not yet on that ferry. The old
  ones fade out before the new ones fade in, because two texts at once cannot be read. A line that both legs share, such as
  the date, stays still. The distance keeps its place, below the leg with the most lines.
- **Changes** have a large dot from the start, and a name once the traveller is there, chosen after the two ends and before the other
  stops. An arrival and the next departure that nearly touch in the final view share one dot and one name: "Paris" for Paris Gare du
  Nord and Paris Gare de Lyon, otherwise the name of the arrival.
- **A place visited several times** has one dot and one name, from the first visit. The ends win over changes, and changes over
  other stops. Stations with different names stay apart, even when they touch because the view is far, unless the traveller
  changes at both and they share the name of a town.
- A journey that crosses the map many times, or whose legs are far apart, starts from less close, so that the camera never rushes.
- **Limit:** a crossing much longer than all legs passes a little faster in a long video, because the camera is then still closer.
- **Limit:** with about 20 legs in 16 seconds, the texts of a middle leg stay about 0.3 seconds, too short to read, and less in a
  short video. The line, the names and the total distance still tell the journey.

### In every look

- IBM Plex Sans.
- The camera starts close on the departure, follows the traveller while pulling back, and ends on the whole route.
- Texts on the left third, the route on the right.
- No name passes over the credit of the map, which its licence requires, or over the line above it: names fade out before
  they reach them.
- The moving icon passes beside the names of the two ends, not over them, where there is a place for that.
- Few town names, chosen once for the final view, so that none appears or disappears by itself.
