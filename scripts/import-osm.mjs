import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import osmtogeojson from "osmtogeojson";
import clipping from "polygon-clipping";
import {
  project,
  clipLine,
  inBoundary,
  nearestOnLine,
  signedArea,
} from "../src/geo.ts";
import { regional } from "./regional.mjs";

const target = new URL("../public/data/", import.meta.url);
await mkdir(target, { recursive: true });
const readData = async (name) =>
  JSON.parse(await readFile(new URL(name, target), "utf8"));
const TOWNS = {
  gambara: {
    relation: 44490,
    bbox: [10.2618, 45.224, 10.3621, 45.2879],
    folder: "dbgt",
    suffix: "",
    output: "world.json",
  },
  // Its ids start with "fi-", so that those of Gambara never change.
  fiesse: {
    relation: 44469,
    bbox: [10.3033, 45.2032, 10.3631, 45.2523],
    folder: "dbgt-fiesse",
    suffix: "-fiesse",
    output: "fiesse.json",
    prefix: "fi-",
    neighbours: ["world.json"],
  },
  // Too large for one request, and for the original to be published.
  asola: {
    relation: 44416,
    bbox: [10.3547, 45.169, 10.5053, 45.2741],
    folder: "dbgt-asola",
    suffix: "-asola",
    output: "asola.json",
    prefix: "as-",
    neighbours: ["world.json", "fiesse.json"],
    parts: 2,
    slack: { wild: 0.6, field: 0.6, green: 0.4, wood: 0.6, yard: 0.15 },
    originals: new URL("../data/", import.meta.url),
  },
};
const town = TOWNS[process.argv[2] ?? "gambara"];
if (!town) throw new Error(`Choose one of: ${Object.keys(TOWNS).join(", ")}`);
if (town.neighbours) {
  // The last one was joined to those before it.
  const towns = await Promise.all(town.neighbours.map(readData));
  town.neighbour = {
    ...towns.at(-1),
    features: towns.flatMap((t) => t.features),
  };
}
const originals = town.originals ?? target;
const { relation, suffix } = town;
const boundaryUrl = `https://www.openstreetmap.org/api/0.6/relation/${relation}/full.json`;
const mapUrls = Array.from({ length: town.parts ?? 1 }, (_, i) => {
  const [west, south, east, north] = town.bbox;
  const at = (k) => west + ((east - west) * k) / (town.parts ?? 1);
  return `https://www.openstreetmap.org/api/0.6/map.json?bbox=${[at(i), south, at(i + 1), north]}`;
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
  for (const url of urls) {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(120_000),
      headers: { "User-Agent": "GambaraSimulator/0.1 (local prototype)" },
    });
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
const raw = await acquire(`map${suffix}.osm.json`, mapUrls);
const acquiredAt = (
  await stat(new URL(`map${suffix}.osm.json`, originals))
).mtime.toISOString();
const boundaryFeature = osmtogeojson(boundaryRaw).features.find(
  (f) => f.id === `relation/${relation}`,
);
if (
  !boundaryFeature ||
  !["Polygon", "MultiPolygon"].includes(boundaryFeature.geometry.type)
)
  throw new Error("Missing municipal polygon");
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
      (tags.place || tags.amenity || tags.tourism)
    )
      places.push({
        name: tags.name,
        point,
        type: tags.place || tags.amenity || tags.tourism,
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
    if (tags.name && (tags.amenity || tags.place || tags.tourism)) {
      const ring = polygons[0][0];
      const point = [
        ring.reduce((s, p) => s + p[0], 0) / ring.length,
        ring.reduce((s, p) => s + p[1], 0) / ring.length,
      ];
      if (inBoundary(point, boundary))
        places.push({
          name: tags.name,
          point,
          type: tags.amenity || tags.place || tags.tourism,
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
if (town.neighbour) joinRoads(survey.features, town.neighbour.features);
for (const f of survey.features) delete f.box;
if (town.slack) lighten(survey.features);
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
await writeFile(new URL(town.output, target), JSON.stringify(world));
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

/** Drops the corners that a straight side passes close to anyway. */
function straighten(line, slack) {
  if (line.length < 3) return line;
  const [a, b] = [line[0], line.at(-1)];
  let worst = 0,
    at = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const distance =
      a[0] === b[0] && a[1] === b[1]
        ? Math.hypot(line[i][0] - a[0], line[i][1] - a[1])
        : nearestOnLine(line[i], [a, b]).distance;
    if (distance > worst) [worst, at] = [distance, i];
  }
  if (worst < slack) return [a, b];
  return [
    ...straighten(line.slice(0, at + 1), slack).slice(0, -1),
    ...straighten(line.slice(at), slack),
  ];
}
/** The survey follows every bank within centimetres; nobody would notice. */
function lighten(features) {
  for (const f of features) {
    if (!["land", "water", "surface"].includes(f.kind)) continue;
    const slack = f.kind === "land" ? (town.slack[f.tags.cover] ?? 0.15) : 0.1;
    f.polygons = f.polygons
      .map((polygon) =>
        polygon
          .map((ring) => straighten(ring, slack))
          .filter((ring) => ring.length > 3),
      )
      .filter((polygon) => polygon.length);
  }
}

/**
 * Both towns cut their roads at the border and then moved them onto their own
 * survey: the ends of the same road go back together.
 */
function joinRoads(features, others) {
  const REACH = 8;
  const ends = new Map();
  for (const f of others)
    if (f.kind === "road") {
      const id = f.id.replace(/^[a-z]+-/, "");
      ends.set(id, [
        ...(ends.get(id) ?? []),
        ...f.lines.flatMap((line) => [line[0], line.at(-1)]),
      ]);
    }
  const border = town.neighbour.boundary.flat();
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let joined = 0;
  const moves = new Map();
  for (const f of features) {
    if (f.kind !== "road") continue;
    for (const line of f.lines)
      for (const p of [line[0], line.at(-1)]) {
        if (!border.some((ring) => nearestOnLine(p, ring).distance < REACH))
          continue;
        const near = (ends.get(f.id.slice(town.prefix.length)) ?? [])
          .filter((q) => gap(p, q) < REACH)
          .sort((a, b) => gap(p, a) - gap(p, b))[0];
        if (near) moves.set(p.join(), near);
      }
  }
  for (const f of features)
    if (f.kind === "road")
      f.lines = f.lines.map((line) =>
        line.map((p) => {
          const q = moves.get(p.join());
          if (q) joined++;
          return q ?? p;
        }),
      );
  console.log(`Roads joined across the border: ${joined} ends`);
}
