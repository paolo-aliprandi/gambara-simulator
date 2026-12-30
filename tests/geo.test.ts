import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  clipLine,
  inBoundary,
  nearestOnLine,
  project,
  signedArea,
  type MultiPolygon,
  type Point,
} from "../src/geo";
import { pack, unpack } from "../src/pack";
import { Navigation } from "../src/navigation";
import type { WorldData } from "../src/types";

const boundary: MultiPolygon = [
  [
    [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
      [0, 0],
    ],
    [
      [40, 40],
      [60, 40],
      [60, 60],
      [40, 60],
      [40, 40],
    ],
  ],
];
test("municipal boundary includes edges and excludes holes and outside points", () => {
  assert.equal(inBoundary([0, 20], boundary), true);
  assert.equal(inBoundary([20, 20], boundary), true);
  assert.equal(inBoundary([50, 50], boundary), false);
  assert.equal(inBoundary([101, 20], boundary), false);
});
test("road clipping retains crossings with both endpoints outside and splits holes", () => {
  assert.deepEqual(
    clipLine(
      [
        [-10, 50],
        [110, 50],
      ],
      boundary,
    ),
    [
      [
        [0, 50],
        [40, 50],
      ],
      [
        [60, 50],
        [100, 50],
      ],
    ],
  );
  assert.deepEqual(
    clipLine(
      [
        [-10, -10],
        [-5, -5],
      ],
      boundary,
    ),
    [],
  );
  assert.deepEqual(
    clipLine(
      [
        [10, 10],
        [20, 20],
        [30, 30],
      ],
      boundary,
    ),
    [
      [
        [10, 10],
        [20, 20],
        [30, 30],
      ],
    ],
  );
});
test("projection uses metres with north towards negative Z", () => {
  assert.deepEqual(project(10.2934106, 45.2552458), [0, -0]);
  assert.ok(project(10.3034106, 45.2652458)[0] > 780);
  assert.ok(project(10.3034106, 45.2652458)[1] < -1100);
});
test("nearest road position handles repeated vertices", () => {
  assert.deepEqual(
    nearestOnLine(
      [5, 5],
      [
        [0, 0],
        [0, 0],
        [10, 0],
      ],
    ),
    { point: [5, 0], distance: 5 },
  );
});
const data: WorldData = unpack(
  JSON.parse(
    readFileSync(new URL("../public/data/world.json", import.meta.url), "utf8"),
  ),
);
test("real extract covers relation 44490, complete boundary and real settlements", () => {
  assert.equal(data.metadata.relation, 44490);
  assert.ok(data.areaKm2 > 30 && data.areaKm2 < 33);
  assert.ok(data.bounds[2] - data.bounds[0] > 7800);
  assert.ok(data.bounds[3] - data.bounds[1] > 7000);
  assert.ok(data.metadata.counts.building > 1400);
  assert.ok(data.places.some((p) => p.name === "Corvione"));
  for (const polygon of data.boundary)
    for (const ring of polygon) assert.deepEqual(ring[0], ring.at(-1));
  assert.ok(Math.abs(signedArea(data.boundary[0][0])) > 30e6);
});
test("all clipped road vertices and buildings remain within the municipality", () => {
  // Coordinates are stored to the centimetre, so edges may round just outside.
  const inside = (p: Point) =>
    inBoundary(p, data.boundary) ||
    data.boundary.some((polygon) =>
      polygon.some((ring) => nearestOnLine(p, ring).distance < 0.02),
    );
  for (const f of data.features)
    for (const p of [...(f.lines ?? []), ...(f.polygons ?? []).flat()].flat())
      assert.ok(inside(p), `${f.id} outside boundary`);
});
test("actual named destinations have free road spawns and movement stays within boundary", () => {
  const nav = new Navigation(data);
  for (const name of [
    "Gambara",
    "Corvione",
    "Municipio di Gambara",
    "Cascina Barchetti",
  ]) {
    const place = data.places.find((p) => p.name === name)!;
    assert.ok(place, name);
    const p = nav.safeDestination(place.point);
    assert.ok(p, name);
    assert.ok(nav.isFree(p));
    assert.ok(nav.isFree(nav.move(p, 8, 8)));
  }
  assert.equal(nav.safeDestination([100000, 100000]), null);
});
test("collision substeps prevent tunnelling and allow sliding along buildings", () => {
  const fixture = {
    ...data,
    boundary: [[boundary[0][0]]],
    features: [
      {
        id: "house",
        kind: "building",
        tags: {},
        polygons: [
          [
            [
              [30, 20],
              [40, 20],
              [40, 40],
              [30, 40],
              [30, 20],
            ],
          ],
        ],
      },
    ],
  } as WorldData;
  const nav = new Navigation(fixture);
  const result = nav.move([25, 30], 20, 0);
  assert.ok(result[0] < 30);
  assert.ok(nav.isFree(result));
  assert.ok(nav.move([25, 30], 20, 15)[1] > 30);
  assert.ok(nav.move([95, 95], 20, 20)[0] < 100);
});
test("streets are free of surveyed walls and buildings along their centreline", () => {
  const nav = new Navigation(data);
  let blocked = 0,
    total = 0;
  for (const f of data.features) {
    if (
      f.kind !== "road" ||
      /foot|path|track|pedestrian|steps|cycle/.test(f.tags.highway)
    )
      continue;
    for (const [a, b] of f.lines!.flatMap((l) =>
      l.slice(1).map((p, i) => [l[i], p]),
    )) {
      const count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
      for (let j = 0; j < count; j++) {
        total++;
        const t = (j + 0.5) / count;
        const p: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        if (inBoundary(p, data.boundary) && !nav.isFree(p, 0.9)) blocked++;
      }
    }
  }
  assert.ok(blocked / total < 0.0005, `${blocked} of ${total} blocked`);
});

test("corners that rounding brings together are read as one", () => {
  const ring: Point[] = [
    [0, 0],
    [4, 0],
    [4.001, 0.001],
    [4, 3],
    [0, 0],
  ];
  const town = pack({
    features: [{ id: "a", kind: "building", tags: {}, polygons: [[ring]] }],
    trees: [],
    lamps: [],
    pylons: [],
  } as unknown as WorldData);
  assert.deepEqual(unpack(town).features[0].polygons, [
    [
      [
        [0, 0],
        [4, 0],
        [4, 3],
        [0, 0],
      ],
    ],
  ]);
});
