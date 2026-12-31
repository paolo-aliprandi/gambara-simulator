import assert from "node:assert/strict";
import test from "node:test";
import { addStops, OTHER_STOPS, STOPS } from "../src/stops";
import { Color, Mesh, Raycaster, Scene, Vector3 } from "three";
import { readFileSync } from "node:fs";
import { wings, type Layers } from "../src/buildings";
import {
  nearestOnLine,
  pointInPolygon,
  project,
  signedArea,
  type Point,
} from "../src/geo";
import { Navigation } from "../src/navigation";
import { MeshBuilder } from "../src/mesh";
import { addAsolaCemetery } from "../src/asola-cemetery";
import { landmarkStyle } from "../src/landmarks";
import { WHEEL } from "../src/dairy";
import { CROSSINGS, DECKS, paced, railHeight } from "../src/earthworks";
import { DEPOT_BUSES } from "../src/depot";
import { assemble } from "../src/towns";
import { unpack } from "../src/pack";
import { fileOf, TOWN_LIST } from "../src/town-list";
import { SHRINES } from "../src/monuments";
import { START } from "../src/places";
import { createMarkets, GHEDI_STALLS } from "../src/market";
import { loadTimetable } from "../src/timetable";
import { Railway, STATIONS } from "../src/train";
import { addRailway } from "../src/railway";
import { addIsorellaCemetery } from "../src/isorella-cemetery";
import { addIsorellaSites } from "../src/isorella-sites";
import { addIsorellaBridges } from "../src/isorella-bridges";
import { SPANS } from "../src/isorella";
import { addRemedelloSites } from "../src/remedello-sites";
import { addRemedelloSquare, VICTORY } from "../src/remedello-square";
import { planShops, type Signs } from "../src/shops";
import { SEEN } from "../src/colours";
import { inBoundary } from "../src/geo";
import { DAIRY, WATER } from "../src/kiosks";
import { CHAPEL, MADONNINA, SPEED_CAMERA } from "../src/madonnina";
import { SAPLINGS } from "../src/remodel";
import { RoadGraph } from "../src/roads";
import { roundabouts } from "../src/roundabouts";
import { PHARMACY_CARS, MANGERI_BAYS, MANGERI_CARS } from "../src/parking";
import { roadsideFixtures } from "../src/roadside";
import { addRuralSites } from "../src/scenery";
import { CAFFE, LEDGES, retouch } from "../src/services";
import { addSchools } from "../src/schools";
import { LANES, SHOWN } from "../src/ghedi-airbase-ground";
import { inBase } from "../src/ghedi-airbase-plan";
import { Checkpoints, garrison } from "../src/ghedi-airbase-guard";
import { addGhediSites } from "../src/ghedi-sites";
import { AIRMEN } from "../src/ghedi-lidl";
import { FALLEN, FOUNTAIN } from "../src/ghedi-square";
import { addGottolengoSchool, SCHOOL_BAYS } from "../src/gottolengo-school";
import { addGottolengoServices } from "../src/gottolengo-services";
import { addGottolengoSquare } from "../src/gottolengo-square";
import {
  BEDS,
  TOWER,
  DEALER_CARS,
  PACETTI_BLOCKS,
  SCHOOL_BLOCKS,
} from "../src/gottolengo";
import {
  addGottolengoCommerce,
  GOTTOLENGO_STATIONS,
} from "../src/gottolengo-commerce";
import { FuelPumps } from "../src/fuel";
import { addFiesseCemetery } from "../src/fiesse-cemetery";
import { addGottolengoCemetery } from "../src/gottolengo-cemetery";
import { addGottolengoLandmarks } from "../src/gottolengo-landmarks";
import { Site } from "../src/site";
import type { At } from "../src/street";
import { approaches, JUNCTIONS, light } from "../src/signals";
import { STATION, Traffic } from "../src/traffic";
import { Plots } from "../src/plots";
import { arrival, busLines, stopNear } from "../src/bus";
import { BREDA, HEDGES } from "../src/parks";
import { addDitches, type Ditches } from "../src/ditches";
import { GEESE, POND } from "../src/geese";
import { bodyPoints } from "../src/driving";
import { Vehicle } from "../src/vehicles";
import {
  bed,
  elevation,
  isRaised,
  KERB,
  loadPavements,
  loadTerrain,
  onPavement,
} from "../src/terrain";
import type { WorldData } from "../src/types";

const box = (x: number, z: number, w: number, d: number): Point[] => [
  [x, z],
  [x + w, z],
  [x + w, z + d],
  [x, z + d],
  [x, z],
];
const world = (features: object[]) =>
  ({
    boundary: [[box(0, 0, 200, 200)]],
    features: features.map((f, i) => ({ id: `t${i}`, tags: {}, ...f })),
  }) as unknown as WorldData;

test("surveyed walls stop movement and porticoes let it through", () => {
  const fence: Point[] = [
    [50, 20],
    [50, 80],
  ];
  const cross = (features: object[]) =>
    new Navigation(world(features)).move([40, 50], 20, 0)[0];
  assert.ok(cross([{ kind: "wall", lines: [fence] }]) < 50);
  const portico = { kind: "building", polygons: [[box(45, 45, 5, 10)]] };
  assert.ok(cross([portico]) < 45);
  assert.equal(
    cross([{ ...portico, tags: { open: "yes" } }]).toFixed(3),
    "60.000",
  );
});

test("measured road widths win over the class default, which fills unknowns", () => {
  const road = (width: number) =>
    new Navigation(
      world([
        {
          kind: "road",
          tags: { highway: "residential" },
          lines: [
            [
              [20, 50],
              [80, 50],
            ],
          ],
          widths: [[width]],
        },
      ]),
    ).roadClearance([50, 60]);
  assert.equal(road(12), 4);
  assert.ok(road(0) > 4 && road(0) < 10);
});

test("an L-shaped house is split into wings that keep its whole area", () => {
  const house: Point[] = [
    [0, 0],
    [20, 0],
    [20, 8],
    [8, 8],
    [8, 20],
    [0, 20],
    [0, 0],
  ];
  const parts = wings(house);
  assert.equal(parts.length, 2);
  const total = parts.reduce((sum, p) => sum + Math.abs(signedArea(p)), 0);
  assert.ok(Math.abs(total - 256) < 1e-6);
});

test("road ribbons join across bends without grass notches or long spikes", () => {
  const b = new MeshBuilder();
  b.ribbon(
    [
      [0, 0],
      [10, 0],
      [10, 0],
      [10, 10],
    ],
    4,
    "#888888",
  );
  const geometry = b.build();
  const mesh = new Mesh(geometry);
  const hits = (x: number, z: number) =>
    new Raycaster(new Vector3(x, 5, z), new Vector3(0, -1, 0)).intersectObject(
      mesh,
    ).length;
  assert.ok(hits(11.8, -1.8), "the outside of the corner stays paved");
  assert.equal(hits(12.4, -2.4), 0, "the field beyond the join stays unpaved");
  geometry.dispose();
  const loop = new MeshBuilder();
  loop.ribbon(
    [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
      [0, 0],
    ],
    4,
    "#888888",
  );
  const loopGeometry = loop.build();
  assert.ok(
    new Raycaster(
      new Vector3(-1.8, 5, -1.8),
      new Vector3(0, -1, 0),
    ).intersectObject(new Mesh(loopGeometry)).length,
    "the closing corner of a loop stays paved too",
  );
  loopGeometry.dispose();
  const hairpin = new MeshBuilder();
  hairpin.ribbon(
    [
      [0, 0],
      [10, 0],
      [0, 0.01],
    ],
    4,
    "#888888",
  );
  const g = hairpin.build(),
    positions = g.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    assert.ok(Number.isFinite(positions.getX(i)));
    assert.ok(Math.abs(positions.getZ(i)) <= 4.01, "miter reach is bounded");
  }
  g.dispose();
});

const extract = (town: string): WorldData =>
  unpack(JSON.parse(readFileSync(`public/data/${town}.json`, "utf8")));
/** As the game loads it, with all the towns. */
const gambara = () =>
  assemble(
    TOWN_LIST.map((t) => extract(fileOf(t.id))),
    extract("scenery"),
  );

test("Gottolengo has its own populated cemetery, open gate and clear chapel approach", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data),
    before = new Navigation(data);
  const destination = data.places.filter(
    (p) => p.name === "Cimitero di Gottolengo",
  );
  assert.equal(destination.length, 1);
  assert.equal(destination[0].group, "Gottolengo");
  assert.ok(nav.isFree(destination[0].point, 0.5));
  assert.equal(
    data.places.find((p) => p.name === "Cimitero di Fiesse")!.group,
    "Fiesse e Cadimarco",
  );
  for (const id of ["go-v185", "go-v854", "go-v2106"]) {
    const f = data.features.find((f) => f.id === id)!;
    assert.deepEqual(
      f.polygons,
      extract("gottolengo").features.find((f) => f.id === id)!.polygons,
      "keep the actual cemetery's surveyed buildings",
    );
    assert.equal(landmarkStyle(f)?.windows, "none");
  }
  const mesh = new MeshBuilder(),
    layers = new Proxy({} as Layers, { get: () => mesh });
  const labels: string[] = [];
  let graves = 0;
  const obstacle = nav.addObstacle.bind(nav);
  nav.addObstacle = (p, r) => {
    if (r === 0.55) {
      graves++;
      assert.ok(
        Math.hypot(p[0] + 1750, p[1] + 3010) < 120,
        "graves are in Gottolengo, not Fiesse",
      );
      assert.ok(
        before.isFree(p, r),
        `no grave inside a surveyed chapel at ${p}`,
      );
    }
    obstacle(p, r);
  };
  addGottolengoCemetery(
    data,
    (p, lift = elevation(p)) => {
      mesh.lift = lift;
      return layers;
    },
    nav,
    { add: (s: string) => labels.push(s) } as never,
  );
  assert.ok(labels.includes("CIMITERO DI GOTTOLENGO"));
  assert.ok(
    graves > 80,
    "the real burial courts are populated, not just marked on the map",
  );
  let p = destination[0].point;
  for (const q of [
    [-1781, -3011.3],
    [-1759, -3010.5],
    [-1734, -3008],
  ] as Point[]) {
    p = nav.move(p, q[0] - p[0], q[1] - p[1], 0.35);
    assert.ok(
      Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.1,
      `walk from the public entrance to ${q}, reached ${p}`,
    );
  }
  const model = new Mesh(mesh.build());
  const gate = new Raycaster(
    new Vector3(-1790, elevation([-1785.565, -3011.415]) + 1.65, -3011.6),
    new Vector3(1, 0, 0.042).normalize(),
    0,
    8,
  ).intersectObject(model);
  assert.equal(gate.length, 0, "the gate is physically open at walking height");
  const dome = new Raycaster(
    new Vector3(-1740, elevation([-1724.605, -3007.205]) + 12, -3007.205),
    new Vector3(1, 0, 0),
    0,
    30,
  ).intersectObject(model);
  assert.ok(dome.length, "the surveyed central rotunda has a visible dome");
  model.geometry.dispose();
});

test("Fiesse cemetery has an open entrance, burial fields and walkable court", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data);
  const mesh = new MeshBuilder();
  const layers = new Proxy({} as Layers, { get: () => mesh });
  const at: At = (p, lift = elevation(p)) => {
    mesh.lift = lift;
    return layers;
  };
  const labels: string[] = [];
  addFiesseCemetery(data, at, nav, {
    add: (s: string) => labels.push(s),
  } as never);
  assert.ok(labels.includes("CIMITERO DI FIESSE"));
  const gate = new Site(data, at, "fi-v1608").wall([2985, 2842.5]);
  const entrance = gate.point(gate.length / 2, 0);
  const from = gate.point(gate.length / 2, 2);
  const sculpture = new Mesh(mesh.build());
  const ray = new Raycaster(
    new Vector3(from[0], elevation(entrance) + 1.65, from[1]),
    new Vector3(entrance[0] - from[0], 0, entrance[1] - from[1]).normalize(),
    0,
    4,
  );
  assert.equal(
    ray.intersectObject(sculpture).length,
    0,
    "no solid volume across the gate",
  );
  let p: Point = [2975, 2840.5];
  for (const q of [
    [2988.3, 2842.9],
    [2992.4, 2833],
    [3002.5, 2834.8],
    [3012, 2836.6],
  ] as Point[]) {
    p = nav.move(p, q[0] - p[0], q[1] - p[1], 0.35);
    assert.ok(
      Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.1,
      `walk through the cemetery to ${q}, reached ${p}`,
    );
  }
  const field = data.features.find((f) => f.id === "fi-cemetery-graves-0")!;
  const center: Point = [
    field.polygons![0][0].reduce((s, p) => s + p[0], 0) /
      field.polygons![0][0].length,
    field.polygons![0][0].reduce((s, p) => s + p[1], 0) /
      field.polygons![0][0].length,
  ];
  assert.equal(
    nav.groundAt(center),
    "gravel",
    "no wild vegetation through the graves",
  );
  sculpture.geometry.dispose();
});

test("Gottolengo commerce has usable dealer cars, clear shop approaches and working fuel pumps", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data),
    mesh = new MeshBuilder(),
    layers = new Proxy({} as Layers, { get: () => mesh }),
    paving = { asphalt: new MeshBuilder(), marks: new MeshBuilder() },
    fuel = new FuelPumps(),
    fronts = planShops(data, nav),
    labels: string[] = [];
  addGottolengoCommerce(
    data,
    (p, lift = elevation(p)) => {
      mesh.lift = lift;
      return layers;
    },
    nav,
    { add: (s: string) => labels.push(s) } as never,
    paving,
    fronts,
    fuel,
  );
  for (const text of [
    "coop",
    "IN'S MERCATO",
    "Automobili PACETTI",
    "BAR BRESCIA",
    "TAMOIL",
    "COSTANTIN",
  ])
    assert.ok(labels.includes(text), text);
  for (const id of [
    ...PACETTI_BLOCKS,
    "go-v3096",
    "go-v3217",
    "go-v1102",
    "go-v1327",
  ])
    assert.deepEqual(
      data.features.find((f) => f.id === id)!.polygons,
      extract("gottolengo").features.find((f) => f.id === id)!.polygons,
    );
  for (const f of fronts.filter((f) =>
    /^(IN's Mercato|Coop) di Gottolengo$/.test(f.place.name),
  )) {
    const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]),
      normal: Point = [(f.b[1] - f.a[1]) / L, -(f.b[0] - f.a[0]) / L],
      from: Point = [f.p[0] + normal[0] * 24, f.p[1] + normal[1] * 24],
      to: Point = [f.p[0] + normal[0] * 1.3, f.p[1] + normal[1] * 1.3],
      reached = nav.move(from, to[0] - from[0], to[1] - from[1], 0.35);
    assert.ok(
      Math.hypot(reached[0] - to[0], reached[1] - to[1]) < 0.1,
      `${f.place.name}: open gate and clear door`,
    );
    assert.ok(nav.paved(to), "no old field ditch at the entrance");
  }
  const traffic = new Traffic(new Scene(), new RoadGraph(data.features), nav);
  for (const spot of DEALER_CARS) {
    const car = traffic.park(...spot);
    assert.ok(car, "dealer stock uses real registered vehicles, not props");
    assert.ok(
      nav.isFree(car.world(car.spec.width / 2 + 0.6, 0), 0.35),
      "the driver's door is accessible",
    );
    let from = car.position;
    for (const to of [
      car.world(0, 5),
      [-1845, -3166],
      [-1842, -3155],
    ] as Point[]) {
      const reached = nav.move(from, to[0] - from[0], to[1] - from[1], 0.65);
      assert.ok(
        Math.hypot(reached[0] - to[0], reached[1] - to[1]) < 0.1,
        `cars can maneuver through the forecourt aisle: ${from} to ${to}, reached ${reached}`,
      );
      from = reached;
    }
  }
  for (const o of GOTTOLENGO_STATIONS) {
    const h = o.heading,
      c = Math.cos(h),
      s = Math.sin(h);
    for (const row of o.islands)
      for (const x of row.pumps) {
        const p: Point = [
          o.centre[0] + x * c + row.z * s,
          o.centre[1] - x * s + row.z * c,
        ];
        assert.equal(
          nav.isFree(p, 0.2),
          false,
          "modeled pumps have matching collisions",
        );
        assert.equal(
          fuel.strike([p, [p[0] + 0.05, p[1]]], 1, 10).length,
          1,
          "a hard crash triggers this pump",
        );
        assert.equal(
          fuel.strike([p, [p[0] + 0.05, p[1]]], 1, 10).length,
          0,
          "a spent pump cannot explode twice",
        );
      }
  }
  assert.equal(
    nav.isFree([-1983, -3743], 0.2),
    false,
    "plaza furniture is actually created",
  );
  for (const stop of [
    [-2018.68, -3784.22],
    [-1998.1, -3819.77],
  ] as Point[])
    assert.ok(
      nav.isFree(stop, 0.4),
      "the two bus boarding points remain clear",
    );
  const model = new Mesh(mesh.build());
  for (const id of ["go-v3096", "go-v3217"]) {
    const shell = new Site(data, () => layers, id),
      height = Number(data.features.find((f) => f.id === id)!.tags.height);
    for (const w of shell.walls()) {
      const p = w.point(w.length / 2, 2);
      if (nav.heightAt(p) > 0) continue;
      const target = w.point(w.length / 2, 0);
      const hits = new Raycaster(
        new Vector3(p[0], shell.floor + height / 2, p[1]),
        new Vector3(target[0] - p[0], 0, target[1] - p[1]).normalize(),
        0,
        2.2,
      ).intersectObject(model);
      assert.ok(
        hits.length,
        `${id}: all exterior sides are modeled, including the rear volume`,
      );
    }
    const roof = shell
      .walls()
      .map((w) => w.point(w.length / 2, -0.5))
      .find((p) => pointInPolygon(p, [shell.ring]))!;
    assert.ok(
      new Raycaster(
        new Vector3(roof[0], shell.floor + height + 2, roof[1]),
        new Vector3(0, -1, 0),
        0,
        3,
      ).intersectObject(model).length,
      `${id}: the full roof is modeled`,
    );
  }
  model.geometry.dispose();
  for (const builder of Object.values(paving)) builder.build().dispose();
});

test("IN's and Coop have customer-side fronts on their own buildings", () => {
  const data = gambara(),
    nav = new Navigation(data);
  assert.ok(
    nav.paved([-1828.65, -3159.55]) && nav.paved([-1803.2, -3154.8]),
    "the store and its apron bury the obsolete field-side ditch",
  );
  const fronts = planShops(data, nav);
  assert.ok(
    !fronts.some(
      (f) => f.place.name === "Chiesa dei Santi Pietro e Paolo, Gottolengo",
    ),
    "the parish does not get a generic shop fascia",
  );
  for (const [name, id] of [
    ["IN's Mercato di Gottolengo", "go-ins-store"],
    ["Coop di Gottolengo", "go-v3096"],
  ]) {
    const f = fronts.find((f) => f.place.name === name);
    assert.ok(f, name);
    const building = data.features.find((b) => b.id === id)!;
    assert.ok(
      nearestOnLine(f.p, building.polygons![0][0]).distance < 0.01,
      `${name}: correct shell`,
    );
    const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
    const entrance: Point = [
      f.p[0] + (f.b[1] - f.a[1]) / L,
      f.p[1] - (f.b[0] - f.a[0]) / L,
    ];
    assert.ok(nav.isFree(entrance, 0.4), `${name}: free approach`);
    if (id === "go-ins-store") {
      assert.ok(
        f.p[1] > -3130,
        "IN's entrance faces the south car park, not the factory",
      );
      assert.equal(nav.groundAt(entrance), "yard", "concrete entrance apron");
      assert.equal(
        nav.groundAt([
          f.p[0] + (3 * (f.b[1] - f.a[1])) / L,
          f.p[1] - (3 * (f.b[0] - f.a[0])) / L,
        ]),
        "parking",
        "customer forecourt beyond the apron",
      );
    }
  }
});

test("Gottolengo memorial, parish and oratorio have visible facade details", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data),
    mesh = new MeshBuilder();
  const layers = new Proxy({} as Layers, { get: () => mesh });
  const labels: string[] = [],
    lettering: Parameters<Signs["add"]>[] = [];
  addGottolengoLandmarks(
    data,
    (p, lift = elevation(p)) => {
      mesh.lift = lift;
      return layers;
    },
    nav,
    {
      add: (...args: Parameters<Signs["add"]>) => {
        labels.push(args[0]);
        if (["ORATORIO", "SAN LUIGI GONZAGA"].includes(args[0]))
          lettering.push(args);
      },
    } as never,
  );
  assert.ok(labels.includes("D.O.M."));
  assert.ok(labels.includes("AI CADUTI"));
  assert.equal(lettering.length, 2, "two readable lines on the oratorio");
  const lower = lettering.find(([text]) => text === "SAN LUIGI GONZAGA")!,
    upper = lettering.find(([text]) => text === "ORATORIO")!;
  assert.ok(lower[3] + lower[8]! < upper[3], "lettering does not overlap");
  for (const [, wall, t, , width, , , out] of lettering) {
    assert.ok(t - width / 2 > 0 && t + width / 2 < wall.length);
    assert.ok(
      nav.isFree(wall.point(t, out! + 1), 0.3),
      "lettering faces the public approach, not the adjoining building",
    );
  }
  assert.equal(
    nav.isFree([-2004.8, -3918.5]),
    false,
    "memorial plinth is solid",
  );
  const approach = nav.move([-2005, -3902], -1, -4, 0.4);
  assert.ok(
    Math.hypot(approach[0] + 2006, approach[1] + 3906) < 0.1,
    "the memorial destination is outside the garden fence, on the public approach",
  );
  for (const name of [
    "Monumento ai Caduti di Gottolengo",
    "Chiesa dei Santi Pietro e Paolo, Gottolengo",
  ]) {
    const places = data.places.filter((p) => p.name === name);
    assert.equal(places.length, 1, `${name}: no duplicated destinations`);
    assert.ok(nav.isFree(places[0].point, 0.4), `${name}: free destination`);
  }
  const model = new Mesh(mesh.build());
  const windowHit = new Raycaster(
    new Vector3(-1850, elevation([-1850, -3856]) + 20, -3856),
    new Vector3(1, 0, 0),
    0,
    30,
  ).intersectObject(model)[0];
  assert.ok(windowHit?.face, "the parish upper window is visible");
  const colors = model.geometry.getAttribute("color");
  const glass = new Color("#4b5a61");
  for (const [component, expected] of [
    [0, glass.r],
    [1, glass.g],
    [2, glass.b],
  ])
    assert.ok(
      Math.abs(colors.getComponent(windowHit.face.a, component) - expected) <
        0.0001,
      "the upper window is in front of the plaster, not hidden behind it",
    );
  for (const [p, y, direction] of [
    [[-1850, -3856], 20, [1, 0]],
    [[-2004.8, -3905], 5, [0, -1]],
  ] as [Point, number, Point][]) {
    const hits = new Raycaster(
      new Vector3(p[0], elevation(p) + y, p[1]),
      new Vector3(direction[0], 0, direction[1]),
      0,
      30,
    ).intersectObject(model);
    assert.ok(hits.length, `visible landmark geometry near ${p}`);
  }
  model.geometry.dispose();
});

test("Gottolengo's square, sports hall, care home and water tower", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data),
    mesh = new MeshBuilder();
  const layers = new Proxy({} as Layers, { get: () => mesh });
  const at: At = (p, lift = elevation(p)) => {
    mesh.lift = lift;
    return layers;
  };
  const labels: string[] = [];
  const signs = { add: (text: string) => labels.push(text) } as never;
  addGottolengoSquare(data, at, nav, signs, { marks: mesh } as never);
  addGottolengoServices(data, at, nav, signs);
  for (const text of [
    "TEATRO ZANARDELLI",
    "MUNICIPIO",
    "UBI Banco di Brescia",
    "LATTE · YOGURT",
    "PALAZZETTO DELLO SPORT",
    "CENTRO SERVIZI ASSISTENZIALI",
  ])
    assert.ok(labels.includes(text), text);
  for (const name of [
    "Teatro Zanardelli",
    "Municipio di Gottolengo",
    "Piazza XX Settembre, Gottolengo",
    "Latte e Yogurt di Gottolengo",
    "Palazzetto dello Sport di Gottolengo",
    "Fondazione Centro Servizi Assistenziali Cami-Alberini Onlus",
    "Torre dell'Acquedotto di Gottolengo",
  ]) {
    const places = data.places.filter((p) => p.name === name);
    assert.equal(places.length, 1, `${name}: one destination`);
    assert.ok(nav.isFree(places[0].point, 0.4), `${name}: free destination`);
  }
  assert.equal(nav.isFree(TOWER, 0.3), false, "the tower is solid");
  for (const [from, to, what] of [
    [[-1964.5, -4563], [-1963, -4574], "sports hall"],
    [[-1424.6, -4090.4], [-1415, -4085.4], "care home"],
  ] as [Point, Point, string][]) {
    let p = from;
    for (let i = 0; i < 200; i++) {
      const [dx, dz] = [to[0] - p[0], to[1] - p[1]],
        d = Math.hypot(dx, dz);
      if (d < 0.3) break;
      p = nav.move(p, (dx / d) * 0.1, (dz / d) * 0.1, 0.35);
    }
    assert.ok(
      Math.hypot(to[0] - p[0], to[1] - p[1]) < 0.4,
      `${what}: the gate leads to the door, stopped at ${p}`,
    );
  }
  for (const f of data.features) {
    if (
      f.kind !== "road" ||
      !/^(primary|secondary|tertiary|residential|unclassified)/.test(
        f.tags.highway ?? "",
      )
    )
      continue;
    for (const line of f.lines ?? [])
      for (let i = 1; i < line.length; i++)
        for (let k = 0; k <= 10; k++) {
          const p: Point = [
            line[i - 1][0] + ((line[i][0] - line[i - 1][0]) * k) / 10,
            line[i - 1][1] + ((line[i][1] - line[i - 1][1]) * k) / 10,
          ];
          assert.ok(
            !BEDS.some((bed) => pointInPolygon(p, [bed])),
            `${f.id}: traffic crosses a bed of Via Roma at ${p}`,
          );
        }
  }
});

test("Gottolengo's middle school has its own surveyed facade and reachable forecourt", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data);
  for (const name of [
    "Scuola Media Don Luigi Sturzo",
    "Piazzale scuole di Gottolengo",
    "Fermata bus Gottolengo Centro",
  ]) {
    const places = data.places.filter((p) => p.name === name);
    assert.equal(places.length, 1, `${name}: one destination`);
    assert.equal(places[0].group, "Gottolengo");
    assert.ok(nav.isFree(places[0].point, 0.5), `${name}: reachable`);
  }
  for (const id of SCHOOL_BLOCKS) {
    const block = data.features.find((f) => f.id === id)!;
    assert.equal(landmarkStyle(block)?.windows, "none", "no domestic shutters");
    assert.deepEqual(
      block.polygons,
      extract("gottolengo").features.find((f) => f.id === id)!.polygons,
      "keep the surveyed school footprint",
    );
  }
  const mesh = new MeshBuilder();
  const layers = new Proxy({} as Layers, { get: () => mesh });
  const labels: string[] = [];
  addGottolengoSchool(
    data,
    (_p, lift = 0) => {
      mesh.lift = lift;
      return layers;
    },
    nav,
    { add: (text: string) => labels.push(text) } as never,
    { marks: new MeshBuilder() },
  );
  assert.ok(labels.includes("SCUOLA MEDIA DON LUIGI STURZO"));
  const facade = new Mesh(mesh.build());
  const window = new Raycaster(
    new Vector3(-1995, elevation([-1985, -3711]) + 11, -3712.2),
    new Vector3(1, 0, 0),
  ).intersectObject(facade);
  assert.ok(window.length, "the third floor has a modelled window");
  facade.geometry.dispose();
});

test("school and forecourt bays leave pavements, entrances and vehicle aisles clear", () => {
  const nav = new Navigation(gambara());
  for (const {
    point: [x, z],
    heading: h,
  } of SCHOOL_BAYS)
    for (const u of [-1.1, 0, 1.1])
      for (const v of [-2.6, 0, 2.6]) {
        const p: Point = [
          x + u * Math.cos(h) + v * Math.sin(h),
          z - u * Math.sin(h) + v * Math.cos(h),
        ];
        assert.ok(nav.isFree(p, 0.15), `bay at ${p}`);
        assert.ok(nav.roadClearance(p) > 0.2, `aisle clear at ${p}`);
        assert.ok(
          ["parking", "asphalt"].includes(nav.groundAt(p)),
          `paving at ${p}`,
        );
      }
  const entered = nav.move([-1990, -3708], 3, 0, 0.4);
  assert.ok(Math.hypot(entered[0] + 1987, entered[1] + 3708) < 0.1);
  let position: Point = [-1987, -3708];
  for (const end of [
    [-1984, -3750],
    [-1987.3, -3766.18],
    [-1990, -3788],
    [-1998.1, -3819.77],
  ] as Point[]) {
    position = nav.move(
      position,
      end[0] - position[0],
      end[1] - position[1],
      0.35,
    );
    assert.ok(
      Math.hypot(position[0] - end[0], position[1] - end[1]) < 0.1,
      `walk from the school through the forecourt to ${end}`,
    );
  }
  const west = nav.move([-2010, -3784.22], -8.68, 0, 0.35);
  assert.ok(
    Math.abs(west[0] + 2018.68) < 0.1,
    "west stop is not behind a fence",
  );
});

test("Italmark, Dion and the fruit shop have reachable dedicated shop fronts", () => {
  const data = gambara(),
    nav = new Navigation(data);
  const fronts = planShops(data, nav);
  for (const name of ["Italmark", "Dion", "Pakminimarket Ortofrutta"]) {
    const front = fronts.find((f) => f.place.name === name);
    assert.ok(front, `${name} has a facade, not only a map marker`);
    const length = Math.hypot(front.b[0] - front.a[0], front.b[1] - front.a[1]);
    const p: Point = [
      front.p[0] + (front.b[1] - front.a[1]) / length,
      front.p[1] - (front.b[0] - front.a[0]) / length,
    ];
    assert.ok(nav.isFree(p, 0.3), `${name} entrance`);
  }
  assert.equal(
    data.places.filter((p) => /Pakminimarket/.test(p.name)).length,
    1,
  );
});

test("Mangeri parking bays and parked cars stay inside the surveyed car park", () => {
  const data = gambara(),
    nav = new Navigation(data);
  const traffic = new Traffic(new Scene(), new RoadGraph(data.features), nav);
  for (const bay of MANGERI_BAYS) {
    assert.equal(nav.groundAt(bay.point), "parking");
    for (const p of bodyPoints(bay.point, bay.heading, 4.5))
      assert.equal(nav.groundAt(p), "parking", `${p} stays on the car park`);
  }
  for (const car of MANGERI_CARS)
    assert.ok(traffic.park(...car), `car fits its bay at ${car[2]}`);
  assert.ok(nav.isFree([9175, 3717.5], 1), "north aisle");
  assert.ok(nav.isFree([9175, 3732.5], 1), "south aisle");
});

test("Torre Mangeri is surveyed, modelled and connected to Asola", () => {
  const data = gambara(),
    nav = new Navigation(data);
  loadTerrain(data.terrain);
  const tower = data.features.find((f) => f.tags.name === "Torre Mangeri");
  assert.ok(tower);
  assert.ok(parseFloat(tower.tags.height) > 14);
  const destination = data.places.find(
    (p) => p.name === "Torre Mangeri",
  )!.point;
  assert.equal(
    data.homes!.find((h) => inBoundary(destination, h.boundary))?.name,
    "Casalmoro",
  );
  const route = new RoadGraph(data.features).route([9317, 3466], destination);
  assert.ok(
    route.length > 10,
    "a connected route, not a straight invented strip",
  );
  for (let i = 1; i < route.length; i++) {
    const [a, b] = [route[i - 1], route[i]];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
    for (let j = 0; j <= n; j++) {
      const p: Point = [
        a[0] + ((b[0] - a[0]) * j) / Math.max(n, 1),
        a[1] + ((b[1] - a[1]) * j) / Math.max(n, 1),
      ];
      assert.ok(inBoundary(p, data.boundary), `boundary at ${p}`);
      assert.ok(nav.isFree(p, 0.6), `open road at ${p}`);
    }
  }
  const mesh = new MeshBuilder();
  const layers = new Proxy({} as Layers, { get: () => mesh });
  addRuralSites(data, (_, lift = 0) => {
    mesh.lift = lift;
    return layers;
  });
  const geometry = mesh.build(),
    model = new Mesh(geometry);
  for (const f of [tower, data.features.find((f) => f.id === "v3657")!]) {
    const ring = f.polygons![0][0].slice(0, -1);
    const p = ring.reduce<Point>(
      (p, q) => [p[0] + q[0] / ring.length, p[1] + q[1] / ring.length],
      [0, 0],
    );
    assert.ok(
      new Raycaster(
        new Vector3(p[0], elevation(p) + 30, p[1]),
        new Vector3(0, -1, 0),
      ).intersectObject(model).length,
      `roof at ${p}`,
    );
  }
  geometry.dispose();
});

test("surveyed road signs and speed cameras leave the carriageways clear", () => {
  const data = gambara(),
    nav = new Navigation(data);
  const fixtures = roadsideFixtures(data, nav);
  assert.ok(fixtures.some((f) => f.kind === "camera"));
  assert.ok(fixtures.some((f) => f.kind === "stop"));
  assert.ok(fixtures.some((f) => f.kind === "give_way"));
  for (const [i, f] of fixtures.entries()) {
    assert.ok(nav.isFree(f.point, 0.4));
    assert.ok(nav.roadClearance(f.point) > 0.5);
    assert.ok(inBoundary(f.point, data.boundary));
    assert.ok(
      fixtures
        .slice(0, i)
        .every(
          (g) =>
            Math.hypot(f.point[0] - g.point[0], f.point[1] - g.point[1]) > 1,
        ),
    );
  }
});

test("Gottolengo is the neighbouring surveyed town, not Solesino", () => {
  const town = extract("gottolengo"),
    data = gambara();
  const centre = project(10.2698286, 45.2910328);
  assert.equal(town.metadata.relation, 44634);
  assert.ok(inBoundary(centre, data.boundary));
  assert.ok(!inBoundary(project(11.7405, 45.1791), data.boundary));
  assert.ok(town.features.some((f) => f.kind === "building"));
  assert.ok(town.features.some((f) => f.kind === "surface"));
  assert.ok(
    data.places.some(
      (p) => p.name === "Gottolengo" && p.group === "Gottolengo",
    ),
  );
  assert.equal(
    data.terrain!.columns,
    extract(TOWN_LIST.at(-1)!.id).terrain!.columns,
  );
  const terrain = data.terrain!;
  const rows = terrain.deltas.length / terrain.columns;
  assert.ok(terrain.origin[0] <= data.bounds[0]);
  assert.ok(terrain.origin[1] <= data.bounds[1]);
  assert.ok(
    terrain.origin[0] + (terrain.columns - 1) * terrain.step >= data.bounds[2],
  );
  assert.ok(terrain.origin[1] + (rows - 1) * terrain.step >= data.bounds[3]);
});

test("draping ends on slivers and on the step of the churchyard", () => {
  loadTerrain(gambara().terrain);
  const b = new MeshBuilder();
  b.drape = elevation;
  b.tri([440, 0, -5], [520, 0, 40], [480, 0, 17.5], "#fff");
  assert.ok(b.empty);
  b.cap(
    [
      [
        [440, -5],
        [520, -5],
        [520, 40],
        [440, 40],
        [440, -5],
      ],
    ],
    0,
    "#fff",
  );
  const count = b.build().attributes.position.count / 3;
  assert.ok(count > 50 && count < 60000, `${count}`);
  assert.ok(elevation([480, 6]) - elevation([480, 0]) > 1);
  loadTerrain(undefined);
});

test("start, monuments, shops and colours sit on the surveyed town", () => {
  const data = gambara();
  const nav = new Navigation(data);
  assert.ok(nav.isFree(START.point));
  assert.match(nav.street(START.point), /Marconi/);
  for (const p of [...data.places.map((p) => p.point), ...SHRINES])
    assert.ok(inBoundary(p, data.boundary), `${p}`);
  assert.equal(
    new Set(data.places.map((p) => p.name)).size,
    data.places.length,
  );
  for (const [x, z] of SEEN) assert.ok(nav.heightAt([x, z]), `${x},${z}`);
  const castle = data.features.find(
    (f) => f.kind === "building" && landmarkStyle(f)?.as === "house",
  );
  assert.ok(castle);
  const fronts = planShops(data, nav);
  const names = fronts.map((f) => f.place.name);
  for (const name of ["Forneria Donelli", "JCN Informatica", "Officina Cigala"])
    assert.ok(names.includes(name), name);
  // The cannon's square is open towards Via Fiume.
  assert.ok(nav.move([232, 365], -6, 0)[0] < 226.5);
});

test("the square is level, the steps climb and the moat keeps people out", () => {
  const data = extract("world");
  loadTerrain(data.terrain);
  const nav = new Navigation(data);
  // Piazza Venticinque Aprile, across and along.
  const square: Point[] = [
    [136, -85],
    [125, -100],
    [111, -115],
    [113, -95],
  ];
  for (const a of square)
    for (const b of square) {
      if (a === b) continue;
      const rise = Math.abs(elevation(a) - elevation(b));
      assert.ok(
        rise / Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.03,
        `${a} ${b}`,
      );
    }
  const walk = (from: Point, to: Point) => {
    let p = from;
    const l = Math.hypot(to[0] - from[0], to[1] - from[1]);
    for (let d = 0; d < l; d += 0.1)
      p = nav.move(
        p,
        ((to[0] - from[0]) / l) * 0.1,
        ((to[1] - from[1]) / l) * 0.1,
        0.32,
      );
    return Math.hypot(p[0] - to[0], p[1] - to[1]);
  };
  assert.ok(walk([446, 22], [457, 20]) < 0.5, "front steps");
  assert.ok(walk([-356, -589], [-307, -606]) < 0.5, "cemetery porch");
  // From the lanes outside the castle, over the moat and into its grounds.
  const crossings: [Point, Point][] = [
    [
      [666, -113],
      [666, -132],
    ],
    [
      [690, -113],
      [690, -132],
    ],
    [
      [729, -150],
      [710, -150],
    ],
  ];
  for (const [lane, garden] of crossings) {
    assert.ok(nav.isFree(lane) && nav.isFree(garden), "both banks are open");
    assert.ok(walk(lane, garden) > 9, `moat from ${lane}`);
    assert.ok(walk(garden, lane) > 9, `moat from ${garden}`);
  }
});

test("roundabouts, supermarkets and the memorial square match the town", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data);
  const rounds = roundabouts(data.features);
  assert.equal(rounds.length, 59);
  for (const r of rounds)
    for (const p of r.outline(0))
      assert.ok(nav.isFree(p, 1), `ring of ${r.centre} at ${p}`);

  const type = (name: string) => data.places.find((p) => p.name === name)?.type;
  assert.equal(type("Farmacia Insieme"), undefined);
  assert.equal(type("Conad"), "supermarket");
  assert.equal(type("Supermercati Peroni"), "supermarket");
  assert.equal(type("Esso"), "fuel");
  assert.equal(type("Tamoil"), "fuel");

  for (const [a, b] of LEDGES) nav.addWall(a, b);
  const walk = (from: Point, to: Point) => {
    const l = Math.hypot(to[0] - from[0], to[1] - from[1]);
    let p = from;
    for (let d = 0; d < l; d += 0.1)
      p = nav.move(
        p,
        ((to[0] - from[0]) / l) * 0.1,
        ((to[1] - from[1]) / l) * 0.1,
        0.32,
      );
    return Math.hypot(p[0] - to[0], p[1] - to[1]);
  };
  assert.ok(walk([524, 4], [521, 16]) > 4, "wall towards the main road");
  assert.ok(walk([540, 34], [525, 30]) > 4, "wall towards the school");
  assert.ok(walk([540, 17], [520, 11.5]) < 0.5, "ramp");
  assert.ok(walk([519, 50], [519, 30]) < 0.5, "southern side");
});

test("the companies stand on their own buildings", () => {
  const data = gambara();
  for (const [name, id] of [
    ["Aliprandi Beverage, sede amministrativa", "v3327"],
    ["Aliprandi Beverage, sede logistica", "v2601"],
    ["Z. Ebano Arredamenti", "v349"],
    ["Luca's Moda", "v2027"],
  ]) {
    const place = data.places.find((p) => p.name === name)!;
    const near = data.features
      .filter((f) => f.kind === "building")
      .map((f) => ({
        id: f.id,
        d: nearestOnLine(place.point, f.polygons![0][0]).distance,
      }))
      .sort((a, b) => a.d - b.d)[0];
    assert.equal(near.id, id, name);
    assert.ok(near.d < 12, `${name}: ${near.d} m`);
  }
});

test("traffic waits at both red lights and moves on with the green", () => {
  for (let t = 0; t < 80; t += 0.5)
    assert.ok([light("main", t), light("cross", t)].includes("red"), `${t}`);
  const data = gambara();
  loadTerrain(data.terrain);
  const graph = new RoadGraph(data.features);
  const nav = new Navigation(data);
  const signals = approaches(graph);
  type Driver = {
    edge: (typeof graph.edges)[number];
    t: number;
    speed: number;
    vehicle: Vehicle;
  };
  for (const { p } of JUNCTIONS) {
    const traffic = new Traffic(new Scene(), graph, nav);
    // Greetings are drawn on a canvas.
    Object.assign(traffic, { quiet: Infinity });
    const drivers = (traffic as unknown as { drivers: Driver[] }).drivers;
    const before = new Map<Driver, number>();
    let waited = 0,
      crossed = 0;
    // Five minutes, or up to twenty where a single quiet street has a light.
    for (
      let i = 0;
      i < 6000 || ((crossed <= 5 || waited <= 20) && i < 24000);
      i++
    ) {
      traffic.seconds = i / 20;
      const player = { position: [p[0] - 12, p[1] + 12], speed: 0 };
      traffic.update(1 / 20, player as never, 200);
      for (const d of drivers) {
        const signal = signals.get(d.edge);
        const room =
          signal?.junction === p
            ? d.edge.length - d.t + signal.left - d.vehicle.spec.length / 2
            : -Infinity;
        const last = before.get(d) ?? -Infinity;
        const shown = signal && light(signal.road, traffic.seconds);
        if (last > 0 && room <= 0 && room > -5) {
          assert.notEqual(shown, "red", `through the red at ${p}, ${i / 20} s`);
          crossed++;
        }
        if (shown === "red" && room > 0 && room < 8 && d.speed < 0.2) waited++;
        before.set(d, room);
      }
    }
    assert.ok(waited > 20, `${waited} waiting at ${p}`);
    assert.ok(crossed > 5, `${crossed} crossing at ${p}`);
  }
});

test("a patrol leaves the station now and then, one at a time", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const graph = new RoadGraph(data.features);
  const traffic = new Traffic(new Scene(), graph, new Navigation(data));
  Object.assign(traffic, { quiet: Infinity });
  const patrols = () => traffic.drivers.filter((d) => d.patrol);
  const run = (seconds: number, position: Point) => {
    let farthest = 0;
    for (let i = 0; i < seconds * 20; i++) {
      traffic.update(1 / 20, { position, speed: 0 } as never, 0);
      assert.ok(patrols().length <= 1);
      for (const d of patrols())
        farthest = Math.max(
          farthest,
          Math.hypot(
            d.vehicle.position[0] - STATION[0],
            d.vehicle.position[1] - STATION[1],
          ),
        );
    }
    return farthest;
  };
  run(20, [900, 0]);
  assert.equal(patrols().length, 0, "nobody there to see it");
  assert.ok(run(60, [STATION[0], STATION[1] + 12]) > 80, "goes on its rounds");
  traffic.reset();
  assert.equal(patrols().length, 0);
});

test("a blue bus passes now and then, calling at the stops on its side", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const graph = new RoadGraph(data.features);
  const lines = busLines(graph);
  assert.deepEqual(
    lines.map((l) => l.to),
    [
      "Mantova",
      "Brescia",
      "Cadimarco",
      "Asola",
      "Gambara",
      "Gambara",
      "Gottolengo",
      "Gambara",
      "Brescia",
    ],
  );
  const served = new Set(
    lines.slice(2).flatMap((l) => l.calls.map((c) => c.p)),
  );
  assert.deepEqual(
    STOPS.filter((s) => served.has(s.p))
      .map((s) => s.name)
      .sort(),
    [
      "CADIMARCO",
      "CADIMARCO CHIESA",
      "FIESSE CENTRO",
      "GHEDI PIAZZA ROMA",
      "GOTTOLENGO CENTRO",
      "GOTTOLENGO CENTRO",
      "SAN PIETRO",
      "SERIOLE",
      "VIA CADIMARCO",
      "VIA CARDUCCI PONTE",
      "VIA CARDUCCI PONTE",
      "VIA SAN ROCCO",
      "VIA ZANARDELLI",
      "VIALE DELLA VITTORIA",
      "VIALE DELLA VITTORIA",
    ],
    "every neighbouring town's stop is served in the correct direction",
  );
  for (const { calls } of lines.slice(0, 2))
    assert.deepEqual(
      calls.map((c) => c.name).sort(),
      ["FARMACIA", "PIAZZA XXV APRILE"],
      "every stop is served from the right side",
    );
  const traffic = new Traffic(new Scene(), graph, new Navigation(data));
  Object.assign(traffic, { quiet: Infinity });
  const buses = () => traffic.drivers.filter((d) => d.line);
  const stood = new Set<string>();
  let trips = 0,
    before = 0;
  // Watched from between the two stops.
  for (let i = 0; i < 400 * 20; i++) {
    traffic.update(1 / 20, { position: [350, 60], speed: 0 } as never, 0);
    const now = buses();
    assert.ok(now.length <= 1);
    if (now.length > before) trips++;
    before = now.length;
    for (const d of now) {
      const near = STOPS.find(
        ({ p }) =>
          Math.hypot(
            d.vehicle.position[0] - p[0],
            d.vehicle.position[1] - p[1],
          ) < 14,
      );
      if (near && d.halted > 0 && d.speed === 0) stood.add(near.name);
    }
  }
  assert.ok(trips >= 2, `${trips} trips`);
  assert.equal(stood.size, 2, [...stood].join());
  traffic.reset();
  assert.equal(buses().length, 0);
});

test("the market of Ghedi leaves the streets free, and stands on its own day", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data),
    graph = new RoadGraph(data.features);
  const cars = new Traffic(new Scene(), graph, nav).vehicles;
  const lanes = graph.out.flat().filter((e) => e.traffic);
  const centres = GHEDI_STALLS.map(([x, z]): Point => [x, z]);
  for (const [x, z, w, d, heading] of GHEDI_STALLS) {
    const [dx, dz] = [Math.sin(heading), Math.cos(heading)];
    for (const s of [-w / 2, 0, w / 2])
      for (const o of [-d / 2, 0, d / 2]) {
        const p: Point = [x + dz * s + dx * o, z - dx * s + dz * o];
        assert.ok(nav.isFree(p, 0.1), `${p} is free`);
        assert.ok(
          lanes.every(
            (e) => nearestOnLine(p, [e.a, e.b]).distance > e.width / 2,
          ),
          `${p} is off the lanes`,
        );
        assert.ok(
          cars.every((c) => c.distance(p) > 0.1),
          `${p}: no car`,
        );
      }
  }
  const [gambaraMarket, ghedi] = createMarkets(new Scene(), nav);
  const solid = () => centres.filter((p) => !nav.isFree(p, 0.1)).length;
  gambaraMarket.open = true;
  assert.equal(solid(), 0, "the stalls of Gambara are elsewhere");
  ghedi.open = true;
  assert.ok(solid() > 40, `${solid()} stalls`);
  ghedi.open = false;
  assert.equal(solid(), 0);
});

test("Parco Breda has its fountain and hedges, open at the paths", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data);
  const names = data.places.map((p) => p.name);
  assert.ok(names.includes("Parco Breda"));
  assert.ok(names.includes("Fontana del Parco Avis"));
  assert.ok(!names.some((n) => n.includes("Spolt")));
  assert.ok(nav.isFree(BREDA, 5), "nothing else where the basin is");
  assert.ok(
    data.trees.every((p) => Math.hypot(p[0] - BREDA[0], p[1] - BREDA[1]) > 6),
  );
  const paths = data.features.filter((f) => f.tags.highway === "footway");
  for (const [a, b] of HEDGES) {
    assert.ok(nav.roadClearance(a) > 0.3 && nav.roadClearance(b) > 0.3);
    for (let k = 0; k <= 40; k++) {
      const p: Point = [
        a[0] + ((b[0] - a[0]) * k) / 40,
        a[1] + ((b[1] - a[1]) * k) / 40,
      ];
      for (const f of paths)
        for (const line of f.lines!)
          assert.ok(nearestOnLine(p, line).distance > 1, `path free at ${p}`);
    }
  }
});

test("portico and small trees are where people expect them", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data);
  // Under the arches of Palazzo Lorenzetti, from the courtyard.
  for (const p of [
    [366, 30],
    [366, 26.4],
    [376, 26.4],
    // Through the brick arches, on the side of the town hall.
    [368, 58],
    [368, 56],
    [368, 54.5],
  ] as Point[])
    assert.ok(nav.isFree(p, 0.35), `portico at ${p}`);
  const green = data.features.find((f) => f.id === "w34")!.polygons![0];
  for (const p of SAPLINGS) assert.ok(pointInPolygon(p, green), `${p}`);
  const names = data.places.map((p) => p.name);
  assert.ok(names.includes("Asilo Margherita"));
  assert.ok(names.includes("Oratorio Femminile e Asilo San Giuseppe"));
});

test("the Madonnina is a shrine in its garden, with a speed camera nearby", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data);
  assert.ok(!data.features.some((f) => f.id === "v1211"));
  assert.equal(nav.heightAt(MADONNINA), 0);
  assert.ok(nav.isFree(SPEED_CAMERA, 0.4));
  assert.ok(nav.roadClearance(SPEED_CAMERA) > 0.2);
  assert.ok(data.places.some((p) => p.name === "Santella della Madonnina"));
});

test("a chapel with the Madonna stands in the open at the corner of Parco Breda", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data);
  for (const id of ["v3692", "f3840", "f8059"])
    assert.ok(!data.features.some((f) => f.id === id), id);
  assert.equal(nav.heightAt(CHAPEL), 0, "no house in its place");
  assert.ok(data.places.some((p) => p.name === "Madonnina del Parco Breda"));
  // From the crossroads up to the chapel, with no fence in between.
  const [x, z] = nav.move([715, 162], -6, -2);
  assert.ok(Math.hypot(x - 709, z - 160) < 0.1, `stopped at ${x}, ${z}`);
});

test("water and dairy kiosks face the car park, Maestrale is open to the west", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data);
  const place = (name: string) => data.places.find((p) => p.name === name)!;
  for (const [name, p] of [
    ["Punto Acqua", WATER],
    ["Distributore latte, yogurt, prodotti delle cascine", DAIRY],
  ] as const) {
    const { point } = place(name);
    assert.ok(Math.hypot(point[0] - p[0], point[1] - p[1]) < 1, name);
    assert.equal(nav.heightAt(p), 0);
    assert.ok(
      data.trees.every((t) => Math.hypot(t[0] - p[0], t[1] - p[1]) > 3),
    );
    // Up to the counter from the car park.
    const at = nav.move([p[0], 185], 0, p[1] - 1.6 - 185);
    assert.ok(Math.abs(at[1] - (p[1] - 1.6)) < 0.1, `${name}: ${at}`);
  }
  assert.ok(!data.places.some((p) => p.name === "Ristorante Maestrale"));
  const door = nav.move([-199, 237.5], 8.8, 0);
  assert.ok(door[0] > -190.4, `stopped at ${door}`);
  assert.ok(nav.heightAt([-187, 235]) > 3 && nav.heightAt([-180, 221]) > 2.5);
});

test("ditches that run underground are not drawn", () => {
  const data = gambara();
  const near = (name: string, p: Point) =>
    Math.min(
      ...data.features
        .filter((f) => f.kind === "waterway" && f.tags.name === name)
        .flatMap((f) => f.lines!.map((l) => nearestOnLine(p, l).distance)),
    );
  assert.ok(near("Seriola Scamuzzina", [-193.5, 238]) > 200, "under the town");
  assert.ok(near("Seriola Scamuzzina", [-453.7, -416.6]) < 1, "in the fields");
  assert.ok(near("Vaso Gambarella Bassa", [690.3, 1874.5]) < 1);
});

test("the sign of a stop tells when the bus really comes", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const graph = new RoadGraph(data.features),
    nav = new Navigation(data);
  assert.equal(stopNear([350, 60]), null);
  for (const { name, p } of STOPS) {
    assert.equal(stopNear([p[0] + 1, p[1]])?.p, p);
    const traffic = new Traffic(new Scene(), graph, nav);
    Object.assign(traffic, { quiet: Infinity });
    const told: number[] = [];
    let came = 0;
    for (let i = 0; i < 400 * 20 && !came; i++) {
      traffic.seconds = i / 20;
      traffic.update(1 / 20, { position: p, speed: 0 } as never, 0);
      const bus = traffic.nextBus(p);
      assert.ok(bus, `${name}: always announced`);
      told.push(bus.seconds);
      if (bus.seconds === 0) came = i / 20;
    }
    assert.ok(came, `${name}: a bus came`);
    const off = told.map((s, i) => Math.abs(i / 20 + s - came));
    assert.ok(Math.max(...off) < 25, `${name}: ${Math.max(...off)} s off`);
    const there = traffic.drivers.find((d) => d.line)!.vehicle.position;
    assert.ok(Math.hypot(there[0] - p[0], there[1] - p[1]) < 14, name);
  }
  assert.equal(
    arrival("Brescia", 72),
    "Bus per Brescia · tra circa 1 min 15 s",
  );
  assert.equal(arrival("Brescia", 60), "Bus per Brescia · tra circa 1 min");
  assert.equal(arrival("Brescia", 3), "Bus per Brescia · in arrivo");
  assert.equal(arrival("Brescia", 0), "Bus per Brescia · in fermata");
});

test("bus stops are off the carriageway, at the pharmacy and in the square", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data);
  for (const { name, p } of [...STOPS, ...OTHER_STOPS]) {
    assert.ok(nav.isFree(p, 0.5), `${name} is not inside a building`);
    assert.ok(nav.roadClearance(p) > 0.2, `${name} at ${p} is off the road`);
  }
  const names = data.places.map((p) => p.name);
  assert.ok(names.includes("Fermata bus Farmacia"));
  assert.ok(names.includes("Fermata bus Piazza XXV Aprile"));
});

test("Via Roma bus shelter has a roof and keeps both boarding approaches clear", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data),
    mesh = new MeshBuilder(),
    layers = new Proxy({} as Layers, { get: () => mesh });
  addStops(
    (p) => {
      mesh.lift = elevation(p);
      return layers;
    },
    nav,
    { add() {} } as never,
  );
  const shelter = STOPS.find(
    (s) => s.name === "GOTTOLENGO CENTRO" && s.shelter,
  );
  assert.ok(shelter, "the plaza stop has a shelter, not just a pole");
  const { p, heading, setback = 0 } = shelter,
    forward: Point = [Math.sin(heading), Math.cos(heading)],
    centre: Point = [p[0] - forward[0] * setback, p[1] - forward[1] * setback],
    model = new Mesh(mesh.build());
  assert.ok(
    new Raycaster(
      new Vector3(centre[0], elevation(centre) + 4, centre[1]),
      new Vector3(0, -1, 0),
      0,
      2,
    ).intersectObject(model).length,
    "the shelter roof is actually modelled",
  );
  assert.ok(nav.roadClearance(centre) > 0.9, "roof is behind the kerb");
  for (const stop of STOPS.filter((s) => s.name === "GOTTOLENGO CENTRO")) {
    const from: Point = [
        stop.p[0] + Math.sin(stop.heading) * 2,
        stop.p[1] + Math.cos(stop.heading) * 2,
      ],
      reached = nav.move(from, stop.p[0] - from[0], stop.p[1] - from[1], 0.3);
    assert.ok(
      Math.hypot(reached[0] - stop.p[0], reached[1] - stop.p[1]) < 0.05,
      "shelter walls do not block boarding",
    );
  }
  const from: Point = [p[0] + forward[0], p[1] + forward[1]],
    inside: Point = [
      centre[0] + forward[0] * 0.2,
      centre[1] + forward[1] * 0.2,
    ],
    reached = nav.move(from, inside[0] - from[0], inside[1] - from[1], 0.25);
  assert.ok(
    Math.hypot(reached[0] - inside[0], reached[1] - inside[1]) < 0.05,
    "people can enter the shelter from the boarding point",
  );
  model.geometry.dispose();
});

test("no wall stands between Elettrauto Ghidelli and the road", () => {
  const nav = new Navigation(gambara());
  for (const x of [-108.7, -95.7])
    assert.ok(nav.move([x, 215], 0, 4)[1] > 218, `gate at ${x}`);
});

test("NBA Batterie are factories, and the recycling centre can be entered", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data);
  for (const id of ["v391", "v2597", "v2429"])
    assert.equal(
      data.features.find((f) => f.id === id)?.tags.building,
      "industrial",
      id,
    );
  for (const p of [
    [1185, 341],
    [1200, 352],
  ] as Point[])
    assert.ok(nav.isFree(p, 0.5), `recycling centre at ${p}`);
  assert.ok(nav.heightAt([1014, 435]) > 0, "nobody walks on the tank");
});

test("the gates of Asilo Mettica are open, the railing beside them is not", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data);
  const layers = Object.fromEntries(
    ["plain", "plaster", "brick", "roof", "opening", "rail", "detail"].map(
      (name) => [name, new MeshBuilder()],
    ),
  ) as Layers;
  addSchools(() => layers, nav, { add() {} } as never);
  const walk = (x: number) => {
    let p: Point = [x, -1829];
    for (let i = 0; i < 36; i++) p = nav.move(p, 0, -0.25);
    return p[1];
  };
  assert.ok(walk(3144.5) < -1837, "main gate");
  assert.ok(walk(3139.8) < -1837, "small gate");
  assert.ok(walk(3125) > -1833, "railing");
  assert.ok(nav.isFree([2776, -1840], 0.5), "way into Ostello Corvione");
});

test("cars park at the pharmacy clear of the buses, and Bar Caffè is on the corner", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data);
  const graph = new RoadGraph(data.features);
  const traffic = new Traffic(new Scene(), graph, nav);
  Object.assign(traffic, { quiet: Infinity });
  const parked = PHARMACY_CARS.map((spot) => traffic.park(...spot));
  for (const [i, vehicle] of parked.entries()) {
    assert.ok(vehicle, `${PHARMACY_CARS[i][2]} is free`);
    const { length } = vehicle.spec;
    assert.ok(
      nav.heightAt(vehicle.world(0, length / 2 + 2.2)),
      "nose to the wall",
    );
    for (const { a, b, width } of busLines(graph).flatMap((l) => l.edges))
      for (const end of [-length / 2, 0, length / 2])
        assert.ok(
          nearestOnLine(vehicle.world(0, end), [a, b]).distance >
            Math.min(width / 2, 3.6),
          `${PHARMACY_CARS[i][2]} leaves the lane to the buses`,
        );
  }
  const bar = data.places.find((p) => p.name === "Bar Caffè");
  assert.ok(bar && nav.isFree(bar.point, 0.5));
  const [, corner] = CAFFE;
  assert.ok(Math.hypot(bar.point[0] - corner[0], bar.point[1] - corner[1]) < 3);
});

test("the houses by the cannon have a garden and the cannon stands on a kerb", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data);
  for (const p of [
    [182.5, 372],
    [205, 363],
    [214, 372],
  ] as Point[])
    assert.equal(nav.groundAt(p), "green", `garden at ${p}`);
  assert.equal(nav.groundAt([226.2, 366]), "pavement");
  assert.ok(elevation([226.2, 366]) - elevation([221.5, 366]) > 0.08);
  assert.ok(nav.move([221, 366], 5.2, 0)[0] > 226, "one can step onto it");
});

test("ditches run on one side of the road and join up", () => {
  const data = gambara();
  const nav = new Navigation(data);
  const ditches: Ditches = JSON.parse(
    readFileSync("public/data/ditches.json", "utf8"),
  );
  addDitches(data, ditches);
  const wet = new Navigation(data);
  assert.ok(ditches.roadside.length > 300);
  const canals = data.features
    .filter((f) => f.kind === "water")
    .flatMap((f) => f.polygons!);
  const middles = (lines: Point[][]) =>
    lines.flatMap((line) =>
      line.slice(1).map((b, i): [Point, Point[]] => {
        const a = line[i];
        return [
          [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
          [a, b],
        ];
      }),
    );
  const all = middles(ditches.roadside);
  let along = 0;
  for (const [p, [a, b]] of all) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // The verges inside the air base have none.
    if (inBase(a) || inBase(b)) continue;
    // Water goes on in a pipe under roads and entrances.
    const culvert = nav.roadClearance(p) <= 0.5 || nav.paved(p);
    if (!culvert && !nav.wet(p))
      assert.ok(
        wet.inDitch(p) && wet.isFree(p, 0.45, true),
        `cannot be crossed at ${p}`,
      );
    if (nav.roadClearance(p) < 0) assert.ok(!wet.inDitch(p), `on road ${p}`);
    if (length < 20) continue;
    along++;
    const [x, z] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const twin = all.some(
      ([q, [c, d]]) =>
        Math.hypot(q[0] - p[0], q[1] - p[1]) < 11 &&
        q !== p &&
        Math.abs((d[0] - c[0]) * x + (d[1] - c[1]) * z) >
          0.9 * Math.hypot(d[0] - c[0], d[1] - c[1]) &&
        Math.abs((q[0] - p[0]) * z - (q[1] - p[1]) * x) > 2,
    );
    assert.ok(!twin, `two ditches side by side at ${p}`);
  }
  assert.ok(along > 500);
  // Surveyed lines no longer repeat the canals.
  for (const [p] of middles(ditches.streams.flatMap((f) => f.lines)))
    assert.ok(
      !canals.some(
        (polygon) =>
          pointInPolygon(p, polygon) &&
          nearestOnLine(p, polygon[0]).distance > 1,
      ),
      `ditch drawn over a canal at ${p}`,
    );
});

test("the geese have grass to walk on, across from the Madonna della Neve", () => {
  const nav = new Navigation(gambara());
  const middle: Point = [832, -190];
  assert.ok(pointInPolygon(middle, [GEESE]) && nav.isFree(middle));
  assert.equal(nav.groundAt(middle), "green");
  for (const p of GEESE)
    assert.ok(!nav.wet(p) && nav.roadClearance(p) > 0, `${p} is not grass`);
  assert.ok(nav.wet(POND.centre), "the river is to the west");
});

test("the neighbouring towns join Gambara without changing it", () => {
  const alone = extract("world"),
    data = gambara();
  loadTerrain(data.terrain);
  const ids = data.features.map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length, "no feature twice");
  retouch(alone);
  const kept = new Set(ids);
  assert.ok(alone.features.every((f) => kept.has(f.id)));
  assert.ok(Math.abs(data.areaKm2 - 248.3) < 0.5, `${data.areaKm2} km²`);
  assert.equal(
    new Set(data.places.map((p) => p.name)).size,
    data.places.length,
  );

  // The ground of Gambara is where it was.
  const spots: Point[] = [START.point, [350, 60], [-1500, 1500], [1500, 0]];
  const joined = spots.map((p) => elevation(p));
  loadTerrain(alone.terrain);
  for (const [i, p] of spots.entries())
    assert.ok(Math.abs(elevation(p) - joined[i]) < 0.3, `ground at ${p}`);
  loadTerrain(data.terrain);

  const nav = new Navigation(data);
  assert.equal(nav.street([2700, 2100]), "Campagna di Fiesse");
  assert.equal(nav.street([-1500, 1500]), "Campagna di Gambara");
  for (const { name, point } of data.places.filter((p) => p.group)) {
    const spot = nav.safeDestination(point);
    assert.ok(spot, name);
    const off = Math.hypot(spot[0] - point[0], spot[1] - point[1]);
    assert.ok(off < 60, `${name}: ${off} m away`);
  }
});

for (const [name, destination, crossedTowns] of [
  ["Asola", [9317, 3466], ["Gambara", "Remedello", "Asola"]],
  ["Fiesse", [2703, 2592], ["Gambara", "Fiesse"]],
  ["Gottolengo", [-1848, -3984], ["Gambara", "Gottolengo"]],
] as const)
  test(`the road from Gambara to ${name} is open and even across the borders`, () => {
    const data = gambara();
    loadTerrain(data.terrain);
    const nav = new Navigation(data);
    const route = new RoadGraph(data.features).route(START.point, [
      ...destination,
    ]);
    assert.ok(route.length > 10);
    let before = elevation(route[0]),
      since = 0,
      town = "";
    const crossed: string[] = [];
    for (let i = 1; i < route.length; i++) {
      const [a, b] = [route[i - 1], route[i]];
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
      for (let k = 1; k <= n; k++) {
        const p: Point = [
          a[0] + ((b[0] - a[0]) * k) / n,
          a[1] + ((b[1] - a[1]) * k) / n,
        ];
        const y = elevation(p);
        assert.ok(
          Math.abs(y - before) < 0.5,
          `step of ${y - before} m at ${p}`,
        );
        before = y;
        const here =
          data.homes!.find((h) => inBoundary(p, h.boundary))?.name ?? "";
        if (here !== town) {
          crossed.push(here);
          since = 0;
          town = here;
        }
        if (since++ < 60)
          assert.ok(nav.isFree(p, 0.45), `blocked at the border: ${p}`);
      }
    }
    assert.deepEqual(crossed, crossedTowns);
  });

test("houses stand only around the player, and stay once damaged", () => {
  const built: string[] = [],
    standing = new Set<string>(),
    damaged = new Set<string>();
  let fresh: string[] = [];
  const plots = new Plots<string>(
    100,
    (name) => {
      built.push(name);
      fresh.push(name);
    },
    () => {
      const mine = fresh;
      fresh = [];
      for (const n of mine) standing.add(n);
      return {
        remove: () => mine.forEach((n) => standing.delete(n)),
        altered: () => mine.some((n) => damaged.has(n)),
      };
    },
  );
  plots.add([50, 50], "home");
  plots.add([250, 50], "next door");
  plots.add([950, 50], "far");
  plots.add([5050, 50], "abroad");
  // No time to spare: only what is close.
  let clock = 0;
  const slow = () => (clock += 10);
  plots.update([50, 50], 1200, slow);
  assert.deepEqual(built, ["home", "next door"]);
  for (let i = 0; i < 3; i++) plots.update([50, 50], 1200, () => 0);
  assert.deepEqual([...standing], ["home", "next door", "far"]);
  damaged.add("next door");
  plots.update([5050, 50], 1200, slow);
  assert.deepEqual([...standing].sort(), ["abroad", "next door"]);
  plots.update([50, 50], 1200, () => 0);
  assert.equal(built.filter((n) => n === "home").length, 2, "built again");
  assert.equal(built.filter((n) => n === "next door").length, 1);
});

test("pavements stand above the street, and only they do", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  loadPavements(data.features);
  let checked = 0;
  for (const f of data.features.filter(isRaised))
    for (const polygon of f.polygons!)
      for (const [x, z] of polygon[0].slice(0, 4))
        for (const p of [
          [x + 0.4, z],
          [x - 0.4, z],
          [x, z + 0.4],
          [x, z - 0.4],
        ] as [number, number][]) {
          if (!pointInPolygon(p, polygon)) continue;
          assert.ok(onPavement(p), `${f.id} at ${p}`);
          assert.ok(Math.abs(elevation(p) - bed(p) - KERB) < 1e-9);
          checked++;
        }
  assert.ok(checked > 400);
  // Middle of the carriageway in Via Montello
  assert.equal(onPavement([-50, 160]), false);
  loadPavements([]);
});

test("a fast car takes off over a rise, a slow one does not", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const graph = new RoadGraph(data.features);
  const leap = (speed: number) => {
    let top = 0;
    for (const e of graph.edges) {
      if (!e.traffic || Math.hypot(e.a[0] - 781, e.a[1] - 728) > 2) continue;
      const car = new Vehicle(
        "berlina",
        "#fff",
        [...e.a],
        Math.atan2(e.dir[0], e.dir[1]),
      );
      car.motion.speed = speed;
      for (let t = 0; t < e.length; t += speed / 60) {
        car.motion.position = [e.a[0] + e.dir[0] * t, e.a[1] + e.dir[1] * t];
        car.sync(1 / 60);
        top = Math.max(top, car.air);
      }
    }
    return top;
  };
  assert.ok(leap(30) > 1);
  assert.ok(leap(8) < 0.05);
});

test("every coach in the depot has its place and a way out to the road", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data);
  const traffic = new Traffic(new Scene(), new RoadGraph(data.features), nav);
  for (const bus of DEPOT_BUSES)
    assert.ok(traffic.park(...bus), `bus at ${bus[2]}`);
  const gate = nav.move([2952, 2770], -1.8, 28, 0.9);
  assert.ok(gate[1] > 2796, `stopped at ${gate}`);
});

test("every town has a post office with a free doorstep", () => {
  const data = gambara();
  const posts = planShops(data, new Navigation(data)).filter(
    (f) => f.place.type === "post",
  );
  assert.deepEqual(
    posts.map((f) => f.place.name),
    [
      "Poste Italiane",
      "Poste Italiane di Fiesse",
      "Poste Italiane di Asola",
      "Poste Italiane di Gottolengo",
      "Poste Italiane di Remedello",
      "Poste Italiane di Isorella",
      "Poste Italiane di Ghedi",
    ],
  );
});

test("the dairy's giant wheel is solid and can be reached through the gate", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data);
  nav.addObstacle(WHEEL, 1.6);
  const yard = nav.move([2450, 1864], -12, 0, 0.3);
  assert.ok(yard[0] < 2439, `stopped at ${yard}`);
  const wheel = nav.move([2433, WHEEL[1]], 12, 0, 0.3);
  assert.ok(wheel[0] < WHEEL[0] - 1.6, `went to ${wheel}`);
});

test("the ring road of Asola runs level onto its bridges, clear of the rails", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const ring: Point[] = [
    [8949, 3023],
    [8802.4, 3075.1],
    [8689.9, 3113.7],
    [8535.4, 3168.5],
    [8456.5, 3195.6],
    [8306, 3248],
  ];
  let before = elevation(ring[0]);
  for (const { p } of paced(ring, 1)) {
    const y = elevation(p);
    assert.ok(Math.abs(y - before) < 0.25, `step of ${y - before} m at ${p}`);
    before = y;
  }
  const crossing: Point = [8489, 3184.4];
  assert.ok(elevation(crossing) - railHeight(crossing) > 5.5);
  const over: Point = [248.2, -16092.5];
  assert.ok(elevation(over) - railHeight(over) > 5.5);
  for (const { at, height } of CROSSINGS)
    assert.ok(Math.abs(railHeight(at) - height) < 0.3, `rails at ${at}`);
});

test("crossings shut before the train and open after it, while cars wait", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const graph = new RoadGraph(data.features);
  const nav = new Navigation(data);
  for (const { at } of CROSSINGS.filter((c) => c.gated)) {
    const railway = new Railway(new Scene(), nav);
    const traffic = new Traffic(new Scene(), graph, nav);
    Object.assign(traffic, { quiet: Infinity });
    traffic.gates = railway.gates;
    const gate = railway.gates.find((g) => g.at === at)!;
    const player = { position: [at[0] - 14, at[1] - 14] as Point, speed: 0 };
    let bells = 0,
      passes = 0,
      waited = 0,
      shut = 0,
      longest = 0,
      over = false;
    // Close to the end of the track they all come from the other one.
    const ways = new Set<number>();
    railway.onBell = (p) => void (bells += Number(p === at));
    for (let i = 0; i < 20 * 420; i++) {
      railway.update(1 / 20, player.position, () => false);
      traffic.update(1 / 20, player as never, 200);
      const now = railway.distance(at) < 0;
      if (now) {
        assert.equal(gate.lowered, 1, `open under the train at ${at}`);
        ways.add(railway.run!.dir);
        if (!over) passes++;
      }
      over = now;
      shut = gate.lowered > 0 ? shut + 1 / 20 : 0;
      longest = Math.max(longest, shut);
      for (const { vehicle: v, speed } of traffic.drivers) {
        // The ring road goes over the train.
        if (elevation(v.position) - railHeight(v.position) > 4) continue;
        const touched = bodyPoints(
          v.position,
          v.motion.heading,
          v.spec.length,
        ).some((q) => railway.distance(q) < v.spec.width / 2);
        assert.ok(!touched, `car hit at ${v.position}`);
        const away = Math.hypot(v.position[0] - at[0], v.position[1] - at[1]);
        if (gate.closed && speed < 0.2 && away < 14) waited++;
      }
    }
    assert.ok(
      passes >= 2 && ways.size === (at[1] > 7500 ? 1 : 2),
      `${passes} trains at ${at}`,
    );
    // Hardly anyone drives on the lanes north of Remedello.
    assert.ok(waited > 20 || at[1] < -2000, `${waited} waiting at ${at}`);
    assert.ok(bells > 10, `${bells} strokes at ${at}`);
    assert.ok(longest < 45, `shut for ${longest} s at ${at}`);
  }
});

test("the train cabin has a solid ceiling and a clear view through both windows", () => {
  const scene = new Scene();
  const data = gambara();
  loadTerrain(data.terrain);
  const railway = new Railway(scene, new Navigation(data));
  for (let i = 0; i < 6000; i++) {
    railway.update(0.05, [8542, 3888], () => false);
    if (railway.run && railway.speed === 0) break;
  }
  assert.equal(railway.speed, 0);
  assert.ok(railway.run);
  railway.within = true;
  scene.updateMatrixWorld(true);
  const visible: Mesh[] = [];
  scene.traverseVisible((o) => {
    if (o instanceof Mesh) visible.push(o);
  });
  for (const side of [-1, 1]) {
    const eye = railway.seat(side);
    const up = new Raycaster(eye, new Vector3(0, 1, 0), 0, 1.5);
    assert.ok(
      up.intersectObjects(visible, false).length > 0,
      "ceiling above the seat",
    );
    const heading = railway.heading!;
    const out = new Vector3(
      Math.cos(heading) * side,
      0,
      -Math.sin(heading) * side,
    );
    assert.equal(
      new Raycaster(eye, out, 0, 2).intersectObjects(visible, false).length,
      0,
      "window is clear",
    );
  }
});

test("trains call at the platforms of Asola and of Ghedi", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const railway = new Railway(new Scene(), new Navigation(data));
  for (const [x, z] of [
    [8537, 3888],
    [-1012.5, -17169],
  ]) {
    const stops: Point[] = [];
    let still = false;
    for (let i = 0; i < 20 * 300; i++) {
      railway.update(1 / 20, [x + 5, z], () => false);
      const now = !!railway.run && railway.speed === 0;
      if (now && !still) stops.push(railway.position!);
      still = now;
    }
    assert.ok(stops.length >= 2, `${stops.length} stops`);
    for (const p of stops)
      assert.ok(Math.hypot(p[0] - x, p[1] - z) < 5, `stopped at ${p}`);
  }
});

test("a train of the timetable leaves at its time, and the board foretells it", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const railway = new Railway(new Scene(), new Navigation(data));
  const player: Point = [8545, 3872];
  const departure = {
    at: 400_000,
    to: "Piadena",
    dir: 1 as const,
    stop: "S01847",
  };
  railway.timetable = [departure];
  let foretold = 0,
    arrived = 0,
    left = 0;
  for (let i = 0; i < 20 * 420 && !left; i++) {
    const now = i * 50;
    const { run } = railway;
    if (now === 300_000) {
      const next = railway.forecast(player, now)!;
      assert.equal(next.run.departure, departure);
      foretold = now + next.seconds * 1000;
    }
    if (run?.departure && run.speed === 0 && !arrived) arrived = now;
    if (arrived && run!.speed > 0) left = now;
    railway.update(1 / 20, player, () => false, now);
  }
  assert.ok(Math.abs(left - departure.at) < 3000, `left at ${left}`);
  assert.ok(Math.abs(foretold - arrived) < 2000, `${foretold} ${arrived}`);
});

test("trains call at both stations of Remedello and at Asola, each at its time", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const railway = new Railway(new Scene(), new Navigation(data));
  const now = Date.now();
  const stations = STATIONS.filter(({ at }) => at[1] > -8000);
  const calls = stations.map(({ stop }, i) => ({
    at: now + [200, 420, 780][i] * 1000,
    to: "PARMA",
    dir: 1 as const,
    stop,
    trip: "t",
  }));
  railway.timetable = calls;
  const left = new Map<string, number>();
  let rider: Point = STATIONS[0].at,
    calling: string | undefined;
  for (let t = 0; t < 900; t += 0.05) {
    railway.update(0.05, rider, () => false, now + t * 1000);
    if (railway.run?.departure) rider = railway.position ?? rider;
    const at = railway.calling?.stop;
    if (calling && !at && railway.run?.departure) left.set(calling, t);
    calling = at;
  }
  assert.deepEqual(
    [...left.keys()],
    stations.map((s) => s.stop),
  );
  for (const [i, t] of [200, 420, 780].entries()) {
    const late = left.get(stations[i].stop)! - t;
    assert.ok(late > -1 && late < 30, `${stations[i].name}: ${late} s`);
  }
});

test("Remedello has its landmarks, open to who walks up to them", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data),
    mesh = new MeshBuilder(),
    layers = new Proxy({} as Layers, { get: () => mesh });
  const labels: string[] = [];
  const signs = {
    add: (text: string) => void labels.push(text),
  } as unknown as Signs;
  addRemedelloSquare(data, () => layers, nav, signs, {
    marks: mesh,
  } as unknown as Parameters<typeof addRemedelloSquare>[4]);
  addRemedelloSites(data, () => layers, nav, signs);
  for (const name of [
    "Municipio di Remedello",
    "Piazza Bonsignori, Remedello",
    "Museo Civico di Remedello",
    "Monumento ai Caduti di Remedello",
    "Stazione di Remedello Sopra",
    "Stazione di Remedello Sotto",
    "Chiesa dei Morti del Gandino",
    "Torre Civica di Remedello Sotto",
  ]) {
    const place = data.places.find((p) => p.name === name);
    assert.ok(place, name);
    assert.equal(place.group, "Remedello Sopra e Sotto");
    assert.ok(nav.isFree(place.point, 0.5), `${name} is blocked`);
  }
  assert.ok(!nav.isFree(VICTORY, 0.5));
  // From the station of Sopra onto its platform, up to the train.
  const [x] = nav.move([6716.5, -2584], 7.5, -2.3);
  assert.ok(x > 6723, `stopped at ${x}`);
  for (const sign of [
    "M U N I C I P I O",
    "REMEDELLO SOPRA",
    "REMEDELLO SOTTO",
  ])
    assert.ok(labels.includes(sign), sign);
});

test("the cemetery of Isorella is entered through its gate only", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data),
    mesh = new MeshBuilder(),
    layers = new Proxy({} as Layers, { get: () => mesh });
  addIsorellaCemetery({
    data,
    at: () => layers,
    nav,
  } as unknown as Parameters<typeof addIsorellaCemetery>[0]);
  const walk = (from: Point, to: Point) => {
    let p = from;
    for (let i = 0; i < 60; i++)
      p = nav.move(p, (to[0] - from[0]) / 60, (to[1] - from[1]) / 60);
    return Math.hypot(p[0] - to[0], p[1] - to[1]);
  };
  assert.ok(walk([2055.7, -5566.7], [2051.8, -5557.5]) < 0.5, "gate");
  assert.ok(walk([2044.5, -5572], [2040.6, -5562.8]) > 2, "wall");
});

test("Isorella has its landmarks, open to who walks up to them", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data),
    mesh = new MeshBuilder(),
    layers = new Proxy({} as Layers, { get: () => mesh });
  const labels: string[] = [];
  addIsorellaSites({
    data,
    at: () => layers,
    nav,
    paving: { asphalt: mesh, marks: mesh },
    signs: { add: (text: string) => void labels.push(text) },
  } as unknown as Parameters<typeof addIsorellaSites>[0]);
  for (const name of [
    "Municipio di Isorella",
    "Vecchio municipio, Piazza Roma",
    "Chiesa di San Giovanni Bosco",
    "Santa Maria in Valbona",
    "Scuola primaria Vittorino Chizzolini",
    "Scuola media Vittorio Bachelet",
    "Monumento all'Autiere",
    "Monumento all'Artigliere e Santa Barbara",
    "Monumento agli Alpini di Isorella",
    "Parco Alpini",
    "Punto Acqua di Isorella",
    "Biblioteca Comunale di Isorella",
    "Bar Grandi",
    "Italmark Isorella",
  ]) {
    const found = data.places.filter((p) => p.name === name);
    assert.equal(found.length, 1, name);
    assert.equal(found[0].group, "Isorella");
    assert.ok(nav.isFree(found[0].point, 0.5), `${name} is blocked`);
  }
  for (const sign of [
    "MUNICIPIO",
    "BIBLIOTECA",
    "BAR GRANDI",
    "Italmark",
    "PUNTO ACQUA",
  ])
    assert.ok(labels.includes(sign), sign);
});

test("the bridges of Isorella are dry and wide enough to cross", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data),
    mesh = new MeshBuilder(),
    layers = new Proxy({} as Layers, { get: () => mesh });
  addIsorellaBridges(() => layers, nav);
  for (const { sides } of SPANS) {
    const [from, to] = [0, 1].map((end): Point => [
      (sides[0][end][0] + sides[1][end][0]) / 2,
      (sides[0][end][1] + sides[1][end][1]) / 2,
    ]);
    for (let i = 0; i <= 20; i++) {
      const p: Point = [
        from[0] + ((to[0] - from[0]) * i) / 20,
        from[1] + ((to[1] - from[1]) * i) / 20,
      ];
      assert.ok(!nav.wet(p), `water on the bridge at ${p}`);
      assert.ok(nav.isFree(p, 0.5), `blocked at ${p}`);
    }
  }
});

test("the timetable keeps the trains of the day, without buses", async () => {
  const at = (h: string) => `1899-12-31T${h}:00.000`;
  const call = (trip_id: string, stop_id: string, n: number, h: string) => ({
    trip_id,
    stop_id,
    stop_sequence: `${n}`,
    departure_time: at(h),
  });
  const stops = [
    call("a", "S01847", 9, "15:10"),
    call("a", "S09999", 18, "16:00"),
    call("b", "S01847", 10, "06:42"),
    call("b", "S05014", 9, "05:00"),
    call("b", "S01919", 12, "07:00"),
  ];
  const seen: string[] = [];
  const day = new Date(2026, 11, 31, 14);
  const rows = await loadTimetable(day, undefined, async (table, where) => {
    seen.push(where);
    if (table === "4z9q-hrcb")
      return where.startsWith("stop_id")
        ? stops.filter((s) => s.stop_id === "S01847")
        : stops;
    if (table === "asyc-aywm")
      return ["a", "b"].map((t) => ({ trip_id: t, service_id: `s${t}` }));
    if (table === "ucn3-apr6")
      return [
        { service_id: "sa", date: "20261231" },
        { service_id: "sb", date: "20270101" },
      ];
    return [
      { stop_id: "S09999", stop_name: "Brescia" },
      { stop_id: "S01919", stop_name: "Piadena" },
    ];
  });
  assert.deepEqual(rows, [
    {
      at: +new Date(2026, 11, 31, 15, 10),
      to: "Brescia",
      dir: -1,
      stop: "S01847",
      trip: "a",
    },
    {
      at: +new Date(2027, 0, 1, 6, 42),
      to: "Piadena",
      dir: 1,
      stop: "S01847",
      trip: "b",
    },
  ]);
  assert.ok(seen.some((w) => w.includes("route_id='R8'")));
  assert.ok(seen.some((w) => w.includes("('20261231','20270101')")));
});

test("the avenue of Asola's cemetery is open from the gate to the chapel", () => {
  const data = gambara();
  const nav = new Navigation(data);
  const mesh = new MeshBuilder();
  const layers = new Proxy({} as Layers, { get: () => mesh });
  addAsolaCemetery(data, () => layers, nav);
  let p: Point = [10010.5, 4446];
  for (const [x, z] of [
    [10029.8, 4505.4],
    [10041, 4540.5],
  ]) {
    p = nav.move(p, x - p[0], z - p[1]);
    assert.ok(Math.hypot(p[0] - x, p[1] - z) < 1, `stopped at ${p}`);
  }
  // Beside the passage the gate is solid.
  assert.ok(!nav.isFree([10010.4, 4459]));
});

test("no wall narrows the road from Cadimarco to Asola", () => {
  const data = gambara();
  const nav = new Navigation(data);
  for (const f of data.features)
    if (f.kind === "wall")
      for (const line of f.lines ?? [])
        for (const p of line)
          if (Math.hypot(p[0] - 4813, p[1] - 2778) < 9)
            assert.ok(nav.roadClearance(p) > -0.3, `${f.id} at ${p}`);
});

test("water stays below the ground however thin its triangles are", () => {
  const water = new MeshBuilder();
  // A dip half way along a sliver of water.
  water.drape = ([, z]) => -Math.max(0, 1 - Math.abs(z - 20) / 20);
  water.finest = 0;
  water.tri([0, 0, 0], [0, 0, 40], [0.01, 0, 20], "#fff");
  const { position } = water.build().attributes;
  const middle = Array.from({ length: position.count }, (_, i) => i).filter(
    (i) => Math.abs(position.getZ(i) - 20) < 0.01 && !position.getX(i),
  );
  assert.ok(middle.length, "the long side is split at the dip");
});

test("the flyovers of Ghedi are passed both over and under", () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data);
  const mesh = new MeshBuilder();
  const layers = new Proxy({} as Layers, { get: () => mesh });
  addRailway(() => layers, nav, layers as never);
  for (const [id, s] of [
    ["gh-way/61841149", 40],
    ["gh-way/61841157", 23.5],
    ["gh-way/81911089", 20],
  ] as const) {
    const { a, b, width } = DECKS.find((d) => d.id === id)!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const spot = (along: number, u: number): Point => [
      a[0] + d[0] * along - d[1] * u,
      a[1] + d[1] * along + d[0] * u,
    ];
    const pass = (points: Point[]) => {
      const [first, second] = points;
      const car = new Vehicle(
        "berlina",
        "#fff",
        first,
        Math.atan2(second[0] - first[0], second[1] - first[1]),
      );
      const heights: number[] = [];
      for (const p of points) {
        car.motion.position = p;
        car.sync(1 / 60);
        heights.push(car.ground);
        assert.ok(nav.isFree(p, 0.9, true, car.ground), `${id}: hit at ${p}`);
      }
      return heights;
    };
    const steps = (from: number, to: number) =>
      Array.from({ length: (to - from) * 2 }, (_, i) => from + i / 2);
    const over = pass(steps(1, l - 1).map((along) => spot(along, 2))),
      under = pass(steps(-9, 9).map((u) => spot(s, u)));
    assert.ok(Math.min(...over) - Math.max(...under) > 4.5, id);
    // The guardrail holds those above, the end walls those below.
    const rail = spot(s, width / 2 + 0.25);
    assert.ok(!nav.isFree(rail, 0.9, true, over[0]), id);
    assert.ok(!nav.isFree(spot(9, 0), 0.9, true, under[0]), id);
  }
});

const ghediBuilt = () => {
  const data = gambara();
  loadTerrain(data.terrain);
  const nav = new Navigation(data),
    mesh = new MeshBuilder(),
    layers = new Proxy({} as Layers, { get: () => mesh });
  const labels: string[] = [];
  addGhediSites({
    data,
    at: () => layers,
    nav,
    paving: { asphalt: mesh, marks: mesh },
    signs: { add: (text: string) => void labels.push(text) },
    fuel: new FuelPumps(),
    fronts: planShops(data, nav),
  } as unknown as Parameters<typeof addGhediSites>[0]);
  return { data, nav, labels };
};

test("the bars of the air base stop a car until its papers are checked", () => {
  const { nav } = ghediBuilt();
  const said: string[] = [];
  const posts = new Checkpoints(new Scene(), nav, (_, text) => {
    said.push(text);
  });
  const lane = LANES[0],
    bar = posts.bars[0];
  const spot = (out: number): Point => [
    lane.at[0] + Math.sin(lane.heading) * out,
    lane.at[1] + Math.cos(lane.heading) * out,
  ];
  const wait = (seconds: number, out: number, speed = 0, wanted = false) => {
    for (let t = 0; t < seconds; t += 0.05)
      posts.update(
        0.05,
        { position: spot(out), speed, grounded: true, wanted },
        [],
      );
  };
  const open = () => nav.isFree(spot(0), 0.9, true);
  wait(1, 30);
  assert.ok(!open(), "shut when nobody is there");
  wait(5, 6, 8);
  assert.ok(!open(), "shut to who does not stop");
  wait(5, 6, 0, true);
  assert.ok(!open(), "shut to who is wanted");
  wait(4, 6);
  assert.ok(open(), "open once checked");
  for (let out = 8; out > -8; out -= 0.5)
    assert.ok(nav.isFree(spot(out), 0.9, true), `lane clear at ${out}`);
  wait(3, 0);
  assert.ok(open(), "never comes down on who is under it");
  wait(4, -20);
  assert.ok(!open(), "shut again behind the car");
  wait(3, -6);
  assert.ok(open(), "who leaves is not asked anything");
  assert.equal(bar.lowered, 0);
  wait(0.1, 3000);
  assert.ok(!open(), "shut again after travelling far away");
  assert.equal(said.length, 2);
  for (const { at, heading } of LANES)
    for (const out of [-9, -5, 5, 9])
      assert.ok(
        nav.isFree(
          [at[0] + Math.sin(heading) * out, at[1] + Math.cos(heading) * out],
          0.9,
          true,
        ),
        `${at} clear at ${out}`,
      );
});

test("the air base is guarded and its display aircraft are solid", () => {
  const { nav } = ghediBuilt();
  const groups = garrison(nav);
  const sentries = groups.flatMap((g) => g.fixed ?? []);
  assert.ok(sentries.length >= 8, `${sentries.length} sentries`);
  assert.ok(groups.filter((g) => g.route).length >= 8, "patrols");
  for (const g of groups.filter((g) => g.size && !g.route))
    assert.ok(g.spots.length >= g.size, `room for airmen at ${g.centre}`);
  for (const { p } of SHOWN) assert.ok(!nav.isFree(p, 0.3), `${p}`);
});

test("Piazza Roma in Ghedi has its memorial and fountain, the Famila its car park", () => {
  const { data, nav, labels } = ghediBuilt();
  assert.ok(!nav.isFree(FALLEN, 0.3));
  for (const side of [2, -3.2])
    assert.ok(
      !nav.isFree([FOUNTAIN[0], FOUNTAIN[1] + side], 0.3),
      "rim of the fountain",
    );
  for (const name of [
    "Monumento ai Caduti di Ghedi",
    "Fontana di Piazza Roma, Ghedi",
  ]) {
    const place = data.places.find((p) => p.name === name);
    assert.ok(place && nav.isFree(place.point, 0.4), name);
  }
  for (const [x, z] of GHEDI_STALLS)
    assert.ok(
      Math.hypot(x - FALLEN[0], z - FALLEN[1]) > 9,
      "stall at memorial",
    );
  assert.ok(labels.includes("NKD"));
  // Lane between two rows, and the way along the front of the arcade.
  for (const p of [
    [-870, -15661],
    [-860, -15613],
    [-899, -15612],
  ] as Point[])
    assert.ok(nav.isFree(p, 1, true), `car park clear at ${p}`);
});

test("in Ghedi the Lidl can be reached and the airmen have their memorial", () => {
  const { data, nav, labels } = ghediBuilt();
  assert.ok(labels.filter((l) => l === "LIDL").length >= 3);
  assert.ok(!nav.isFree(AIRMEN, 0.3));
  for (const name of ["Lidl", "Monumento all'Aeronautica, Ghedi"]) {
    const place = data.places.find((p) => p.name === name);
    assert.ok(place && nav.isFree(place.point, 0.4), name);
  }
  // Wing the survey lacks, then the lanes of the car park.
  assert.ok(!nav.isFree([-1390, -17140], 0.3));
  for (const p of [
    [-1372.5, -17112],
    [-1364, -17160],
    [-1384.5, -17132],
  ] as Point[])
    assert.ok(nav.isFree(p, 1, true), `car park clear at ${p}`);
});
