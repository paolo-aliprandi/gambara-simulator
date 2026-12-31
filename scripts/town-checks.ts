import { createHash } from "node:crypto";
import { BREAKS, SIDINGS, TRACK } from "../src/earthworks";
import { inBoundary, nearestOnLine, type Point, project } from "../src/geo";
import { buildingHeight, type Navigation } from "../src/navigation";
import { START } from "../src/places";
import { RoadGraph } from "../src/roads";
import { roundabouts } from "../src/roundabouts";
import { OTHER_STOPS, STOPS } from "../src/stops";
import { TOWN_CODE } from "../src/town-code";
import { TOWN_LIST } from "../src/town-list";
import type { Feature, WorldData } from "../src/types";
import { DRIVEN, gapId, roadGaps } from "./road-gaps";

/** Errors stop a town from being finished, the others want a look. */
export type Finding = {
  error: boolean;
  check: string;
  id: string;
  at?: Point;
  text: string;
};
type Element = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  nodes?: number[];
  members?: { type: string; ref: number }[];
  tags?: Record<string, string>;
};

/** By town and main building: its pieces, and what the pictures show. */
export type Seen = Record<
  string,
  Record<string, { parts: string[]; saw: string }>
>;
/** Written on the pictures of town:look, to prove that they were opened. */
export const lookCode = (building: string) =>
  createHash("sha256")
    .update(`look ${building}`)
    .digest("hex")
    .slice(0, 5)
    .toUpperCase();
/** Towns made before there was town:look. */
export const TRUSTED = [
  "gambara",
  "fiesse",
  "asola",
  "gottolengo",
  "remedello",
];

/** Buildings made by hand by who has not opened their picture, and why. */
export function unlooked(id: string, handmade: string[], seen: Seen) {
  if (TRUSTED.includes(id)) return [];
  const looks = Object.entries(seen[id] ?? {});
  return handmade.flatMap((key): [string, string][] => {
    const mine = looks.filter(([, { parts }]) => parts.includes(key));
    if (
      mine.some(
        ([main, { saw }]) => saw.includes(lookCode(main)) && saw.length > 40,
      )
    )
      return [];
    return [
      [
        key,
        mine.length
          ? '"saw" in scripts/town-seen.json lacks the code at the top of the picture, or a description: open the picture'
          : `made by hand without looking at it: npm run town:look -- ${id} ${key}`,
      ],
    ];
  });
}

/** What everybody needs in a town, by type of place. */
export const SERVICES = ["bank", "pharmacy", "fuel", "post"];
const TALL = 16;
/** Things somebody who lives there would look for. */
const NOTABLE: Record<string, string[]> = {
  amenity: [
    "townhall",
    "place_of_worship",
    "school",
    "kindergarten",
    "college",
    "library",
    "theatre",
    "cinema",
    "community_centre",
    "social_facility",
    "nursing_home",
    "hospital",
    "clinic",
    "police",
    "fire_station",
    "post_office",
    "pharmacy",
    "bank",
    "fuel",
    "marketplace",
  ],
  tourism: ["museum", "artwork", "attraction"],
  historic: [
    "castle",
    "monument",
    "memorial",
    "tower",
    "church",
    "manor",
    "city_gate",
  ],
  man_made: ["water_tower", "tower", "campanile", "chimney"],
  leisure: ["sports_centre", "stadium", "sports_hall"],
  railway: ["station", "halt"],
  landuse: ["cemetery"],
};

const spot = ([x, z]: Point): Point => [Math.round(x), Math.round(z)];
const between = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];
const middle = (ring: Point[]): Point => [
  ring.reduce((s, p) => s + p[0], 0) / ring.length,
  ring.reduce((s, p) => s + p[1], 0) / ring.length,
];
/** Points every `step` metres along a line, with their segment. */
function* along(line: Point[], step: number) {
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const n = Math.max(
      1,
      Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step),
    );
    for (let k = 0; k < n; k++)
      yield { p: between(a, b, (k + 0.5) / n), i, a, b };
  }
}
const outlines = (f: Feature): Point[][] => [
  ...(f.lines ?? []),
  ...(f.polygons ?? []).map((p) => p[0]),
];
const prefixOf = (id: string) =>
  TOWN_LIST.find((t) => t.prefix && id.startsWith(t.prefix))?.prefix ?? "";

export function checkTown(
  data: WorldData,
  nav: Navigation,
  id: string,
  mapped: Element[] = [],
  seen: Seen = {},
): Finding[] {
  const town = TOWN_LIST.find((t) => t.id === id);
  if (!town) throw new Error(`Unknown town: ${id}`);
  const found: Finding[] = [];
  const add = (
    error: boolean,
    check: string,
    key: string,
    at: Point | undefined,
    text: string,
  ) => found.push({ error, check, id: key, at: at && spot(at), text });

  const own = data.features.filter((f) => prefixOf(f.id) === town.prefix);
  const code = id === "gambara" ? undefined : TOWN_CODE[id as "remedello"];
  const handmade = code?.handmade ?? {};

  const rails = [TRACK, ...SIDINGS];
  for (const f of own) {
    if (f.kind !== "wall" && f.kind !== "building") continue;
    const onRails = outlines(f)
      .flatMap((line) => [...along(line, 0.5)])
      .find(({ p }) => rails.some((r) => nearestOnLine(p, r).distance < 1.6));
    if (onRails && !crossed(onRails.p))
      add(true, "rails", f.id, onRails.p, `${f.kind} on the rails`);
  }

  const roads = new Set(own.map((f) => f.id));
  const rounds = roundabouts(data.features);
  for (const g of roadGaps(data, nav))
    // The islands where one enters a roundabout are real.
    if (
      roads.has(g.road) &&
      (g.whole || !rounds.some((r) => r.distance(g.line[0]) < r.reach + 30))
    )
      add(
        g.whole,
        "grass",
        gapId(g),
        g.line[0],
        `${g.name ?? "street"}: ${g.length.toFixed(1)} m of ${nav.groundAt(between(g.line[0], g.line[1], 0.5)) || "bare ground"} ${g.whole ? "instead of the road (run npm run ditches)" : "in the middle: a traffic island, or a hole for road-holes.json?"}`,
      );

  // A car fits down the middle of every street.
  for (const f of own) {
    if (f.kind !== "road" || !DRIVEN.has(f.tags.highway)) continue;
    let stuck: Point | undefined,
      length = 0;
    for (const line of f.lines ?? [])
      for (const { p } of along(line, 0.5))
        if (inBoundary(p, data.boundary) && !nav.isFree(p, 0.9, true)) {
          stuck ??= p;
          length += 0.5;
        }
    if (stuck && length >= 1)
      add(
        true,
        "blocked",
        f.id,
        stuck,
        `${f.tags.name ?? "street"}: something solid in the middle for ${length} m`,
      );
  }

  for (const f of own) {
    if (f.kind !== "building" || handmade[f.id]) continue;
    const height = buildingHeight(f);
    if (height > TALL && !/church|chapel|bell|campanile/.test(f.tags.building))
      add(
        false,
        "tall",
        f.id,
        middle(f.polygons![0][0]),
        `${height.toFixed(0)} m tall: a tower, a silo or a wrong height?`,
      );
  }
  const ids = new Set(own.map((f) => f.id));
  for (const key of Object.keys(handmade))
    if (!ids.has(key))
      add(true, "handmade", key, undefined, "no such building any more");
  for (const [key, text] of unlooked(id, Object.keys(handmade), seen))
    add(true, "unseen", key, undefined, text);

  const places = data.places.filter((p) =>
    id === "gambara"
      ? !p.group
      : p.group === ((town as { title?: string }).title ?? town.name),
  );
  const names = new Map<string, number>();
  for (const p of data.places) names.set(p.name, (names.get(p.name) ?? 0) + 1);
  if (code && !code.places.length)
    add(true, "plain", "places", undefined, "no places listed by hand yet");
  if (code?.handmade && !Object.keys(handmade).length)
    add(
      true,
      "plain",
      "landmarks",
      undefined,
      "no building made by hand yet: look at pictures of it first",
    );
  for (const type of ["townhall", "place_of_worship"])
    if (code && !places.some((p) => p.type === type))
      add(
        false,
        "plain",
        type,
        undefined,
        "no such place: list it only if a picture or a site shows where it is",
      );
  for (const type of SERVICES)
    if (!places.some((p) => p.type === type))
      add(
        false,
        "service",
        type,
        undefined,
        "none on the map: find it on Street View or a site, or review it saying where you looked",
      );
  const graph = new RoadGraph(data.features);
  const listed = new Set<string>((code?.places ?? []).map(([name]) => name));
  for (const { name, point } of places) {
    if (names.get(name)! > 1)
      add(true, "name", name, point, "another place has this name");
    if (!inBoundary(point, data.boundary)) {
      add(true, "place", name, point, "outside the map");
      continue;
    }
    const door = nav.safeDestination(point);
    if (listed.has(name) && nav.heightAt(point) > 0)
      add(
        false,
        "place",
        name,
        point,
        `its point is inside a building: move it to the door${door ? `; the nearest street is at ${spot(door)}` : ""}`,
      );
    if (!door)
      add(true, "place", name, point, "no free spot on a street near it");
    else if (graph.route(START.point, door).length < 2)
      add(true, "place", name, point, "no way there from Gambara");
  }

  const nodes = new Map(
    mapped.filter((e) => e.type === "node").map((e) => [e.id, e]),
  );
  const ways = new Map(
    mapped.filter((e) => e.type === "way").map((e) => [e.id, e]),
  );
  const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  /** How far its outline reaches: a large one may be entered anywhere. */
  let size = 0;
  const locate = (e: Element): Point | null => {
    size = 0;
    if (e.lat !== undefined) return project(e.lon!, e.lat);
    const way =
      e.type === "way"
        ? e
        : ways.get(e.members?.find((m) => m.type === "way")?.ref ?? 0);
    const ring = (way?.nodes ?? []).flatMap((n) => {
      const node = nodes.get(n);
      return node ? [project(node.lon!, node.lat!)] : [];
    });
    if (!ring.length) return null;
    const center = middle(ring);
    size = Math.max(...ring.map((p) => gap(p, center)));
    return center;
  };
  const home = (p: Point) =>
    data.homes?.find((h) => inBoundary(p, h.boundary))?.name === town.name;
  const stops = mapped.filter((e) => {
    const p = e.tags?.highway === "bus_stop" && locate(e);
    return p && home(p);
  });
  if (stops.length && ![...STOPS, ...OTHER_STOPS].some(({ p }) => home(p)))
    add(
      false,
      "service",
      "bus_stop",
      locate(stops[0])!,
      `${stops.length} bus stops on OSM, none in src/stops.ts`,
    );
  for (const e of mapped) {
    const tag = Object.entries(NOTABLE).find(([key, values]) =>
      values.includes(e.tags?.[key] ?? ""),
    );
    // Aerials are nobody's landmark.
    if (e.tags?.["tower:type"] === "communication") continue;
    const point = tag && locate(e);
    if (!point || !home(point)) continue;
    if (data.places.some((p) => gap(p.point, point) < 40 + size)) continue;
    add(
      false,
      "missing",
      `${e.type}/${e.id}`,
      point,
      `${e.tags![tag[0]]} "${e.tags!.name ?? "without a name"}" on OSM, no place on the map`,
    );
  }
  return found;

  function crossed(p: Point) {
    return BREAKS.some(({ at }) => Math.hypot(at[0] - p[0], at[1] - p[1]) < 25);
  }
}
