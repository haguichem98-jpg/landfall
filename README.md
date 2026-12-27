# Landfall

Guess the countries of the world by **name, flag, capital or place**, on an atlas you can zoom into.
Far out it is a globe. Closer in, the sea breaks on the beaches, forests turn into single trees, farmland into fields and cities into houses and towers, all placed from real satellite land-cover data.

## Play

- **Show me** a name, a flag, a capital or a place, **and I'll** find it on the map, name it, pick its flag or name its capital.
- The whole world or one continent; 10, 20, 50 or every country. Type answers or choose from four.
- Three points for a first try, two for the second, one for the third. A hint costs a point.
- Afterwards, practise just the ones you missed.
- **Name them all**: type every country you can remember.
- **Just explore**: wander with city, sea and mountain names on.

Keys: `1`–`4` choose, `Enter` next, `H` hint.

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
| `js/app.js` | Screens and game flow |
| `js/map.js` | Map set-up, borders, labels, camera |
| `js/terrain.js` | WebGL layer that paints land and moving water from `tiles/` |
| `js/planting.js` | WebGL layer that plants trees, buildings, ships and whales |
| `data/`, `flags/`, `tiles/` | Countries, borders, places; flags in true proportions; painted map tiles |
| `tools/` | Python scripts that made the tiles and data from the sources below (they expect to run from a scratch folder with the sources in `raw/`) |

## Which countries

The 193 UN members and the two observers (Vatican City and Palestine), plus Kosovo and Taiwan, which can be switched off. Territories such as Greenland count as the country they belong to. Borders follow UN recognition where there is a clear position (Crimea in Ukraine, the Golan Heights in Syria, Western Sahara on its own) and the line of control elsewhere. Where a country has more than one capital, or it is disputed or has just moved, every sensible answer counts and the game says why. None of this is a political statement.

## Sources

- Land cover: © ESA WorldCover 2021, contains modified Copernicus Sentinel data (2021) processed by the ESA WorldCover consortium, CC BY 4.0
- Elevation and sea floor: [Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) on AWS (SRTM, GMTED2010, ETOPO1 and others)
- Coastlines, borders, rivers, lakes, places: [Natural Earth](https://www.naturalearthdata.com), public domain
- Country facts: [mledoze/countries](https://github.com/mledoze/countries), ODbL
- Flags: Wikimedia Commons through [hampusborgos/country-flags](https://github.com/hampusborgos/country-flags)
- [MapLibre GL JS](https://maplibre.org) (BSD-3), [topojson-client](https://github.com/topojson/topojson-client) (ISC), Signika and Alegreya (SIL OFL)
