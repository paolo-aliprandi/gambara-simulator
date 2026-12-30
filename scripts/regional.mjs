// Regione Lombardia open data (CC BY 4.0): the topographic database (DBGT)
// supplies surveyed shapes and heights, the 2024 orthophoto their colours.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import jpeg from "jpeg-js";
import clipping from "polygon-clipping";
import {
  clipLine,
  inBoundary,
  nearestOnLine,
  ORIGIN,
  pointInPolygon,
  pointInRing,
  project,
  signedArea,
} from "../src/geo.ts";
import { RAMPS } from "../src/earthworks.ts";
import { roadWidth } from "../src/roads.ts";
import { TERRACE } from "../src/terrain.ts";

const SERVICE =
  "https://www.cartografia.servizirl.it/arcgis5/rest/services/BaseMap/";
const cache = new URL("../data/", import.meta.url);

const EDIFICATO = "DBGT_Tema0201_Edificato",
  VIABILITA = "DBGT_Strato01_Viabilità_mobilità_e_trasporti",
  IMMOBILI = "DBGT_Strato02_Immobili_Antropizzazioni_No_Edificato",
  VEGETAZIONE = "DBGT_Strato06_Vegetazione";
const LAYERS = {
  volumes: [EDIFICATO, 0, "OBJECTID,UN_VOL_AV,UN_VOL_POR,CEDIUV"],
  buildings: [EDIFICATO, 3, "OBJECTID,CLASSREF"],
  drive: [VIABILITA, 33, "OBJECTID,AC_VEI_FON,AC_VEI_ZON"],
  walk: [VIABILITA, 37, "OBJECTID,AC_PED_FON,AC_PED_ZON"],
  tracks: [VIABILITA, 51, "OBJECTID"],
  fences: [IMMOBILI, 50, "OBJECTID,EL_DIV_TY"],
  poles: [IMMOBILI, 49, "OBJECTID,PALO_IMP"],
  yards: [IMMOBILI, 44, "OBJECTID,AATT_TY"],
  gates: ["DBGT_Strato03_Gestione_viabilità_e_indirizzi", 40, "OBJECTID"],
  water: ["DBGT_Strato04_Idrografia", 34, "OBJECTID"],
  woods: [VEGETAZIONE, 0, "OBJECTID"],
  wild: [VEGETAZIONE, 36, "OBJECTID"],
  crops: [VEGETAZIONE, 39, "OBJECTID"],
  green: [VEGETAZIONE, 41, "OBJECTID"],
  rows: [VEGETAZIONE, 44, "OBJECTID"],
  trees: [VEGETAZIONE, 43, "OBJECTID"],
  heights: ["DBGT_Strato05_Orografia", 32, "OBJECTID,PT_QUO_Q,PT_QUO_SED"],
};

async function cached(name, load) {
  const file = new URL(name, cache);
  try {
    return await readFile(file);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const body = await load();
  await writeFile(file, body);
  return body;
}
async function post(service, layer, parameters) {
  const response = await fetch(
    `${SERVICE}${encodeURIComponent(service)}/MapServer/${layer}/query`,
    {
      method: "POST",
      body: new URLSearchParams({ f: "json", ...parameters }),
      signal: AbortSignal.timeout(120_000),
    },
  );
  const page = await response.json();
  if (!response.ok || page.error)
    throw new Error(`DBGT ${service}/${layer}: ${JSON.stringify(page.error)}`);
  return page.features;
}
async function layer(name, { bbox, folder }) {
  const [service, id, outFields] = LAYERS[name];
  const size = 1000;
  const body = await cached(`${folder}/${name}.json`, async () => {
    const all = [];
    for (let offset = 0; ; offset += size) {
      const page = await post(service, id, {
        where: "1=1",
        geometry: bbox.join(),
        geometryType: "esriGeometryEnvelope",
        inSR: "4326",
        outSR: "4326",
        geometryPrecision: "7",
        orderByFields: "OBJECTID",
        resultOffset: String(offset),
        resultRecordCount: String(size),
        outFields,
      });
      all.push(...page);
      if (page.length < size) return JSON.stringify(all);
    }
  });
  return JSON.parse(body);
}
/** Type and use of each building, joined through its class reference. */
async function buildingKinds(buildings, { folder }) {
  const refs = buildings.map((b) => b.attributes.CLASSREF);
  const body = await cached(`${folder}/kinds.json`, async () => {
    const kinds = {};
    for (let i = 0; i < refs.length; i += 60) {
      const list = `IN ('${refs.slice(i, i + 60).join("','")}')`;
      for (const { attributes: a } of await post(EDIFICATO, 22, {
        where: `CLASSID ${list}`,
        outFields: "CLASSID,EDIFC_TY",
      }))
        (kinds[a.CLASSID] ??= {}).type = a.EDIFC_TY;
      for (const { attributes: a } of await post(EDIFICATO, 24, {
        where: `CLASSREF ${list}`,
        outFields: "CLASSREF,EDIFC_USO",
      }))
        (kinds[a.CLASSREF] ??= {}).use = a.EDIFC_USO;
    }
    return JSON.stringify(kinds);
  });
  return JSON.parse(body);
}

/**
 * Longitudinal profile of the roads, as points with a height. The spots
 * surveyed on the carriageway hold it; in between it runs straight, drifting
 * towards `ground` only where they are far apart.
 */
function roadProfile(spots, roads, ground) {
  const GAP = 8,
    DRIFT = 0.01;
  const nodes = new Map();
  const node = (p) => {
    const key = p.map((v) => v.toFixed(1)).join();
    if (!nodes.has(key)) nodes.set(key, { p, h: ground(p), links: [] });
    return nodes.get(key);
  };
  for (const { tags, lines } of roads) {
    if (/track|path|footway|cycleway|steps/.test(tags.highway)) continue;
    for (const line of lines)
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = Math.max(1, Math.ceil(length / GAP));
        let last = node(a);
        for (let k = 1; k <= n; k++) {
          const next =
            k === n ? node(b) : node(a.map((v, c) => v + ((b[c] - v) * k) / n));
          if (next === last) continue;
          const pull = GAP / Math.max(0.5, length / n);
          last.links.push([next, pull]);
          next.links.push([last, pull]);
          last = next;
        }
      }
  }
  const all = [...nodes.values()];
  for (const n of all) n.ground = n.h;
  const near = new Map();
  const cell = (p) => p.map((v) => Math.floor(v / 10)).join();
  for (const n of all) {
    const key = cell(n.p);
    if (!near.has(key)) near.set(key, []);
    near.get(key).push(n);
  }
  for (const { p, h } of spots) {
    let best = null,
      limit = 7;
    for (const x of [-10, 0, 10])
      for (const z of [-10, 0, 10])
        for (const n of near.get(cell([p[0] + x, p[1] + z])) ?? []) {
          const d = Math.hypot(n.p[0] - p[0], n.p[1] - p[1]);
          if (d < limit) [best, limit] = [n, d];
        }
    if (best) best.h = best.fixed = h;
  }
  for (let pass = 0; pass < 3000; pass++)
    for (const n of all) {
      if (n.fixed !== undefined) continue;
      let sum = n.ground * DRIFT,
        total = DRIFT;
      for (const [m, pull] of n.links) {
        sum += m.h * pull;
        total += pull;
      }
      n.h = sum / total;
    }
  return all;
}

/** Ground heights from the surveyed spots, averaged onto a grid. */
function relief(spots, bounds, roads, boundary, neighbour) {
  const STEP = 20,
    LEVEL = 44,
    REACH = 6;
  const origin = neighbour
    ? neighbour.terrain.origin.map(
        (v, c) =>
          v + Math.min(0, Math.floor((bounds[c] - STEP - v) / STEP)) * STEP,
      )
    : [bounds[0] - STEP, bounds[1] - STEP].map(Math.floor);
  const columns = Math.ceil((bounds[2] + STEP - origin[0]) / STEP) + 1,
    rows = Math.ceil((bounds[3] + STEP - origin[1]) / STEP) + 1;
  // The banks up to the bridges are made by earthworks.ts.
  spots = spots.filter(({ geometry }) => {
    const p = project(geometry.x, geometry.y);
    return !RAMPS.some((line) => nearestOnLine(p, line).distance < 9);
  });
  const bins = new Map();
  for (const { attributes: a, geometry } of spots) {
    // Roofs and bridges are not ground.
    if (!["01", "0101", "0301"].includes(a.PT_QUO_SED)) continue;
    if (!(a.PT_QUO_Q > 25 && a.PT_QUO_Q < 150)) continue;
    const p = project(geometry.x, geometry.y);
    if (pointInRing(p, TERRACE)) continue;
    const key = `${Math.round((p[0] - origin[0]) / STEP)},${Math.round((p[1] - origin[1]) / STEP)}`;
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push([p[0], p[1], a.PT_QUO_Q]);
  }
  const heights = [];
  const unknown = new Set();
  let last = 0;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const at = [origin[0] + i * STEP, origin[1] + j * STEP];
      let near = [];
      for (let r = 0; r <= REACH && near.length < 6; r++)
        for (let x = i - r; x <= i + r; x++)
          for (let y = j - r; y <= j + r; y++)
            if (Math.max(Math.abs(x - i), Math.abs(y - j)) === r)
              near.push(...(bins.get(`${x},${y}`) ?? []));
      let value = last;
      if (near.length) {
        const sorted = near.map((s) => s[2]).sort((a, b) => a - b);
        const median = sorted[sorted.length >> 1];
        near = near.filter((s) => Math.abs(s[2] - median) < 2.5);
        let sum = 0,
          total = 0;
        for (const [x, z, h] of near) {
          const w = 1 / ((x - at[0]) ** 2 + (z - at[1]) ** 2 + 60);
          sum += w * h;
          total += w;
        }
        value = sum / total - LEVEL;
      } else unknown.add(heights.length);
      heights.push((last = value));
    }

  // Streets are level from side to side, however low the gardens behind the
  // houses: every grid point within a cell of a road takes its height.
  const profile = roadProfile(
    spots
      .filter(({ attributes: a }) => a.PT_QUO_SED === "0101")
      .filter(({ attributes: a }) => a.PT_QUO_Q > 25 && a.PT_QUO_Q < 150)
      .map(({ attributes: a, geometry }) => ({
        p: project(geometry.x, geometry.y),
        h: a.PT_QUO_Q - LEVEL,
      })),
    roads,
    (p) => {
      const [i, j] = p.map((v, c) => Math.round((v - origin[c]) / STEP));
      return heights[j * columns + i] ?? 0;
    },
  );
  const levelled = new Map();
  for (const { p, h } of profile) {
    const [u, v] = p.map((value, c) => (value - origin[c]) / STEP);
    for (let i = Math.ceil(u - 1.4); i <= u + 1.4; i++)
      for (let j = Math.ceil(v - 1.4); j <= v + 1.4; j++) {
        if (i < 0 || j < 0 || i >= columns || j >= rows) continue;
        const w = 1 / ((i - u) ** 2 + (j - v) ** 2 + 0.05) ** 2;
        const key = j * columns + i;
        const [sum, total] = levelled.get(key) ?? [0, 0];
        levelled.set(key, [sum + w * h, total + w]);
      }
  }
  for (const [key, [sum, total]] of levelled) {
    const at = [
      origin[0] + (key % columns) * STEP,
      origin[1] + Math.floor(key / columns) * STEP,
    ];
    // The flights of steps are fitted to the ground around the churchyard.
    const church = TERRACE.some(
      (p) => Math.hypot(p[0] - at[0], p[1] - at[1]) < 25,
    );
    if (!church) heights[key] = sum / total;
  }
  if (neighbour) {
    // The neighbour keeps its own ground, on both sides of its border.
    const { terrain } = neighbour;
    let cm = 0;
    terrain.deltas.forEach((delta, i) => {
      cm += delta;
      const [x, z] = [i % terrain.columns, Math.floor(i / terrain.columns)];
      const p = [terrain.origin[0] + x * STEP, terrain.origin[1] + z * STEP];
      if (inBoundary(p, boundary) && !inBoundary(p, neighbour.boundary)) return;
      const u = Math.round((p[0] - origin[0]) / STEP),
        v = Math.round((p[1] - origin[1]) / STEP);
      const key = v * columns + u;
      heights[key] = cm / 100;
      unknown.delete(key);
    });
    // Away from both surveys the plain levels out.
    while (unknown.size) {
      const next = [];
      for (const key of unknown) {
        const x = key % columns;
        const known = [
          x && key - 1,
          x < columns - 1 && key + 1,
          key - columns,
          key + columns,
        ].filter(
          (k) => k !== false && heights[k] !== undefined && !unknown.has(k),
        );
        if (known.length)
          next.push([
            key,
            (known.reduce((sum, k) => sum + heights[k], 0) / known.length) *
              0.95,
          ]);
      }
      if (!next.length) break;
      for (const [key, h] of next) {
        heights[key] = h;
        unknown.delete(key);
      }
    }
  }
  last = 0;
  const deltas = heights.map((h) => {
    const cm = Math.round(h * 100);
    const delta = cm - last;
    last = cm;
    return delta;
  });
  return { origin, step: STEP, columns, level: LEVEL, deltas };
}

/** Orthophoto at about 50 cm per pixel, read back by position in metres. */
async function orthophoto({ bbox }, boundary) {
  const TILE = 1000,
    metres = 111_320,
    k = metres * Math.cos((ORIGIN[1] * Math.PI) / 180);
  // Square degrees per pixel, or the server silently enlarges the extent.
  const WIDE = 2400,
    TALL = Math.round((WIDE * k) / metres);
  const tiles = new Map();
  const [x0, z1] = project(bbox[0], bbox[1]),
    [x1, z0] = project(bbox[2], bbox[3]);
  for (let i = Math.floor(x0 / TILE); i * TILE < x1; i++)
    for (let j = Math.floor(z0 / TILE); j * TILE < z1; j++) {
      const [w, e, n, s] = [i, i + 1, j, j + 1].map((v) => v * TILE);
      const square = [
        [
          [w, n],
          [e, n],
          [e, s],
          [w, s],
        ],
      ];
      if (!clipping.intersection([square], boundary).length) continue;
      const box = [
        ORIGIN[0] + (i * TILE) / k,
        ORIGIN[1] - ((j + 1) * TILE) / metres,
        ORIGIN[0] + ((i + 1) * TILE) / k,
        ORIGIN[1] - (j * TILE) / metres,
      ];
      const body = await cached(`ortho/${i}_${j}.jpg`, async () => {
        const query = new URLSearchParams({
          bbox: box.join(),
          bboxSR: "4326",
          imageSR: "4326",
          size: `${WIDE},${TALL}`,
          format: "jpg",
          f: "image",
        });
        const response = await fetch(
          `${SERVICE}Ortofoto2024/ImageServer/exportImage?${query}`,
          { signal: AbortSignal.timeout(120_000) },
        );
        if (
          !response.ok ||
          !response.headers.get("content-type")?.startsWith("image/jpeg")
        )
          throw new Error(`Orthophoto tile ${i},${j}: ${response.status}`);
        return Buffer.from(await response.arrayBuffer());
      });
      tiles.set(
        `${i},${j}`,
        jpeg.decode(body, { useTArray: true, formatAsRGBA: false }).data,
      );
    }
  const pixel = (x, z) => {
    const i = Math.floor(x / TILE),
      j = Math.floor(z / TILE);
    const data = tiles.get(`${i},${j}`);
    if (!data) return null;
    const column = Math.floor(((x - i * TILE) / TILE) * WIDE),
      row = Math.floor(((z - j * TILE) / TILE) * TALL);
    const o = (row * WIDE + column) * 3;
    return [data[o], data[o + 1], data[o + 2]];
  };
  /** Typical colour of a polygon, ignoring its shaded part. */
  return (polygon) => {
    const [a, b, c, d] = extent(polygon[0]);
    const step = Math.max(0.5, Math.sqrt(((c - a) * (d - b)) / 1500));
    const samples = [];
    for (let x = a + step / 2; x < c; x += step)
      for (let z = b + step / 2; z < d; z += step) {
        const rgb = pointInPolygon([x, z], polygon) && pixel(x, z);
        if (rgb) samples.push(rgb);
      }
    if (!samples.length) return null;
    const light = (p) => p[0] + p[1] + p[2];
    samples.sort((p, q) => light(p) - light(q));
    const lit = samples.slice(Math.floor(samples.length * 0.35));
    const channel = (i) =>
      lit.map((p) => p[i]).sort((p, q) => p - q)[lit.length >> 1];
    return [channel(0), channel(1), channel(2)];
  };
}

const extent = (ring) => {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of ring) {
    if (x < box[0]) box[0] = x;
    if (z < box[1]) box[1] = z;
    if (x > box[2]) box[2] = x;
    if (z > box[3]) box[3] = z;
  }
  return box;
};
/** Grid lookup of polygons by position. */
function indexed(items) {
  const CELL = 50,
    grid = new Map();
  for (const item of items) {
    const [a, b, c, d] = extent(item.polygon[0]);
    for (let x = Math.floor(a / CELL); x <= Math.floor(c / CELL); x++)
      for (let z = Math.floor(b / CELL); z <= Math.floor(d / CELL); z++) {
        const key = `${x},${z}`;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(item);
      }
  }
  return (p) =>
    grid
      .get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`)
      ?.find((item) => pointInPolygon(p, item.polygon));
}
/** ArcGIS lists all rings together: clockwise outlines, then holes. */
function toPolygons(geometry) {
  const outers = [],
    holes = [];
  for (const raw of geometry.rings) {
    const area = signedArea(raw);
    const ring = raw.map(([lon, lat]) => project(lon, lat));
    if (area < 0) outers.push([ring]);
    else holes.push(ring);
  }
  if (!outers.length) return holes.map((ring) => [ring]);
  for (const hole of holes)
    (outers.find(([o]) => pointInPolygon(hole[0], [o])) ?? outers[0]).push(
      hole,
    );
  return outers;
}
const centre = ([ring]) => {
  // A point well inside, also for L-shaped outlines.
  const mean = [0, 1].map(
    (i) => ring.slice(1).reduce((s, p) => s + p[i], 0) / (ring.length - 1),
  );
  if (pointInPolygon(mean, [ring])) return mean;
  const [a, b, c, d] = extent(ring);
  let best = mean,
    depth = 0;
  for (let i = 1; i < 12; i++)
    for (let j = 1; j < 12; j++) {
      const p = [a + ((c - a) * i) / 12, b + ((d - b) * j) / 12];
      if (!pointInPolygon(p, [ring])) continue;
      const distance = nearestOnLine(p, ring).distance;
      if (distance > depth) {
        depth = distance;
        best = p;
      }
    }
  return best;
};
const hex = (rgb) =>
  `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const round = (p) => [
  Math.round(p[0] * 100) / 100,
  Math.round(p[1] * 100) / 100,
];

const KIND = {
  "07": "tower",
  "08": "industrial",
  "09": "farm",
  10: "castle",
  11: "church",
  19: "hall",
};

/**
 * Survey of one municipality. `town` has its bounding box, the folder of its
 * downloads and, after Gambara, the `prefix` of its ids and the `neighbour`
 * whose terrain it extends.
 */
export async function regional(boundary, osm, bounds, town) {
  const { prefix = "", neighbour } = town;
  await mkdir(new URL(`${town.folder}/`, cache), { recursive: true });
  await mkdir(new URL("ortho/", cache), { recursive: true });
  const raw = {};
  for (const name of Object.keys(LAYERS)) raw[name] = await layer(name, town);
  const kinds = await buildingKinds(raw.buildings, town);
  const colour = await orthophoto(town, boundary);

  const inside = (polygon) => polygon[0].every((p) => inBoundary(p, boundary));
  const polygonsOf = (name) =>
    raw[name].flatMap(({ attributes, geometry }) =>
      toPolygons(geometry)
        .flatMap((polygon) =>
          inside(polygon)
            ? [polygon]
            : clipping.intersection([polygon], boundary),
        )
        .filter((polygon) => Math.abs(signedArea(polygon[0])) > 0.5)
        .map((polygon) => ({ attributes, polygon })),
    );
  const pointsOf = (name) =>
    raw[name]
      .map(({ attributes, geometry }) => ({
        attributes,
        point: project(geometry.x, geometry.y),
      }))
      .filter(({ point }) => inBoundary(point, boundary));
  const features = [];
  const add = (id, kind, tags, polygon) =>
    features.push({ id, kind, tags, polygons: [polygon] });

  // Buildings: one feature per surveyed volume.
  const buildingAt = indexed(polygonsOf("buildings"));
  const named = indexed(
    osm
      .filter((f) => f.kind === "building")
      .flatMap((f) => f.polygons.map((polygon) => ({ polygon, f }))),
  );
  const volumes = polygonsOf("volumes").filter(
    ({ attributes: a }) => a.UN_VOL_POR !== "08" && a.UN_VOL_AV > 0,
  );
  const groups = new Map();
  for (const { attributes: a } of volumes)
    groups.set(a.CEDIUV, (groups.get(a.CEDIUV) ?? 0) + 1);
  for (const [i, { attributes: a, polygon }] of volumes.entries()) {
    const at = centre(polygon);
    const ref = buildingAt(at)?.attributes.CLASSREF;
    const { type, use = "" } = kinds[ref] ?? {};
    const twin = named(at)?.f;
    const area = Math.abs(signedArea(polygon[0]));
    let building = ref ? (KIND[type] ?? "house") : "annex";
    if (["church", "chapel"].includes(twin?.tags.building)) building = "church";
    if (building === "house") {
      if (use.startsWith("08")) building = "industrial";
      else if (use.startsWith("09")) building = "farm";
      else if (use === "95" || a.UN_VOL_AV < 3.2 || area < 18)
        building = "annex";
      else if (use.startsWith("03") || use.startsWith("02"))
        building = "public";
    }
    const tags = {
      building,
      height: a.UN_VOL_AV.toFixed(1),
      ...(use && { use }),
      roof: hex(colour(polygon) ?? [150, 110, 90]),
      // Small groups are one house; the large ones are whole town blocks.
      group: groups.get(a.CEDIUV) <= 4 ? a.CEDIUV.slice(-12) : `${prefix}v${i}`,
    };
    if (twin?.tags.name) tags.name = twin.tags.name;
    if (a.UN_VOL_POR !== "01") tags.open = "yes";
    add(`v${i}`, "building", tags, polygon);
  }

  // Paved surfaces.
  const drive = polygonsOf("drive"),
    walk = polygonsOf("walk"),
    tracks = polygonsOf("tracks");
  const DRIVE = {
    "0205": "junction",
    "0206": "junction",
    "0204": "square",
    "04": "parking",
    "0301": "parking",
    "0307": "parking",
    "07": "verge",
    "08": "island",
  };
  for (const [i, { attributes: a, polygon }] of drive.entries())
    add(
      `d${i}`,
      "surface",
      {
        surface:
          a.AC_VEI_FON === "02" ? "gravel" : (DRIVE[a.AC_VEI_ZON] ?? "asphalt"),
      },
      polygon,
    );
  const WALK = { "09": "square", "04": "square", 10: "crossing", "07": "path" };
  for (const [i, { attributes: a, polygon }] of walk.entries())
    add(
      `w${i}`,
      "surface",
      {
        surface:
          a.AC_PED_FON === "02" ? "path" : (WALK[a.AC_PED_ZON] ?? "pavement"),
      },
      polygon,
    );
  for (const [i, { polygon }] of tracks.entries())
    add(`t${i}`, "surface", { surface: "gravel" }, polygon);

  // Ground cover, coloured from the orthophoto.
  for (const [name, cover] of [
    ["crops", "field"],
    ["wild", "wild"],
    ["woods", "wood"],
    ["green", "green"],
    ["yards", "yard"],
  ])
    for (const [i, { polygon }] of polygonsOf(name).entries()) {
      const rgb = colour(polygon);
      if (rgb) add(`${name}${i}`, "land", { cover, color: hex(rgb) }, polygon);
    }
  const water = polygonsOf("water");
  for (const [i, { polygon }] of water.entries())
    add(`h${i}`, "water", {}, polygon);

  const roads = osm.filter((f) => f.kind === "road");
  alignRoads(roads, drive, tracks, boundary);

  // Boundaries of properties, opened where people actually get in.
  const openings = pointsOf("gates").map(({ point }) => ({ point, half: 1.7 }));
  // The cannon's square is open towards Via Fiume.
  if (!neighbour) openings.push({ point: [228.2, 364.95], half: 11.9 });
  const BARRIER = {
    "02": "railing",
    "04": "wire",
    13: "mesh",
    17: "fence",
    18: "fence",
    19: "hedge",
  };
  for (const [i, { attributes: a, geometry }] of raw.fences.entries())
    for (const path of geometry.paths) {
      const lines = clipLine(
        path.map(([lon, lat]) => project(lon, lat)),
        boundary,
      ).flatMap((line) => open(line, openings, roads));
      if (lines.length)
        features.push({
          id: `f${i}`,
          kind: "wall",
          tags: { barrier: BARRIER[a.EL_DIV_TY] ?? "wall" },
          lines,
        });
    }

  const moatTrees = neighbour ? [] : plantMoat(features, water, roads);
  clearRoads(features, roads, boundary);

  const trees = pointsOf("trees").map(({ point }) => point);
  // Olives in front of the church.
  if (!neighbour) trees.push(...moatTrees, [451.4, 12.6], [455.2, 26.2]);
  const lamps = [],
    pylons = [];
  for (const { attributes: a, point } of pointsOf("poles"))
    (a.PALO_IMP === "08" ? lamps : pylons).push(round(point));
  for (const { geometry } of raw.rows)
    for (const path of geometry.paths)
      for (const line of clipLine(
        path.map(([lon, lat]) => project(lon, lat)),
        boundary,
      ))
        for (let i = 1; i < line.length; i++) {
          const [a, b] = [line[i - 1], line[i]];
          const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
          for (let t = 3; t < length; t += 7)
            trees.push([
              a[0] + ((b[0] - a[0]) * t) / length,
              a[1] + ((b[1] - a[1]) * t) / length,
            ]);
        }
  for (const f of features) {
    f.polygons = f.polygons?.map((polygon) =>
      polygon.map((ring) => ring.map(round)),
    );
    f.lines = f.lines?.map((line) => line.map(round));
  }
  // OSM keeps the minor ditches that the regional survey does not cover.
  const nearWater = (p) =>
    water.some(({ polygon }) => nearestOnLine(p, polygon[0]).distance < 5);
  const ditches = osm.filter(
    (f) =>
      f.kind === "waterway" &&
      f.lines &&
      f.lines.flat().filter(nearWater).length < f.lines.flat().length / 2,
  );
  const all = [...features, ...roads, ...ditches];
  for (const f of all) f.id = prefix + f.id;
  return {
    features: all,
    trees: trees.map(round),
    lamps,
    pylons,
    terrain: relief(raw.heights, bounds, roads, boundary, neighbour),
  };
}

/**
 * Greenery of the castle moat as seen from the street: a hedge on the castle
 * bank, and trees between the water and Via Madonna della Neve.
 */
function plantMoat(features, water, roads) {
  const moat = water.find(({ polygon }) =>
    pointInPolygon([690, -121], polygon),
  );
  if (!moat) return [];
  const [ring] = moat.polygon;
  const sign = Math.sign(signedArea(ring));
  const lanes = roads.flatMap((f) => f.lines);
  const byLane = (p) => lanes.some((l) => nearestOnLine(p, l).distance < 8);
  const trees = [],
    hedges = [
      [
        [646, -121.5],
        [646, -115.6],
        [649.2, -115.4],
      ],
    ];
  let last = null,
    count = 0;
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = [ring[i - 1], ring[i]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [dx, dz] = [((b[0] - a[0]) / l) * sign, ((b[1] - a[1]) / l) * sign];
    for (let t = 0.5; t < l; t++) {
      const k = t / l;
      const p = [a[0] + (b[0] - a[0]) * k + dz, a[1] + (b[1] - a[1]) * k - dx];
      if (byLane(p)) {
        if (count++ % 8 === 0) trees.push(p);
      } else if (p[0] > 652 && !pointInPolygon(p, moat.polygon)) {
        if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 4)
          hedges.at(-1).push(p);
        else hedges.push([p]);
        last = p;
      }
    }
  }
  features.push({
    id: "moat-hedge",
    kind: "wall",
    tags: { barrier: "hedge" },
    lines: hedges.filter((line) => line.length > 1),
  });
  // The garden across the lane is hedged too, not walled.
  for (const f of features)
    if (
      f.kind === "wall" &&
      f.lines.some((l) => nearestOnLine([720, -110.7], l).distance < 1.5)
    )
      f.tags.barrier = "hedge";
  return trees;
}

/** Moves OSM centrelines onto the surveyed carriageway and measures it. */
function alignRoads(roads, drive, tracks, boundary) {
  const lanes = indexed([
    ...drive.filter(({ attributes: a }) =>
      ["01", "0101", "0102", "0103", "0105"].includes(a.AC_VEI_ZON),
    ),
    ...tracks,
  ]);
  const STEP = 0.2,
    REACH = 9;
  const measure = (p, n) => {
    const at = (t) => !!lanes([p[0] + n[0] * t, p[1] + n[1] * t]);
    let t = 0;
    while (!at(t)) {
      t = t > 0 ? -t : -t + STEP;
      if (t > 4) return null;
    }
    let low = t,
      high = t;
    while (at(low - STEP) && low > t - REACH) low -= STEP;
    while (at(high + STEP) && high < t + REACH) high += STEP;
    return { shift: (low + high) / 2, width: high - low + STEP };
  };
  const median = (list) => list.sort((a, b) => a - b)[list.length >> 1];
  const moves = new Map();
  const key = (p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
  let measured = 0,
    total = 0;
  for (const f of roads) {
    const usual = roadWidth(f.tags.highway);
    f.widths = f.lines.map((line) => {
      const widths = [];
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        total += length;
        const n = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
        const hits = [];
        const count = Math.max(2, Math.min(40, Math.ceil(length / 3)));
        for (let j = 0; j < count; j++) {
          const t = (j + 0.5) / count;
          const hit = measure(
            [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
            n,
          );
          if (hit && hit.width < usual * 2.2 + 2) hits.push(hit);
        }
        if (hits.length < count * 0.3) {
          widths.push(0);
          continue;
        }
        measured += length;
        widths.push(
          Math.max(2, Math.round(median(hits.map((h) => h.width)) * 10) / 10),
        );
        const shift = median(hits.map((h) => h.shift));
        for (const p of [a, b]) {
          const list = moves.get(key(p)) ?? [];
          list.push([n[0] * shift, n[1] * shift]);
          moves.set(key(p), list);
        }
      }
      return widths;
    });
  }
  const moved = (p) => {
    const list = moves.get(key(p));
    if (!list) return p;
    // Two crossing roads pull in different directions: satisfy both.
    let a = 0,
      b = 0,
      c = 0,
      u = 0,
      v = 0;
    for (const [x, z] of list) {
      const l = Math.hypot(x, z);
      if (l < 0.05) continue;
      const [nx, nz] = [x / l, z / l];
      a += nx * nx;
      b += nx * nz;
      c += nz * nz;
      u += nx * l;
      v += nz * l;
    }
    a += 0.05;
    c += 0.05;
    const d = a * c - b * b;
    const q = [p[0] + (c * u - b * v) / d, p[1] + (a * v - b * u) / d];
    return Math.hypot(q[0] - p[0], q[1] - p[1]) < 5 && inBoundary(q, boundary)
      ? q
      : p;
  };
  for (const f of roads) f.lines = f.lines.map((line) => line.map(moved));
  console.log(
    `Roads aligned to the survey: ${Math.round((measured / total) * 100)}%`,
  );
}

/**
 * Keeps streets drivable where the two sources disagree. Centrelines slide into
 * the free space beside them; what still stands in the way predates the road,
 * like the farm replaced by the Corvione roundabout, and is cut back.
 */
function clearRoads(features, roads, boundary) {
  const RADIUS = 1.3,
    REACH = 4,
    CELL = 20;
  const drivable = roads.filter(
    (f) => !/foot|path|track|pedestrian|steps|cycle/.test(f.tags.highway),
  );
  const obstacles = () => {
    const grid = new Map();
    const put = (points, item) => {
      const [a, b, c, d] = extent(points).map((v, i) =>
        Math.floor((v + (i < 2 ? -RADIUS : RADIUS)) / CELL),
      );
      for (let x = a; x <= c; x++)
        for (let z = b; z <= d; z++) {
          const key = `${x},${z}`;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(item);
        }
    };
    for (const f of features) {
      if (f.kind === "building" && !f.tags.open)
        for (const polygon of f.polygons) put(polygon[0], { polygon });
      if (f.kind === "wall")
        for (const line of f.lines)
          for (let i = 1; i < line.length; i++)
            put([line[i - 1], line[i]], { line: [line[i - 1], line[i]] });
    }
    return (p) =>
      !(
        grid.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`) ?? []
      ).some(({ polygon, line }) =>
        line
          ? nearestOnLine(p, line).distance < RADIUS
          : pointInPolygon(p, polygon) ||
            polygon.some((r) => nearestOnLine(p, r).distance < RADIUS),
      );
  };
  const free = obstacles();
  const sideways = (p, n) => {
    for (let t = 0; t <= REACH; t += 0.25)
      for (const s of t ? [t, -t] : [0]) {
        const q = [p[0] + n[0] * s, p[1] + n[1] * s];
        if (free(q) && inBoundary(q, boundary)) return s;
      }
    return 0;
  };
  // Shared nodes move together, so that junctions stay joined.
  const nodes = new Map();
  const key = (p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
  for (const f of drivable)
    for (const p of f.lines.flat()) {
      if (nodes.has(key(p)) || free(p)) continue;
      let best = null;
      for (let a = 0; a < 16; a++) {
        const n = [Math.cos((a * Math.PI) / 8), Math.sin((a * Math.PI) / 8)];
        const s = sideways(p, n);
        if (s && (!best || Math.abs(s) < Math.abs(best.s))) best = { s, n };
      }
      if (best)
        nodes.set(key(p), [
          p[0] + best.n[0] * best.s,
          p[1] + best.n[1] * best.s,
        ]);
    }
  for (const f of roads)
    f.lines = f.lines.map((line) => line.map((p) => nodes.get(key(p)) ?? p));
  let shifted = 0;
  for (const f of drivable)
    f.lines = f.lines.map((line, l) => {
      const result = [line[0]],
        widths = [];
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const count = Math.ceil(length / 2);
        const n = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
        const at = (j, s) => [
          a[0] + ((b[0] - a[0]) * j) / count + n[0] * s,
          a[1] + ((b[1] - a[1]) * j) / count + n[1] * s,
        ];
        const shifts = Array.from({ length: count + 1 }, (_, j) =>
          j && j < count ? sideways(at(j, 0), n) : 0,
        );
        if (count > 1 && shifts.some(Boolean)) {
          shifted++;
          // Ease in and out instead of jumping sideways.
          for (let j = 1; j < count; j++) {
            let s = shifts[j];
            for (let k = 1; k < count && !s; k++) {
              const ease = Math.max(
                0,
                Math.abs(shifts[k]) - Math.abs(k - j) * 0.5,
              );
              const eased = Math.sign(shifts[k]) * ease;
              if (eased && free(at(j, eased))) s = eased;
            }
            result.push(at(j, s));
            widths.push(f.widths[l][i - 1]);
          }
        }
        result.push(b);
        widths.push(f.widths[l][i - 1]);
      }
      f.widths[l] = widths;
      return result;
    });

  const clear = obstacles();
  const blocked = [];
  for (const f of drivable)
    for (const line of f.lines)
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const count = Math.max(1, Math.ceil(length));
        for (let j = 0; j <= count; j++) {
          const p = [
            a[0] + ((b[0] - a[0]) * j) / count,
            a[1] + ((b[1] - a[1]) * j) / count,
          ];
          if (!clear(p)) blocked.push(p);
        }
      }
  const disc = (p, r) => {
    const ring = Array.from({ length: 8 }, (_, i) => [
      p[0] + Math.cos((i * Math.PI) / 4) * r,
      p[1] + Math.sin((i * Math.PI) / 4) * r,
    ]);
    return [[...ring, ring[0]]];
  };
  let removed = 0,
    trimmed = 0;
  // The survey predates some roundabouts: whatever stood there is gone.
  for (const road of roads) {
    if (road.tags.junction !== "roundabout") continue;
    const ring = road.lines.flat();
    if (road.lines.length !== 1 || ring.length < 6) continue;
    const within = (p) => pointInRing(p, ring);
    for (let i = features.length - 1; i >= 0; i--) {
      const f = features[i];
      if (f.kind === "building" && f.polygons.some((q) => within(centre(q)))) {
        features.splice(i, 1);
        removed++;
      } else if (f.kind === "wall") {
        f.lines = f.lines.filter((l) => !l.some(within));
        if (!f.lines.length) features.splice(i, 1);
      }
    }
  }
  for (let i = features.length - 1; i >= 0; i--) {
    const f = features[i];
    if (f.kind === "wall") {
      const gaps = blocked
        .filter((p) => f.lines.some((l) => nearestOnLine(p, l).distance < 3))
        .map((point) => ({ point, half: 2.2 }));
      if (gaps.length) f.lines = f.lines.flatMap((l) => cut(l, gaps, RADIUS));
      if (!f.lines.length) features.splice(i, 1);
    }
    if (f.kind !== "building" || f.tags.open) continue;
    const hits = blocked.filter((p) =>
      f.polygons.some(
        (polygon) =>
          pointInPolygon(p, polygon) ||
          nearestOnLine(p, polygon[0]).distance < RADIUS,
      ),
    );
    if (!hits.length) continue;
    const size = (polygon) => Math.abs(signedArea(polygon[0]));
    const before = f.polygons.reduce((sum, p) => sum + size(p), 0);
    const rest = clipping
      .difference(f.polygons, ...hits.map((p) => disc(p, 3)))
      .sort((p, q) => size(q) - size(p))[0];
    if (rest && size(rest) > before * 0.6) {
      f.polygons = [rest];
      trimmed++;
    } else {
      features.splice(i, 1);
      removed++;
    }
  }
  console.log(
    `Roads: ${nodes.size} nodes and ${shifted} stretches moved clear; ${trimmed} buildings trimmed, ${removed} removed`,
  );
}

/** Splits a boundary wall at gates and where a road passes through it. */
function open(line, gates, roads) {
  const [a, b, c, d] = extent(line);
  const close = (p, pad) =>
    p[0] > a - pad && p[0] < c + pad && p[1] > b - pad && p[1] < d + pad;
  const gaps = gates.filter(({ point }) => close(point, 1));
  for (const f of roads) f.box ??= extent(f.lines.flat());
  for (const f of roads) {
    if (f.box[0] > c || f.box[2] < a || f.box[1] > d || f.box[3] < b) continue;
    for (const road of f.lines)
      for (let i = 1; i < road.length; i++)
        for (let j = 1; j < line.length; j++) {
          const p = crossing(road[i - 1], road[i], line[j - 1], line[j]);
          if (p) gaps.push({ point: p, half: 2.2 });
        }
  }
  return gaps.length ? cut(line, gaps) : [line];
}
function cut(line, gaps, reach = 1) {
  const parts = [];
  let current = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (length < 0.01) continue;
    const at = (t) => [
      p[0] + ((q[0] - p[0]) * t) / length,
      p[1] + ((q[1] - p[1]) * t) / length,
    ];
    let from = 0;
    const cuts = gaps
      .filter(({ point }) => nearestOnLine(point, [p, q]).distance < reach)
      .map(({ point, half }) => {
        const t =
          ((point[0] - p[0]) * (q[0] - p[0]) +
            (point[1] - p[1]) * (q[1] - p[1])) /
          length;
        return [t - half, t + half];
      })
      .sort((x, y) => x[0] - y[0]);
    for (const [start, end] of cuts) {
      if (start > from + 0.4) current.push(at(start));
      if (current.length > 1) parts.push(current);
      from = Math.max(from, end);
      current = from < length ? [at(from)] : [];
    }
    if (from < length) {
      if (!current.length) current.push(at(from));
      current.push(q);
    } else current = [q];
  }
  if (current.length > 1) parts.push(current);
  return parts;
}
function crossing(a, b, c, d) {
  const ux = b[0] - a[0],
    uz = b[1] - a[1],
    vx = d[0] - c[0],
    vz = d[1] - c[1];
  const k = ux * vz - uz * vx;
  if (Math.abs(k) < 1e-9) return null;
  const t = ((c[0] - a[0]) * vz - (c[1] - a[1]) * vx) / k,
    s = ((c[0] - a[0]) * uz - (c[1] - a[1]) * ux) / k;
  return t >= 0 && t <= 1 && s >= 0 && s <= 1
    ? [a[0] + ux * t, a[1] + uz * t]
    : null;
}
