# Add a town: details

Open the section you need; the order of work is in `SKILL.md`.

## Import

The import touches everything that reads the two lists of towns. By hand stay:

- `src/places.ts`, `MODELLED`: shops whose front is drawn by hand;
- `src/bus.ts`, `src/stops.ts`, `src/shops.ts`: stops and known shops;
- the attribution in `README.md`.

Import one town at a time (`npx tsx scripts/import-osm.mjs <town>`): importing
the others again would change ids that the code relies on. After an import or
a change to the retouching run `npm run scenery && npm run ditches`, in this
order.

## Lines of the check

| Line             | What to do                                                                                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `plain`          | fill `PLACES` and `HANDMADE`: step 3 of the skill                                                                                                                        |
| `name`           | rename it in `NAMES` with the town in it: names are unique over the whole map                                                                                            |
| `missing`        | add it to `PLACES`, with a point outdoors. Without a name on OSM, look for its sign in Street View; if there is none, say what it is and where: "Distributore, Via Roma" |
| `service`        | none of that kind on the map: step 4 of the skill. Add it, or review it with where you looked and found none                                                             |
| `place`          | move the point to the door, on ground where one can stand: from the nearest street, which the check gives, towards the building                                          |
| `blocked`        | something solid in a street: open or remove it in the retouching                                                                                                         |
| `rails`          | the same, on the railway                                                                                                                                                 |
| `grass`, to fix  | run `npm run ditches`, which paves it                                                                                                                                    |
| `grass`, to look | look at the orthophoto. Asphalt there: add the id to `scripts/road-holes.json` and run `npm run ditches`. An island there: review it                                     |
| `tall`           | compare its shadow on the orthophoto with the neighbours'. A tower: model it. A wrong height: `HEIGHTS`                                                                  |
| `handmade`       | the id is gone after an import: find the new one                                                                                                                         |
| `unseen`         | run `town:look` on it, open the image, save the note with `--saw` (step 3 of the skill). "Made up" or "repeats": throw the note away and look again                      |
| `generic`        | a service on a plain house: step 4 of the skill                                                                                                                          |

## Pictures from another point

`npm run town:look` chooses the points itself. To choose them, use the scripts
beside this file, with `npm run dev` running in the background; heading 0 is
north, 90 east.

```sh
python3 .github/skills/add-town/scripts/ortho.py remedello /tmp/o.png 6150,-2635,50
npx tsx .github/skills/add-town/scripts/street-view.mjs /tmp/sv hall,6172,-2640,200
node .github/skills/add-town/scripts/shoot.mjs /tmp/game hall,6157,-2645,155
python3 .github/skills/add-town/scripts/compare.py /tmp/sv /tmp/game /tmp/both.png
```

- The orthophoto (2024) is to be trusted over older photographs. The date of
  Street View is in the corner.
- Where the car never went, search Wikimedia Commons and the sites of the
  municipality, the parish or the school.
- Images are for looking only. Never commit or ship them, nor their textures.

## Modelling

- The building is on the map already: dress its walls, never put a new box
  where it stands or at the point of its place, which is in the street.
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

### Recipe

Every call you need for a front; do not go looking for others. The names in
capitals are blanks: `tsc` refuses them until each has what your note says.
Keep the arguments of the function as they are. The colour of the walls goes in
`HANDMADE`: `"xx-v1": { wall: "#…", windows: "none" }`. Near enough, to correct
on the second look: salmon `#dd9a86`, pink `#e3b5a4`, ochre `#d9a441`, yellow
`#ead08a`, cream `#efe3c8`, grey `#b9b6ae`, brick `#a5563f`, brown `#5a3d2b`,
dark green `#2f6b47`, white `#f2f0e8`, glass `#3b474e`.

```ts
import { arched } from "./gottolengo-square";
import { cashMachine, postMarks } from "./postal"; // bank, post office
import { dress, pane, Site } from "./site";
import { pharmacyCross } from "./street";
import type { Works } from "./town-code";

function chemist({ data, at, nav, signs }: Works) {
  const site = new Site(data, at, "xx-v1"); // id and wall from town:look
  const w = site.wall(WALL_WITH_THE_DOOR),
    L = w.length, // t goes from 0, at the right of who looks, to L
    door = L * DOOR_FROM_THE_RIGHT; // 0.5 in the middle
  // The other sides: windows at regular distance, y above the ground.
  dress(site, nav, {
    pitch: 3.4,
    rows: [{ y: 4.6, w: 1, h: 1.6, pane: { frame: "#fff", leaves: SHUTTERS } }],
    except: [WALL_WITH_THE_DOOR],
  });
  // The front, piece by piece: [t, y, width, height].
  for (const t of WINDOWS_OF_THE_FRONT)
    pane(w, [t, 4.6, 1, 1.6], { frame: "#fff", leaves: SHUTTERS });
  w.slab([0, L, 0, 0.8], 0.06, PLINTH); // plinth: [t0, t1, y0, y1], out
  arched(w, [door, 0, 1.9, 3.1], 0.08, FRAME); // frame of an arched door
  arched(w, [door, 0, 1.5, 2.9], 0.11, "#3b474e"); // its glass, further out
  // Text, wall, t, y, width, floor, colour of the board, out, height, ink.
  signs.add(
    TEXT_ON_THE_SIGN,
    w,
    door,
    3.3,
    3,
    site.floor,
    SIGN_BOARD,
    0.1,
    0.5,
    SIGN_LETTERS,
  );
  pharmacyCross(w, door + 2, 3); // only a pharmacy
}
```

Walls and roof get their colour in `HANDMADE`, in `src/<town>.ts`:
`"xx-v1": { wall: "#dd9a86", roof: "#a5694a", windows: "none" }`. Never paint a
wall with a `slab`: it hides the windows. No `y` above the height printed by
`town:look`; a storey is about 3 m. What is further `out` covers the rest. If an
automatic sign shows too, add the name to `MODELLED` in `src/places.ts`.

The check does not see everything. Look also for:

- walls across gates and paths, or half open into the road;
- edges of platforms and kerbs surveyed as walls;
- monuments, new buildings and belfries missing, or with wrong heights;
- canals and trees on rails and roads.

## Railway, if one goes through

`TRACK`, `SIDINGS`, `CROSSINGS`, `LEVELS` in `src/earthworks.ts` (heights are
read off the terrain on either side), `PLATFORMS` in `src/railway.ts`,
`STATIONS` in `src/train.ts` with the stop id of Trenord, `STANDS` in
`src/board.ts`. The retouching calls `clearTracks(town)`. Times are read live
from the open data of the Region (`src/timetable.ts`): what is planned, with no
delays. Check on the day that the new stop id returns departures.

## Performance is a requirement

```sh
npm run test:speed
```

It visits every town, on a phone and on a desktop, and fails above the limits
at the top of `tests/browser/speed.spec.ts`: memory, draw calls, triangles,
downloads, lettering, and loading against the published game (so it needs the
network, and has to run before the deploy). A plain town costs about 300,000 triangles
everywhere on the map, 25 MB of memory and 2.4 MB of download. Town files are
packed by `src/pack.ts`, which gives features sharing a corner the same array:
never change a point in place. When loading is over the limit, profile it: most
of it is relief looked up along edges.

Above a limit, make the town lighter: merge into the layers given by `at`; no
material, light or texture per building; nothing per frame; less detail where
nobody goes. If that is not enough, the way things far away are drawn has to
change: that is work of its own, to agree with the user.

It does not measure frames per second, which depend on the machine: `shoot.mjs`
prints them, and they should be 60. If even an empty field drops to 30, it is
the machine saving energy, so measure again.

## Test and publish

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
