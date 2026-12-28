# Brand

How Voyage Eye looks: its logo, colours and type. Accepted by the owner on 2026-12-28, from the
[mockup](https://claude.ai/artifact/RFjF2R7Ldf8YCyQYx4m9Ud) (private). Layout and components are in [design.md](design.md).
The app does not use it yet: that is phase 4.

## Logo

<img src="brand/logo.svg" alt="Voyage Eye" height="64">

An eye seen from the side. Its lower lid is a route: it leaves a hollow station, crosses a hill and arrives at a full one, where the
eye is looking. The eye never looks at the viewer. Ink for the eye, poppy red for the route, which is thinner.

The studies that led to it, with the ideas and colours not kept, are in the
[archive](https://claude.ai/artifact/Jycy2waNFwBMrEkeQyCmbX) (private).

| File | Use |
|---|---|
| [`logo.svg`](brand/logo.svg), [`logo-dark.svg`](brand/logo-dark.svg) | The mark and the name: top bar, README. The second is for dark backgrounds |
| [`mark.svg`](brand/mark.svg), [`mark-dark.svg`](brand/mark-dark.svg) | The mark alone, where the name is already written or there is no room |
| [`logo-black.svg`](brand/logo-black.svg), [`logo-white.svg`](brand/logo-white.svg) | Where only one colour can be used |
| [`app-icon.svg`](brand/app-icon.svg) | Square icons larger than 32 px |
| [`icon-small.svg`](brand/icon-small.svg), [`icon-small-dark.svg`](brand/icon-small-dark.svg) | Browser tab, and any icon of 32 px or less. Simpler, with thicker lines |

- Keep a free space around it as wide as the full station.
- At least 24 pixels high with the name, 20 for the mark alone. Smaller than that, use the small icon.
- Only the colours of these files, or all black or all white where there is one colour. No shadow, gradient or outline. Not on a mid tone.
- Do not redraw, stretch or turn it, and do not type the name in another font beside the mark.
- We drew the mark ourselves. The name is IBM Plex Sans SemiBold, converted to outlines, so the files need no font.

## Colours

Ink and poppy. The interface is almost black and white, so that the maps bring the colour and the red stays rare.

| Name | Light | Dark | Use |
|---|---|---|---|
| Poppy | `#e8302a` | `#ff5b4f` | The route in the logo, and drawings of a route that belong to the brand |
| Background | `#ffffff` | `#17151a` | Page and panels |
| Soft | `#f5f3f2` | `#221f26` | Areas behind a preview, groups of buttons |
| Line | `#dcd8d6` | `#3a3640` | Separators. Too pale to be the only sign of a control |
| Field border | `#857e7b` | `#8a8494` | Fields and other controls that only their border shows |
| Ink | `#1c1a20` | `#f1f3f8` | Text, and the eye in the logo |
| Quiet text | `#5f5a5c` | `#b0acb8` | Labels, dates, notes |
| Accent | `#1c1a20` | `#f1f3f8` | Main button, links, selection, focus. The same as ink |
| On accent | `#ffffff` | `#17151a` | Text on the accent |
| Tint | `#ebe7e5` | `#322e37` | Background of a message or a selected row |

- **Contrast**, calculated on 2026-12-28 on the background, soft and tint: at least 5.5 for all text, 16.3 for text on the accent,
  3.2 for field borders. WCAG 2.2 AA asks for 4.5 and 3.
- **Never poppy for a button, a text or a message:** it would look like an error.
- **Links** are ink and underlined. Selected things also differ by weight, a border or a mark, never by colour alone.
- **The two colours of the logo** need a contrast of about 3 to 1 with each other, or they compete. Ink and poppy have 4.0 on light
  backgrounds and 2.8 on dark ones.
- **Errors, warnings and success** keep the colours of Carbon.
- **Maps and videos** have their own colours, the five [looks](design.md#looks).

## Type

**IBM Plex Sans** (SIL OFL 1.1), in the app and in the videos. It is already installed with the app.

| Use | Size and weight |
|---|---|
| Title of a page | 34 px, 600 |
| Title of a journey, of a panel | 26 px, 600 |
| Name of a journey in the list | 18 px, 600 |
| Section | 16 px, 600 |
| Text, buttons, fields | 15 px, 400. Buttons 500 |
| Labels | 14 px, 400 |
| Notes and credits | 13 px, 400. Nothing smaller |

Sentence case everywhere, never capitals only. Figures that change, such as a time, have a fixed width (`tabular-nums`).

## Shape

- Corners: 8 px for buttons and fields, 10 px for maps, previews and panels over a map.
- Controls are 44 px high. Smaller ones only inside a row, 36 px at least.
- A shadow only on what floats over a map.

## Words

- The name is "Voyage Eye", two words, also in French.
- In videos: "Made with Voyage Eye", then where to find it. Smaller than the title, and the user can remove it.
- Plain words, as in [design.md](design.md): "Export video", not "Create your magic journey".
