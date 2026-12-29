---
name: add-town
description: Add a neighbouring town to the Gambara simulator, from the data import to modelled landmarks, railway and tests. Use when asked to add, extend or characterise a town ("aggiungi Remedello", "manca il palazzetto a Gottolengo", "add a village").
---

# Add a town

A town is done when it can be recognised by someone who lives there, not when
its data loads. Imported houses are the first third of the work. The latest
complete example is Remedello: `src/remedello.ts`, `src/remedello-square.ts`,
`src/remedello-sites.ts`. Read those first.

Coordinates are metres from the centre of Gambara: x east, z **south** (north
is negative). `project(lon, lat)` in `src/geo.ts` converts them.

## 1. Find the town and its places

1. Look up the OSM relation of the municipality (admin_level 8) and its
   bounding box. Check that it is the right one: it has to touch the map, and
   names repeat (Gottolengo was once confused with a town in the Veneto).
2. List what has to be there, before modelling anything:
   - what the user named, word for word;
   - OSM: town hall, churches, squares, monuments, schools, stations, post
     office, pharmacy, bank, bars, shops, sports, cemetery, water tower;
   - the survey: buildings over 16 m that are not churches. In Remedello a
     "house" of 28 m turned out to be the civic tower.
3. Keep the list as todos, with one line each on how it looks and its source.

## 2. Import

1. Add the town to `TOWNS` in `scripts/import-osm.mjs`: relation, bbox (with a
   margin), folder, suffix, output, a new two-letter `prefix`, and all the
   towns before it as `neighbours`. Set `originals` so that the raw answers
   stay in `data/`, which is not published.
2. Append it to the `data` script in `package.json`, then run only
   `npx tsx scripts/import-osm.mjs <town>`; importing the others again would
   change ids that the code relies on.
3. Wire it everywhere the previous town appears:
   `grep -rn "remedello" src scripts tests package.json -il`

   | Where                                                   | What                                                                           |
   | ------------------------------------------------------- | ------------------------------------------------------------------------------ |
   | `scripts/build-scenery.mjs`, `scripts/build-ditches.ts` | file read and joined                                                           |
   | `src/<town>.ts`                                         | `NAMES`, `TYPES`, `PLACES`, `HANDMADE`, `HEIGHTS`, `retouch…`                  |
   | `src/towns.ts`                                          | parameter of `assemble`, group, bounds, boundary, terrain of the **last** town |
   | `src/main.ts`                                           | file loaded, argument of `assemble`, attribution text                          |
   | `src/landmarks.ts`                                      | its `HANDMADE` in `landmarkStyle`                                              |
   | `src/world.ts`                                          | the `add<Town>…` calls                                                         |
   | `src/places.ts`                                         | `MODELLED`, for shops whose front is drawn by hand                             |
   | `src/bus.ts`, `src/stops.ts`, `src/shops.ts`            | only if it has stops or known shops                                            |
   | `tests/town.test.ts`                                    | the `gambara()` helper                                                         |

4. Run `npm run scenery && npm run ditches`, in this order, after every new
   import or change to the retouching.
5. Names of places are unique over the whole map: rename "Municipio" or
   "Chiesa di San Lorenzo" to include the town.

## 3. Look at every place on the list

Start the dev server, then use the scripts beside this file:

```sh
python3 .github/skills/add-town/scripts/ortho.py remedello /tmp/o.png 6150,-2635,50
npx tsx .github/skills/add-town/scripts/street-view.mjs /tmp/sv hall,6172,-2640,200
```

- The orthophoto (2024) gives ids, positions, trees, bays and paving, with the
  outlines of the survey over it. Trust it over older photographs.
- Street View gives fronts. Shoot across the street and from both ends of a
  square. The date is in the corner: things may have changed since.
- Where the car never went, search Wikimedia Commons and the sites of the
  municipality, the parish or the school.
- Write down for each front: storeys, bays, colours, door, shutters, cornice,
  what stands on the roof, lettering.
- Images are for looking only. Never commit or ship them, nor their textures.
- What no source shows is an estimate. Say so in the README and to the user.

## 4. Model

- Keep the surveyed ring and height. List the building in `HANDMADE` with
  `windows: "none"`, then dress its walls: `Site(data, at, id).wall(p)` finds
  the wall nearest to `p`; add `slab`, `panel`, `pane`, `arched`, `gable`,
  `onWall(…)`. `skip: true` only when all of it is drawn by hand.
- `t` runs from **right to left** for who looks at the wall.
- Calling `at(p, height)` moves the origin of the builder shared by the whole
  cell. Draw what uses another height last, or the walls after it will float.
- Text goes through `signs.add`; the atlas is finite (`COLUMNS × ROWS` in
  `src/shops.ts`) and what does not fit is dropped silently.
- Give each place in `PLACES` a point outdoors where one can stand.
- Give solid things an obstacle, and leave doors, gates and paths open.

Typical defects of the regional data, to look for in every town:

- edges of platforms and kerbs surveyed as **walls**, even on the rails;
- gaps in the asphalt that show as grass in the middle of a street;
- walls across junctions, gates and paths, or half open into the road;
- monuments, new buildings and belfries missing, or with wrong heights;
- canals and trees on rails and roads.

## 5. Railway, if one goes through

`TRACK`, `SIDINGS`, `CROSSINGS`, `LEVELS` in `src/earthworks.ts` (heights are
read off the terrain on either side), `PLATFORMS` in `src/railway.ts`,
`STATIONS` in `src/train.ts` with the stop id of Trenord, `STANDS` in
`src/board.ts`. The retouching calls `clearTracks(town)`. Times are read live
from the open data of the Region (`src/timetable.ts`): what is planned, with no
delays. Check on the day that the new stop id returns departures.

## 6. Compare, correct, repeat

```sh
node .github/skills/add-town/scripts/shoot.mjs /tmp/game hall,6157,-2645,155
```

Shoot the game from where the photographs were taken and put the two side by
side. For each place ask: would a resident recognise it? What is the first
difference they would name? Fix that, shoot again. Two rounds at least for the
main square and whatever the user named. Then walk there: into the square, to
each door, onto the platform and the train.

## 7. Performance is a requirement

Compare with the published game, on the same machine (`URL=… shoot.mjs`):

- 60 fps everywhere; if even an empty field drops to 30, it is the machine
  saving energy, so measure again;
- under 600 draw calls and about 4.2 million triangles on arrival in a square;
- loading time within 10% of before;
- merge into the layers given by `at`; no material, light or texture per
  building, nothing per frame.

## 8. Test and publish

- Update the totals in `tests/town.test.ts` (area, roundabouts) after checking
  that the new ones are real. Add one test on places that can be reached and
  landmarks that exist, not one per building.
- Never `deepEqual` whole terrains or towns: on failure the report takes
  gigabytes and the process is killed without a message.
- `npx tsc --noEmit`, `npm run lint`, `npm test`, `npx playwright test`; read
  the results before deploying, never chain the two.
- README: sources, files, what is estimated.
- Commit `public/data/<town>.json`, `scenery.json` and `ditches.json` too.
- After `npm run deploy`, open the live game in the new town.
