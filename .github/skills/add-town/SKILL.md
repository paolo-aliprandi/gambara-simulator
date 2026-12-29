---
name: add-town
description: Add a neighbouring town to the Gambara simulator, from the data import to modelled landmarks, railway and tests. Use when asked to add, extend or characterise a town ("aggiungi Remedello", "manca il palazzetto a Gottolengo", "add a village").
---

# Add a town

A town is done when both are true:

- **the gates pass**: `npm run town:check -- <town>`, `npx tsc --noEmit`,
  `npm run lint`, `npm test` and `npx playwright test`, which includes the
  limits on speed;
- **it can be recognised** by someone who lives there. No command can tell:
  look at the pictures (section 6).

Imported houses are the first third of the work. The latest complete example
is Remedello: `src/remedello.ts`, `src/remedello-square.ts`,
`src/remedello-sites.ts`. Read those first.

Never get past a gate by loosening it: no raised limit, no deleted test, no
finding declared reviewed without having looked. If one cannot be passed, stop
and tell the user which and why.

Coordinates are metres from the centre of Gambara: x east, z **south** (north
is negative). `project(lon, lat)` in `src/geo.ts` converts them.

## 1. Find the town and its places

1. Look up the OSM relation of the municipality (admin_level 8). Names repeat
   (Gottolengo was once confused with a town in the Veneto); `town:new`
   refuses a town that does not border the map.
2. List what has to be there, before modelling anything:
   - what the user named, word for word;
   - OSM: town hall, churches, squares, monuments, schools, stations, post
     office, pharmacy, bank, bars, shops, sports, cemetery, water tower;
   - the survey: buildings over 16 m that are not churches. In Remedello a
     "house" of 28 m turned out to be the civic tower.
3. Keep the list as todos, with one line each on how it looks and its source.

## 2. Import

```sh
npm run town:new -- <relation>
```

It downloads the town, lists it in `src/town-list.ts` and `src/town-code.ts`,
creates `src/<town>.ts` (names, places, heights, buildings made by hand) and
`src/<town>-sites.ts` (the landmarks), rebuilds what is shared and prints what
is left to do. Every other file reads those two lists, so there is nothing else
to wire, except:

- `src/places.ts`, `MODELLED`: shops whose front is drawn by hand;
- `src/bus.ts`, `src/stops.ts`, `src/shops.ts`: stops and known shops;
- the attribution in `README.md`.

Import one town at a time (`npx tsx scripts/import-osm.mjs <town>`): importing
the others again would change ids that the code relies on. After an import or
a change to the retouching run `npm run scenery && npm run ditches`, in this
order.

### Work through the check

```sh
npm run town:check -- <town>
```

| Line             | What to do                                                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `plain`          | fill `PLACES` and `HANDMADE`: sections 3 and 4                                                                                       |
| `name`           | rename it in `NAMES` with the town in it: names are unique over the whole map                                                        |
| `missing`        | add it to `PLACES`, with a point outdoors                                                                                            |
| `place`          | move the point to the door, on ground where one can stand                                                                            |
| `blocked`        | something solid in a street: open or remove it in the retouching                                                                     |
| `rails`          | the same, on the railway                                                                                                             |
| `grass`, to fix  | run `npm run ditches`, which paves it                                                                                                |
| `grass`, to look | look at the orthophoto. Asphalt there: add the id to `scripts/road-holes.json` and run `npm run ditches`. An island there: review it |
| `tall`           | compare its shadow on the orthophoto with the neighbours'. A tower: model it. A wrong height: `HEIGHTS`                              |
| `handmade`       | the id is gone after an import: find the new one                                                                                     |

What turns out to be right goes in `scripts/town-reviewed.json`, with what you
saw: `{ "<town>": { "tall:is-v205": "The bell tower." } }`. The reason has to
be true and checked in a picture. Do not invent names that no source gives.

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
- Text goes through `signs.add`; there is room for 256 on the whole map, and
  the speed test fails when one is left out.
- Give each place in `PLACES` a point outdoors where one can stand.
- Give solid things an obstacle, and leave doors, gates and paths open.

The check does not see everything. Look also for:

- walls across gates and paths, or half open into the road;
- edges of platforms and kerbs surveyed as walls;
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

Shoot the game from where the photographs were taken, with the same names, and
put the two side by side: `compare.py /tmp/sv /tmp/game /tmp/both.png`.
For each place ask: would a resident recognise it? What is the first
difference they would name? Fix that, shoot again. Two rounds at least for the
main square and whatever the user named. Then walk there: into the square, to
each door, onto the platform and the train.

## 7. Performance is a requirement

```sh
npm run test:speed
```

It visits every town, on a phone and on a desktop, and fails above the limits
at the top of `tests/browser/speed.spec.ts`: memory, draw calls, triangles,
downloads, lettering, and loading against the published game (so it needs the
network, and has to run before the deploy). A plain town costs about 300,000 triangles
everywhere on the map, 25 MB of memory and 2.4 MB of download.

Above a limit, make the town lighter: merge into the layers given by `at`; no
material, light or texture per building; nothing per frame; less detail where
nobody goes. If that is not enough, the way things far away are drawn has to
change: that is work of its own, to agree with the user.

It does not measure frames per second, which depend on the machine: `shoot.mjs`
prints them, and they should be 60. If even an empty field drops to 30, it is
the machine saving energy, so measure again.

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
