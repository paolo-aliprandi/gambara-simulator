import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import osmtogeojson from "osmtogeojson";
import clipping from "polygon-clipping";
import { project, clipLine, inBoundary, signedArea } from "../src/geo.ts";
import { fileOf, TOWN_LIST } from "../src/town-list.ts";
import { regional } from "./regional.mjs";
import { joinRoads } from "./join-roads.ts";
import { lighten } from "./lighten.ts";
import { pack, unpack } from "../src/pack.ts";

const target = new URL("../public/data/", import.meta.url);
await mkdir(target, { recursive: true });
const readData = async (name) =>
  JSON.parse(await readFile(new URL(name, target), "utf8"));
/** The ground of the towns that others were joined to since. */
const terrainOf = (id) =>
  new URL(`../data/terrain-${id}.json`, import.meta.url);
const id = process.argv[2] ?? "gambara";
const place = TOWN_LIST.findIndex((t) => t.id === id);
if (place < 0)
  throw new Error(`Choose one of: ${TOWN_LIST.map((t) => t.id).join(", ")}`);
const suffix = place ? `-${id}` : "";
const town = { ...TOWN_LIST[place], folder: `dbgt${suffix}` };
if (place) {
  // The last one was joined to those before it.
  const towns = await Promise.all(
    TOWN_LIST.slice(0, place).map(async (t) =>
      unpack(await readData(`${fileOf(t.id)}.json`)),
    ),
  );
  const before = towns.at(-1);
  town.neighbour = {
    ...before,
    terrain:
      before.terrain ??
      JSON.parse(await readFile(terrainOf(TOWN_LIST[place - 1].id), "utf8")),
    features: towns.flatMap((t) => t.features),
  };
}
// Those of the first two towns are published too.
const originals = place < 2 ? target : new URL("../data/", import.meta.url);
const { relation } = town;
const boundaryUrl = `https://www.openstreetmap.org/api/0.6/relation/${relation}/full.json`;
const mapUrl = (bbox) =>
  `https://www.openstreetmap.org/api/0.6/map.json?bbox=${bbox}`;
/** The halves of a map that OpenStreetMap finds too large. */
const halves = (url) => {
  const [west, south, east, north] = url.split("bbox=")[1].split(",");
  const half = (Number(west) + Number(east)) / 2;
  return [
    mapUrl([west, south, half, north]),
    mapUrl([half, south, east, north]),
  ];
};
const mapUrls = Array.from({ length: town.parts ?? 1 }, (_, i) => {
  const [west, south, east, north] = town.bbox;
  const at = (k) => west + ((east - west) * k) / (town.parts ?? 1);
  return mapUrl([at(i), south, at(i + 1), north]);
});

async function acquire(name, urls) {
  const path = new URL(name, originals);
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  let data;
  const elements = new Map();
  const queue = [...urls];
  for (const url of queue) {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(120_000),
      headers: { "User-Agent": "GambaraSimulator/0.1 (local prototype)" },
    });
    if (response.status === 400 && url.includes("bbox=") && queue.length < 16) {
      queue.push(...halves(url));
      continue;
    }
    if (!response.ok) throw new Error(`OSM ${response.status}: ${url}`);
    data = await response.json();
    if (!data.elements?.length) throw new Error("Empty OSM response");
    for (const e of data.elements) elements.set(`${e.type}/${e.id}`, e);
  }
  data.elements = [...elements.values()];
  // Keep geometry and tags, not contributor identity fields.
  for (const element of data.elements)
    for (const key of ["user", "uid", "changeset"]) delete element[key];
  await writeFile(path, JSON.stringify(data));
  return data;
}

const boundaryRaw = await acquire(`boundary${suffix}.osm.json`, [boundaryUrl]);
const boundaryFeature = osmtogeojson(boundaryRaw).features.find(
  (f) => f.id === `relation/${relation}`,
);
if (
  !boundaryFeature ||
  !["Polygon", "MultiPolygon"].includes(boundaryFeature.geometry.type)
)
  throw new Error("Missing municipal polygon");
if (boundaryFeature.properties?.name?.toLowerCase() !== town.name.toLowerCase())
  throw new Error("Municipal boundary does not match the requested town");
const raw = await acquire(`map${suffix}.osm.json`, mapUrls);
const acquiredAt = (
  await stat(new URL(`map${suffix}.osm.json`, originals))
).mtime.toISOString();
const projectPolygon = (polygon) =>
  polygon.map((ring) => ring.map(([lon, lat]) => project(lon, lat)));
const toPolygons = (g) =>
  (g.type === "Polygon" ? [g.coordinates] : g.coordinates).map(projectPolygon);
const boundary = toPolygons(boundaryFeature.geometry);
/** The playable area: with its neighbour, a town has no border between them. */
const playable = town.neighbour
  ? clipping.union(boundary, town.neighbour.boundary)
  : boundary;
const points = playable.flat(2);
const bounds = [
  Math.min(...points.map((p) => p[0])),
  Math.min(...points.map((p) => p[1])),
  Math.max(...points.map((p) => p[0])),
  Math.max(...points.map((p) => p[1])),
];
const areaKm2 =
  boundary.reduce(
    (sum, polygon) =>
      sum +
      Math.abs(signedArea(polygon[0])) -
      polygon.slice(1).reduce((a, r) => a + Math.abs(signedArea(r)), 0),
    0,
  ) / 1e6;
const features = [],
  places = [];
for (const f of osmtogeojson(raw, { flatProperties: true }).features) {
  const tags = Object.fromEntries(
    Object.entries(f.properties ?? {}).filter(
      ([key, value]) =>
        typeof value === "string" &&
        !["user", "uid", "timestamp", "changeset", "version", "id"].includes(
          key,
        ),
    ),
  );
  const g = f.geometry;
  if (g.type === "Point" && tags.name) {
    const point = project(...g.coordinates);
    if (
      inBoundary(point, boundary) &&
      (tags.place || tags.amenity || tags.shop || tags.tourism)
    )
      places.push({
        name: tags.name,
        point,
        type: tags.place || tags.amenity || tags.shop || tags.tourism,
      });
    continue;
  }
  const kind =
    tags.building && tags.building !== "no"
      ? "building"
      : tags.highway && !["proposed", "construction"].includes(tags.highway)
        ? "road"
        : tags.natural === "water" || tags.water || tags.landuse === "reservoir"
          ? "water"
          : tags.waterway
            ? "waterway"
            : tags.landuse ||
                ["wood", "scrub", "wetland", "grassland"].includes(
                  tags.natural,
                ) ||
                ["park", "pitch", "garden"].includes(tags.leisure)
              ? "land"
              : null;
  if (!kind) continue;
  if (g.type === "Polygon" || g.type === "MultiPolygon") {
    const polygons = clipping.intersection(toPolygons(g), boundary);
    if (!polygons.length) continue;
    if (kind === "road") {
      features.push({
        id: String(f.id),
        kind: "land",
        tags: { ...tags, landuse: "road_area" },
        polygons,
      });
    } else features.push({ id: String(f.id), kind, tags, polygons });
    if (
      tags.name &&
      (tags.amenity || tags.shop || tags.place || tags.tourism)
    ) {
      const ring = polygons[0][0];
      const point = [
        ring.reduce((s, p) => s + p[0], 0) / ring.length,
        ring.reduce((s, p) => s + p[1], 0) / ring.length,
      ];
      if (inBoundary(point, boundary))
        places.push({
          name: tags.name,
          point,
          type: tags.amenity || tags.shop || tags.place || tags.tourism,
        });
    }
  } else if (g.type === "LineString" || g.type === "MultiLineString") {
    const lines = (
      g.type === "LineString" ? [g.coordinates] : g.coordinates
    ).flatMap((line) =>
      clipLine(
        line.map(([lon, lat]) => project(lon, lat)),
        boundary,
      ),
    );
    if (lines.length && ["road", "waterway"].includes(kind))
      features.push({ id: String(f.id), kind, tags, lines });
  }
}
if (
  !features.some((f) => f.kind === "building") ||
  !features.some((f) => f.kind === "road")
)
  throw new Error("Incomplete map: no roads or buildings");
const uniquePlaces = [...new Map(places.map((p) => [p.name, p])).values()].sort(
  (a, b) => a.name.localeCompare(b.name, "it"),
);
const survey = await regional(boundary, features, bounds, town);
if (
  !survey.features.some((f) => f.kind === "building") ||
  !survey.features.some((f) => f.kind === "surface")
)
  throw new Error("Incomplete regional survey: no buildings or road surfaces");
if (town.neighbour)
  joinRoads(
    survey.features,
    town.neighbour.features,
    town.neighbour.boundary,
    town.prefix,
  );
for (const f of survey.features) delete f.box;
lighten(survey.features);
const world = {
  boundary: playable,
  bounds,
  areaKm2,
  ...survey,
  places: uniquePlaces,
  metadata: {
    fetchedAt: acquiredAt,
    osmTimestamp: raw.osm3s?.timestamp_osm_base || "",
    relation,
    source: [boundaryUrl, ...mapUrls].join(" ; "),
    attribution: "© OpenStreetMap contributors",
    license: "https://opendatacommons.org/licenses/odbl/1-0/",
    regional: {
      attribution:
        "Regione Lombardia, Database Topografico e Ortofoto AGEA 2024",
      license: "https://creativecommons.org/licenses/by/4.0/",
      changes: "ritagliati, semplificati e convertiti in modelli 3D",
    },
    counts: Object.fromEntries(
      Map.groupBy(survey.features, (f) => f.kind)
        .entries()
        .map(([kind, list]) => [kind, list.length]),
    ),
  },
};
// The game takes the ground from the last town, which has that of all the
// others too; Gambara keeps its own for the tests that load it alone.
if (place && place < TOWN_LIST.length - 1) {
  await writeFile(terrainOf(id), JSON.stringify(world.terrain));
  delete world.terrain;
}
if (place > 1) {
  const name = `${fileOf(TOWN_LIST[place - 1].id)}.json`;
  const before = await readData(name);
  if (before.terrain) {
    await writeFile(
      terrainOf(TOWN_LIST[place - 1].id),
      JSON.stringify(before.terrain),
    );
    delete before.terrain;
    await writeFile(new URL(name, target), JSON.stringify(before));
  }
}
await writeFile(
  new URL(`${fileOf(id)}.json`, target),
  JSON.stringify(pack(world)),
);
console.log(
  JSON.stringify(
    {
      areaKm2,
      bounds,
      places: uniquePlaces.map((p) => p.name),
      ...world.metadata.counts,
    },
    null,
    2,
  ),
);
