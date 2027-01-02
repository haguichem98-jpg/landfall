# Landfall

Guess the countries of the world by **name, flag, capital or place**, on an atlas you can zoom into.
Far out it is a globe. Closer in, the sea breaks on the beaches, forests turn into single trees, farmland into fields and cities into houses and towers, all placed from real satellite land-cover data.

## Play

Play it at **https://haguichem98-jpg.github.io/landfall/**, on a phone, tablet or computer.

- **Mystery country**: one hidden country a day, the same for everyone. Guess any country; the map turns red when you are close and blue when you are far, and an arrow shows which way to look. Play as many extra ones as you like.
- **Quiz**: you see a name, flag, capital, outline or place, and answer on the map, by name, by flag or by capital. Relaxed, 60 seconds or three lives; well-known countries or all of them; the world or one continent. A wrong tap on the map tells you how far off you were and in which direction.
- **Practise**: shows you new countries first, then asks. Ones you know come back after longer and longer gaps, so they stick.
- **Name them all**: type every country you can remember.
- **Explore**: tap a country to read about it and jump to its neighbours.

In a relaxed quiz you get three points for a first try, two for the second, one for the third; a hint costs a point. "Challenge a friend" makes a link with the same questions in the same order.

Keys: `1`–`4` choose, `Enter` next, `H` hint. Settings has sound, colour-blind colours, moving water and more. After a first visit the game also opens offline, with the map tiles you have already seen. Progress is kept in your browser only.

## Run it

There is nothing to build. Any static file server works:

```bash
npm start
```

then open http://localhost:8080. Rules are covered by tests:

```bash
npm test
```

## Publish it

`.github/workflows/pages.yml` publishes the site to GitHub Pages on every push to `main`. Turn it on once under **Settings → Pages → Source: GitHub Actions**.

## How it is made

| | |
|---|---|
| `js/logic.js` | Rules: judging answers, scoring, choosing options. No page code; tested. |
| `js/app.js` | Start-up, moving between screens, help, settings |
| `js/quiz.js`, `js/mystery.js`, `js/atlas.js` | The games: quiz and practice; mystery country; name them all, explore, progress |
| `js/ui.js` | Shared parts: storage, tips, messages, country search |
| `sw.js`, `manifest.webmanifest` | Offline use and adding to a home screen |
| `js/map.js` | Map set-up, borders, labels, camera |
| `js/terrain.js` | WebGL layer that paints land and moving water from `tiles/` |
| `js/planting.js` | WebGL layer that plants trees, buildings, ships and whales |
| `data/`, `flags/`, `tiles/` | Countries, borders, places; flags in true proportions; painted map tiles |
| `data/dist.json` | Distance between every two countries, nearest point to nearest point; made by `tools/distances.mjs` |
| `tools/` | Scripts that made the tiles and data from the sources below (they expect to run from a scratch folder with the sources in `raw/`) |

## Which countries

The 193 UN members and the two observers (Vatican City and Palestine), plus Kosovo and Taiwan, which can be switched off. Territories such as Greenland count as the country they belong to. Borders follow UN recognition where there is a clear position (Crimea in Ukraine, the Golan Heights in Syria, Western Sahara on its own) and the line of control elsewhere. Where a country has more than one capital, or it is disputed or has just moved, every sensible answer counts and the game says why. None of this is a political statement.

## Sources

- Land cover: © ESA WorldCover 2021, contains modified Copernicus Sentinel data (2021) processed by the ESA WorldCover consortium, CC BY 4.0
- Elevation and sea floor: [Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) on AWS (SRTM, GMTED2010, ETOPO1 and others)
- Coastlines, borders, rivers, lakes, places: [Natural Earth](https://www.naturalearthdata.com), public domain
- Country facts: [mledoze/countries](https://github.com/mledoze/countries), ODbL
- Flags: Wikimedia Commons through [hampusborgos/country-flags](https://github.com/hampusborgos/country-flags)
- [MapLibre GL JS](https://maplibre.org) (BSD-3), [topojson-client](https://github.com/topojson/topojson-client) (ISC), Signika and Alegreya (SIL OFL)
