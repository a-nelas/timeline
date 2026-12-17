# Timeline

A zoomable timeline from Creation to today, drawn across the Earth seen from space, with the dates used by Seventh-day Adventists: Adam and Eve, the patriarchs, prophets and kings, Jesus and the apostles, and key dates of the Catholic Church, the Protestant Reformation and the Seventh-day Adventist Church. Available in English and Portuguese.

Bible history sits above the line and church history below it. Dragging through time turns the globe.

**Live site:** https://a-nelas.github.io/timeline/

## Features

- One lane per category, plus a lane for the prophetic periods (70 weeks, 2300 days, 1260 years …) and signs.
- Zoom with the mouse wheel, trackpad or pinch, from the whole 6,000 years down to individual months; drag to move.
- Click an event for its full date, description and Bible/book reference.
- Search (accent-insensitive), category filters, and a List view for reading and screen readers.
- English / Portuguese toggle.
- A real-time WebGL Earth (day map, city lights, clouds, ocean glint, atmosphere) over a star field.
- The address bar keeps the current view, so any view can be shared as a link.

## How the dates were chosen

- **Creation to Babel:** Archbishop James Ussher's reckoning from the Masoretic text (Creation 4004 BC, Flood 2348 BC). Marked "c.".
- **From Abraham onward:** the *Seventh-day Adventist Bible Commentary* (Exodus c. 1445 BC, Temple 966 BC, division of the kingdom 931 BC).
- **Prophetic dates:** the year-for-a-day principle: 457 BC, AD 27, 31 and 34 for the 70 weeks; 538–1798 for the 1260 years; 457 BC – 22 October 1844 for the 2300 days.

## Adding or editing events

All content is in [`js/data.js`](js/data.js). Each event is one call:

```js
add("sda", 1863, 1,
  ["General Conference organised", "English description…"],
  ["Organização da Associação Geral", "Descrição em português…"],
  "SDAE", { m: 5, d: 21 });
```

- year: negative for BC (`-457` is 457 BC); there is no year 0.
- importance: `1` always labelled, `2` when there is room, `3` when zoomed in.
- reference: English Bible abbreviations (`Gen`, `Dan 8:14`, `Rev` …) are translated to Portuguese automatically; `PP`, `PK`, `DA`, `AA`, `GC`, `LS`, `SDAE`, `SDABC` expand to book titles.
- options: `end` (makes a span), `m` (month), `d` (day), `approx: true` (shows "c.").

After changing any CSS or JS file, bump the `?v=` number on its links in `index.html` so browsers don't mix the new page with old cached files.

## Running locally

It is a static site with no build step. Open `index.html` through any local web server, for example:

```
python -m http.server 8000
```

then visit http://localhost:8000.

## Files

- `index.html`: page layout
- `css/style.css`: styles and glass panels
- `js/i18n.js`: English/Portuguese interface text, date formatting, reference translation
- `js/data.js`: categories, eras and events
- `js/earth.js`: the WebGL Earth background
- `js/timeline.js`: the canvas timeline (zoom, drag with momentum, label placement)
- `js/app.js`: search, filters, list view, detail panel, URL state
- `img/`: Earth texture maps

## Credits

Earth textures come from the [three.js](https://github.com/mrdoob/three.js) examples (MIT licence) and are derived from NASA's Blue Marble and Earth at Night imagery. Fonts: Cinzel and Alegreya Sans from Google Fonts.
