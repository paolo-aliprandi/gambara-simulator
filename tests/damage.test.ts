import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as THREE from "three";
import { carve } from "../src/damage";
import type { Point } from "../src/geo";
import { Navigation } from "../src/navigation";
import { Police } from "../src/police";
import { RoadGraph } from "../src/roads";
import { loadTerrain } from "../src/terrain";
import { Traffic } from "../src/traffic";
import type { WorldData } from "../src/types";
import { Vehicle } from "../src/vehicles";

// What people say is drawn on a canvas.
const pen = new Proxy(
  {},
  { get: () => () => ({ width: 1 }), set: () => true },
) as object;
Object.assign(globalThis, {
  document: { createElement: () => ({ getContext: () => pen }) },
});

const gambara = () => {
  const data: WorldData = JSON.parse(
    readFileSync("public/data/world.json", "utf8"),
  );
  loadTerrain(data.terrain);
  const graph = new RoadGraph(data.features),
    nav = new Navigation(data);
  return { graph, nav, traffic: new Traffic(new THREE.Scene(), graph, nav) };
};
const { graph, nav, traffic } = gambara();
const edge = graph.edges.find((e) => e.traffic && e.length > 60)!;
const along = (t: number): Point => [
  edge.a[0] + edge.dir[0] * t,
  edge.a[1] + edge.dir[1] * t,
];
const heading = Math.atan2(edge.dir[0], edge.dir[1]);

test("a hole takes away exactly the part of the wall inside it", () => {
  const wall = new THREE.PlaneGeometry(10, 4).toNonIndexed();
  const mesh = new THREE.Mesh(wall);
  const parent = new THREE.Group().add(mesh);
  const planes = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].map(([x, y]) => ({ n: new THREE.Vector3(x, y, 0), d: 1 }));
  assert.ok(carve(mesh, new THREE.Vector3(1, 0, 0), 1.5, planes, () => {}));
  const triangle = new THREE.Triangle();
  let area = 0;
  for (const o of parent.children as THREE.Mesh[]) {
    const p = o.geometry.getAttribute("position");
    for (let i = 0; i < p.count; i += 3) {
      triangle.setFromAttributeAndIndices(p, i, i + 1, i + 2);
      area += triangle.getArea();
    }
  }
  assert.ok(Math.abs(area - 36) < 1e-4, `${area}`);
});

test("a wall that has been breached can be crossed there and only there", () => {
  const nav = new Navigation({
    boundary: [
      [
        [
          [0, 0],
          [200, 0],
          [200, 200],
          [0, 200],
          [0, 0],
        ],
      ],
    ],
    features: [
      {
        id: "w",
        kind: "wall",
        tags: {},
        lines: [
          [
            [50, 20],
            [50, 80],
          ],
        ],
      },
    ],
  } as unknown as WorldData);
  assert.equal(nav.breach([45, 50], 1.5), false);
  assert.equal(nav.breach([50, 50], 1.5), true);
  assert.ok(nav.move([40, 50], 20, 0)[0] > 59);
  assert.ok(nav.move([40, 56], 20, 0)[0] < 50);
});

test("whoever is run over falls, and gets up again", () => {
  const car = new Vehicle("berlina", "#fff", along(2), heading);
  const player = { vehicle: car, position: car.position, speed: 12 };
  let knocked = 0;
  traffic.onKnock = () => knocked++;
  const { addWalker } = traffic as unknown as {
    addWalker(e: typeof edge, t: number, side: number): unknown;
  };
  addWalker.call(traffic, edge, 12, 1);
  const walker = traffic.walkers.at(-1)!;
  walker.pace = 0;
  // At speed along the pavement.
  const side = [
    walker.position[0] - along(12)[0],
    walker.position[1] - along(12)[1],
  ];
  for (let i = 0; i < 60 && !walker.fall; i++) {
    const [x, z] = along(2 + i / 5);
    car.motion.position = player.position = [x + side[0], z + side[1]];
    traffic.update(1 / 60, player as never, 0);
  }
  assert.ok(walker.fall);
  assert.equal(knocked, 1);
  const away = { vehicle: null, position: along(30), speed: 0 };
  for (let i = 0; i < 7 * 60; i++) traffic.update(1 / 60, away as never, 0);
  assert.equal(walker.fall, null);
  traffic.reset();
});

test("a wreck blows up after a while and is gone", () => {
  const wreck = traffic.park("berlina", "#fff", along(30), heading, true)!;
  const gone: Vehicle[] = [];
  traffic.onExplode = (v) => gone.push(v);
  const player = { vehicle: null, position: along(5), speed: 0 } as never;
  traffic.strike(wreck, along(28), [0, 0], 0.5);
  for (let i = 0; i < 200; i++) traffic.update(0.05, player, 0);
  assert.ok(traffic.vehicles.includes(wreck), "only dented");
  traffic.strike(wreck, along(28), [0, 0], 0.6);
  for (let i = 0; i < 100; i++) traffic.update(0.05, player, 0);
  assert.deepEqual(gone, []);
  for (let i = 0; i < 60; i++) traffic.update(0.05, player, 0);
  assert.deepEqual(gone, [wreck]);
  assert.ok(!traffic.vehicles.includes(wreck));
  traffic.reset();
});

test("carabinieri come only after some escalation, and make an arrest", () => {
  const police = new Police(traffic, graph, nav, () => {});
  const player = {
    vehicle: null,
    position: along(30),
    speed: 0,
    airborne: false,
  };
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * 30; i++)
      if (police.update(1 / 30, player as never)) return true;
    return false;
  };
  police.crime(1);
  assert.equal(run(10), false);
  assert.equal(police.units.length, 0);
  police.crime(2);
  assert.equal(police.stars, 1);
  police.crime(5);
  assert.equal(police.stars, 2);
  assert.equal(run(90), true);
  police.forgive();
  assert.equal(police.stars + police.units.length, 0);
});
