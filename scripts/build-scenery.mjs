import { readFile, writeFile } from "node:fs/promises";
import osmtogeojson from "osmtogeojson";
import clipping from "polygon-clipping";
import {
  clipLine,
  inBoundary,
  nearestOnLine,
  project,
  signedArea,
} from "../src/geo.ts";
import { RoadGraph, pathLength } from "../src/roads.ts";
import { regional } from "./regional.mjs";
import { unpack } from "../src/pack.ts";
import { joinRoads } from "./join-roads.ts";
import { fileOf, TOWN_LIST } from "../src/town-list.ts";
import { roundabouts } from "../src/roundabouts.ts";

const load = async (path) =>
  JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
const cached = async (suffix) => {
  try {
    return await load(`../public/data/map${suffix}.osm.json`);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return load(`../data/map${suffix}.osm.json`);
  }
};
const previous = await load(
  `../public/data/${fileOf(TOWN_LIST.at(-1).id)}.json`,
);
const asola = unpack(await load("../public/data/asola.json"));
const raw = await cached("-asola");
const roads = osmtogeojson(raw, { flatProperties: true }).features.flatMap(
  (f) =>
    f.geometry.type === "LineString" && f.properties?.highway
      ? [
          {
            id: String(f.id),
            kind: "road",
            tags: f.properties,
            lines: [
              f.geometry.coordinates.map(([lon, lat]) => project(lon, lat)),
            ],
          },
        ]
      : [],
);
// The surveyed tower is just outside Asola, in Cascina Casotto, Casalmoro.
const tower = [9294.3, 170.4];
const anchor = asola.features
  .filter((f) => f.kind === "road" && f.tags.highway === "primary")
  .flatMap((f) => (f.lines ?? []).map((line) => nearestOnLine(tower, line)))
  .sort((a, b) => a.distance - b.distance)[0].point;
const route = new RoadGraph(roads).route([9290, 184], anchor);
if (route.length < 3 || pathLength(route) > 5000)
  throw new Error("Missing surveyed access to Torre Mangeri");
const square = ([x, z], r) => [
  [
    [
      [x - r, z - r],
      [x + r, z - r],
      [x + r, z + r],
      [x - r, z + r],
      [x - r, z - r],
    ],
  ],
];
let corridor = square(tower, 90);
for (let i = 1; i < route.length; i++) {
  const [a, b] = [route[i - 1], route[i]];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (length < 0.01) continue;
  const x = (-(b[1] - a[1]) / length) * 30,
    z = ((b[0] - a[0]) / length) * 30;
  corridor = clipping.union(
    corridor,
    [
      [
        [
          [a[0] - x, a[1] - z],
          [b[0] - x, b[1] - z],
          [b[0] + x, b[1] + z],
          [a[0] + x, a[1] + z],
          [a[0] - x, a[1] - z],
        ],
      ],
    ],
    square(b, 30),
  );
}
// A route may use only one arc; do not cut away the other side of its island.
for (const round of roundabouts(roads))
  if (route.some((p) => round.distance(p) < round.reach + 35))
    corridor = clipping.union(corridor, square(round.centre, round.reach + 25));
const extension = clipping.difference(corridor, previous.boundary);
const bounds = [
  Math.min(...extension.flat(2).map((p) => p[0])),
  Math.min(...extension.flat(2).map((p) => p[1])),
  Math.max(...extension.flat(2).map((p) => p[0])),
  Math.max(...extension.flat(2).map((p) => p[1])),
];
const clipped = roads.flatMap((f) => {
  const lines = f.lines.flatMap((line) => clipLine(line, extension));
  return lines.length ? [{ ...f, lines }] : [];
});
const survey = await regional(extension, clipped, bounds, {
  bbox: [10.3547, 45.169, 10.5053, 45.2741],
  folder: "dbgt-asola",
  prefix: "sc-",
});
for (const f of survey.features) delete f.box;
joinRoads(survey.features, asola.features, asola.boundary, "sc-");
const towerFeature = survey.features.find(
  (f) =>
    f.kind === "building" &&
    f.polygons?.some(
      (p) =>
        nearestOnLine(tower, p[0]).distance < 8 &&
        parseFloat(f.tags.height) > 12,
    ),
);
if (!towerFeature)
  throw new Error("Torre Mangeri is missing from the regional survey");
towerFeature.tags = {
  ...towerFeature.tags,
  name: "Torre Mangeri",
  building: "tower",
};
const boundary = clipping.union(previous.boundary, extension);
const roadside = new Map();
for (const { id } of TOWN_LIST) {
  const suffix = id === "gambara" ? "" : `-${id}`;
  const map = suffix === "-asola" ? raw : await cached(suffix);
  for (const e of map.elements) {
    if (e.type !== "node" || !e.tags) continue;
    const kind = { speed_camera: "camera", stop: "stop", give_way: "give_way" }[
      e.tags.highway
    ];
    if (!kind) continue;
    const point = project(e.lon, e.lat);
    if (!inBoundary(point, boundary)) continue;
    const limit = Number.parseInt(e.tags.maxspeed);
    roadside.set(e.id, {
      point,
      kind,
      ...(limit > 0 && limit < 140 ? { limit } : {}),
    });
  }
}
await writeFile(
  new URL("../public/data/scenery.json", import.meta.url),
  JSON.stringify({
    boundary,
    areaKm2:
      extension.reduce(
        (sum, p) =>
          sum +
          Math.abs(signedArea(p[0])) -
          p.slice(1).reduce((s, r) => s + Math.abs(signedArea(r)), 0),
        0,
      ) / 1e6,
    features: survey.features,
    trees: survey.trees,
    lamps: survey.lamps,
    pylons: survey.pylons,
    places: [
      {
        name: "Torre Mangeri",
        point: [9290, 184],
        type: "monument",
        group: "Campagna verso Casalmoro",
      },
    ],
    roadside: [...roadside.values()],
    sources: [
      "https://it.wikipedia.org/wiki/Torre_Mangeri",
      "OpenStreetMap, ODbL 1.0; Regione Lombardia DBGT e Ortofoto 2024, CC BY 4.0",
    ],
  }),
);
console.log(
  `Torre Mangeri: ${survey.features.length} elementi rilevati, ${(pathLength(route) / 1000).toFixed(1)} km di accesso OSM`,
);
