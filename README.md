# Biblical & Church History Timeline

A zoomable timeline from Creation to today, with the dates used by Seventh-day Adventists: Adam and Eve, the patriarchs, prophets and kings, Jesus and the apostles, and key dates of the Catholic Church, the Protestant Reformation and the Seventh-day Adventist Church. Available in English and Portuguese.

**Live site:** https://a-nelas.github.io/history-chronological-line/

## Features

- One lane per category, plus a lane for the prophetic periods (70 weeks, 2300 days, 1260 years …) and signs.
- Zoom with the mouse wheel, trackpad or pinch, from the whole 6,000 years down to individual months; drag to move.
- Click an event for its full date, description and Bible/book reference.
- Search (accent-insensitive), category filters, and a List view for reading and screen readers.
- English / Portuguese toggle; light and dark themes.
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

## Running locally

It is a static site with no build step. Open `index.html` through any local web server, for example:

```
python -m http.server 8000
```

then visit http://localhost:8000.

## Files

- `index.html`: page layout
- `css/style.css`: styles (light and dark)
- `js/i18n.js`: English/Portuguese interface text, date formatting, reference translation
- `js/data.js`: categories, eras and events
- `js/timeline.js`: the canvas timeline (zoom, pan, label placement)
- `js/app.js`: search, filters, list view, detail panel, URL state
