import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import osmtogeojson from "osmtogeojson";
import clipping from "polygon-clipping";
import { project, clipLine, inBoundary, signedArea } from "../src/geo.ts";
import { regional } from "./regional.mjs";

const target = new URL("../public/data/", import.meta.url);
await mkdir(target, { recursive: true });
const boundaryUrl =
  "https://www.openstreetmap.org/api/0.6/relation/44490/full.json";
const mapUrl =
  "https://www.openstreetmap.org/api/0.6/map.json?bbox=10.2618,45.2240,10.3621,45.2879";

async function acquire(name, url) {
  const path = new URL(name, target);
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const response = await fetch(url, {
    signal: AbortSignal.timeout(120_000),
    headers: { "User-Agent": "GambaraSimulator/0.1 (local prototype)" },
  });
  if (!response.ok) throw new Error(`OSM ${response.status}: ${url}`);
  const data = await response.json();
  if (!data.elements?.length) throw new Error("Empty OSM response");
  // Keep geometry and tags, not contributor identity fields.
  for (const element of data.elements)
    for (const key of ["user", "uid", "changeset"]) delete element[key];
  await writeFile(path, JSON.stringify(data));
  return data;
}

const boundaryRaw = await acquire("boundary.osm.json", boundaryUrl);
const raw = await acquire("map.osm.json", mapUrl);
const acquiredAt = (
  await stat(new URL("map.osm.json", target))
).mtime.toISOString();
const boundaryFeature = osmtogeojson(boundaryRaw).features.find(
  (f) => f.id === "relation/44490",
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
const points = boundary.flat(2);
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
const survey = await regional(boundary, features, bounds);
for (const f of survey.features) delete f.box;
const world = {
  boundary,
  bounds,
  areaKm2,
  ...survey,
  places: uniquePlaces,
  metadata: {
    fetchedAt: acquiredAt,
    osmTimestamp: raw.osm3s?.timestamp_osm_base || "",
    relation: 44490,
    source: `${boundaryUrl} ; ${mapUrl}`,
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
await writeFile(new URL("world.json", target), JSON.stringify(world));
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
