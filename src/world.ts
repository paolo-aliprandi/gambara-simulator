import { RunwayLights } from "./runway-lights";
import { addTownFronts } from "./town-fronts";
import * as THREE from "three";
import {
  addBuilding,
  Wall,
  type Taken,
  type Layer,
  type Layers,
} from "./buildings";
import { DITCH, SHALLOW, waterWidth } from "./ditches";
import { decks } from "./bridges";
import { addCemetery, inFrontOfCemetery, nearCemetery } from "./cemetery";
import {
  nearestOnLine,
  noise,
  pointInPolygon,
  polygonTest,
  signedArea,
  type Point,
} from "./geo";
import { ROUND_END, SQUARE } from "./market";
import { addMemorial } from "./cannon";
import { addMonuments, RAFFAELE } from "./monuments";
import { KINDS, START } from "./places";
import { ARCI_LIMES, SAPLINGS, TALL_LIMES } from "./remodel";
import { addRoundabouts, roundAt } from "./roundabouts";
import { addServices, COMPANY_DOORS, CORNERS, PLATFORM } from "./services";
import { addMortars } from "./mortars";
import { inFountain } from "./parks";
import { addShops, planShops, Signs } from "./shops";
import { addAsola, addAsolaWorks } from "./asola";
import { addFiesse } from "./fiesse";
import { addLandmarks, gardenWall, landmarkStyle } from "./landmarks";
import { Nearby, viewRadius } from "./nearby";
import { MeshBuilder, release, textSprite } from "./mesh";
import { hash, type Navigation } from "./navigation";
import { roadWidth } from "./roads";
import { addSignals } from "./signals";
import {
  besideRails,
  BREAKS,
  DECKS,
  bankAbove,
  nearEarthworks,
  RAMPS,
  underRails,
} from "./earthworks";
import { Pavements } from "./pavements";
import { addRailway } from "./railway";
import { Plots } from "./plots";
import {
  banked,
  bankRise,
  soil,
  CANNON,
  elevation,
  KERB,
  onPavement,
  isRaised,
  raised,
  surveyed,
  WATERLINE,
} from "./terrain";
import { Precipitation } from "./precipitation";
import { chosen, MOON, type Look } from "./sky";
import * as textures from "./textures";
import { TOWN_DOORS } from "./town";
import { TOWN_CODE, type TownCode } from "./town-code";
import type { Feature, WorldData } from "./types";
import { FuelPumps } from "./fuel";
import { addMangeriParking } from "./parking";
import { addRoadside } from "./roadside";
import { addRuralSites } from "./scenery";
import { addFiesseCemetery } from "./fiesse-cemetery";

const CLOUDS = 16;
const SECTOR = 320;
const GRASS = 2600;
const UNPAVED = new Set(["track", "path", "footway", "cycleway"]);
const MAIN = new Set(["primary", "secondary", "tertiary"]);
/** Garden walls stay low: railings go on top. */
const LOW_WALL = 0.5;
const CENTRE: Point = [300, 60];
/** Middle of the walled town of Asola. */
const ASOLA: Point = [9360, 3800];
const SURFACES: Record<string, string> = {
  asphalt: "#a3a19c",
  junction: "#a3a19c",
  crossing: "#a3a19c",
  parking: "#aaa7a1",
  island: "#bdb6a6",
  verge: "#8d9f5c",
  gravel: "#cdbf9f",
  path: "#cdb98f",
};
const STONE = new Set(["square", "pavement"]);

function createSky() {
  const group = new THREE.Group();
  const dome = new THREE.SphereGeometry(3900, 24, 16);
  dome.setAttribute(
    "color",
    new THREE.BufferAttribute(
      new Float32Array(dome.attributes.position.count * 3),
      3,
    ),
  );
  const sky = new THREE.Mesh(
    dome,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  sky.renderOrder = -30;
  // Stylised Prealps to the north: a backdrop, not surveyed relief.
  const hills = new MeshBuilder();
  for (const [radius, top, color] of [
    [3700, 330, "#9fb3bf"],
    [3500, 190, "#8aa39f"],
  ] as const)
    for (let i = 0; i < 34; i++) {
      const angle = Math.PI + (i - 17) * 0.062;
      const h =
        top * (0.45 + 0.75 * noise(i, radius)) * Math.cos((i - 17) * 0.085);
      const at = (a: number, y: number): [number, number, number] => [
        Math.sin(a) * radius,
        y,
        Math.cos(a) * radius,
      ];
      hills.tri(
        at(angle + 0.085, -5),
        at(angle - 0.085, -5),
        at(angle + noise(i, 3) * 0.05 - 0.025, Math.max(20, h)),
        color,
      );
    }
  const range = new THREE.Mesh(
    hills.build(),
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      fog: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  range.renderOrder = -29;
  const puffs = new MeshBuilder();
  for (let i = 0; i < CLOUDS; i++) {
    const a = noise(i, 1) * Math.PI * 2,
      r = 1500 + noise(i, 2) * 1500,
      y = 420 + noise(i, 4) * 380;
    for (let j = 0; j < 4; j++)
      puffs.box(
        170 - j * 25,
        30 + noise(i, j) * 35,
        90,
        Math.sin(a) * r + (j - 1.5) * 85,
        y + noise(j, i) * 22,
        Math.cos(a) * r,
        "#fffaf0",
        24,
      );
  }
  const clouds = new THREE.Mesh(
    puffs.build(),
    new THREE.MeshLambertMaterial({
      vertexColors: true,
      fog: false,
      transparent: true,
      opacity: 0.75,
      emissive: "#6d7480",
    }),
  );
  clouds.renderOrder = -28;
  const night = new THREE.Group();
  const stars: number[] = [];
  for (let i = 0; i < 700; i++) {
    const a = noise(i, 1, 5) * Math.PI * 2,
      y = 0.06 + noise(i, 2, 5) * 0.94;
    const r = Math.sqrt(1 - y * y) * 2400;
    stars.push(Math.sin(a) * r, y * 2400, Math.cos(a) * r);
  }
  const field = new THREE.Points(
    new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute(stars, 3),
    ),
    new THREE.PointsMaterial({
      color: "#dfe6ff",
      size: 2.4,
      sizeAttenuation: false,
      fog: false,
      depthWrite: false,
    }),
  );
  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(75, 24),
    new THREE.MeshBasicMaterial({
      color: "#f4f0dc",
      fog: false,
      depthWrite: false,
    }),
  );
  moon.position.copy(MOON).multiplyScalar(2300);
  moon.lookAt(0, 0, 0);
  night.add(field, moon);
  // Behind the mountains and the clouds, in front of the sky.
  field.renderOrder = moon.renderOrder = -29.5;
  field.frustumCulled = false;
  group.add(sky, range, clouds, night);
  const paint = (a: THREE.Color, b: THREE.Color) => {
    const c = new THREE.Color();
    const position = dome.attributes.position,
      color = dome.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i++) {
      c.lerpColors(a, b, Math.min(1, Math.max(0, position.getY(i) / 2200)));
      color.setXYZ(i, c.r, c.g, c.b);
    }
    color.needsUpdate = true;
  };
  return { group, range, clouds, night, paint };
}

const WATER = "#5f8a84";
/** A point in the castle moat, which is covered in water lilies. */
const MOAT: Point = [690, -121];
/** How far one sees with the simple graphics, where the haze closes in. */
const SHORT = 750;
const GROUND_MARGIN = 90;
type Sector = { group: THREE.Object3D; x: number; z: number };

export function createWorld(
  data: WorldData,
  scene: THREE.Scene,
  nav: Navigation,
) {
  // Flat layers share y=0: draw order replaces depth, so nothing can z-fight.
  // `ground` then fills in the depth, to hide whatever is buried.
  let order = -20;
  const grounds: THREE.BufferGeometry[] = [];
  const layer = (map: THREE.Texture | null, metres: number) => {
    const builder = new MeshBuilder(true),
      renderOrder = order++;
    builder.drape = soil;
    builder.steps = BREAKS;
    return Object.assign(builder, {
      finish() {
        if (builder.empty) return;
        const mesh = new THREE.Mesh(
          builder.build(metres),
          new THREE.MeshLambertMaterial({
            vertexColors: true,
            map,
            depthWrite: false,
          }),
        );
        mesh.renderOrder = renderOrder;
        mesh.receiveShadow = true;
        mesh.matrixAutoUpdate = false;
        grounds.push(mesh.geometry);
        scene.add(mesh);
      },
    });
  };
  const tarmac = textures.asphalt(),
    earth = textures.grass(),
    cobble = textures.cobbles();
  const land = layer(earth, 13),
    channels = createChannels(earth),
    paths = layer(earth, 5),
    lanes = layer(tarmac, 9),
    stone = layer(cobble, 1.6),
    asphalt = layer(tarmac, 9),
    kerbs = layer(null, 1),
    marks = layer(tarmac, 9);
  const pavements = new Pavements((p) => nav.heightAt(p) > 0);
  const E = 30000;
  const [west, north, east, south] = data.bounds;
  // Tiles near the municipality, so that no side strides across the relief.
  const rim = (from: number, to: number) => {
    const first = Math.floor(from / 200) - 5,
      count = Math.ceil(to / 200) + 5 - first;
    return [
      -E,
      ...Array.from({ length: count }, (_, i) => (first + i) * 200),
      E,
    ];
  };
  const [columns, rows] = [rim(west, east), rim(north, south)];
  for (let i = 1; i < columns.length; i++)
    for (let j = 1; j < rows.length; j++)
      land.quad(
        [columns[i - 1], 0, rows[j]],
        [columns[i], 0, rows[j]],
        [columns[i], 0, rows[j - 1]],
        [columns[i - 1], 0, rows[j - 1]],
        "#97a262",
      );
  const ground = new MeshBuilder(true);
  // Steps are too sharp for its triangles, so it runs below them.
  ground.drape = (p) => surveyed(p) - 0.05;
  ground.steps = BREAKS;
  const tile = (v: number) => Math.floor(v / 100) * 100;
  for (let x = tile(west) - 300; x < east + 300; x += 100)
    for (let z = tile(north) - 300; z < south + 300; z += 100)
      ground.quad(
        [x, 0, z + 100],
        [x + 100, 0, z + 100],
        [x + 100, 0, z],
        [x, 0, z],
        "#fff",
      );

  // Built-up ground, in full: the churchyard, its banks and the bridges.
  const cover = new MeshBuilder();
  cover.lift = (p) => soil(p) - 0.06;
  const fill = (
    x: number,
    z: number,
    side: number,
    high: (p: Point) => boolean,
    least: number,
  ) => {
    const inside = [
      [x, z],
      [x + side, z],
      [x + side, z + side],
      [x, z + side],
    ].filter((p) => high(p as Point)).length;
    // Against an abutment the mesh is cut to measure, so it may go beyond.
    if (inside === 4 || (inside && side <= least && underRails([x, z], 3)))
      cover.quad(
        [x, 0, z + side],
        [x + side, 0, z + side],
        [x + side, 0, z],
        [x, 0, z],
        "#fff",
      );
    else if (inside && side > least)
      // Finer along the edge, which would show as teeth.
      for (const dx of [0, side / 2])
        for (const dz of [0, side / 2])
          fill(x + dx, z + dz, side / 2, high, least);
  };
  for (let x = 436; x < 520; x += 0.5)
    for (let z = -4; z < 50; z += 0.5) fill(x, z, 0.5, banked, 0.1);
  // Decks follow the road: a straight chord would hide the dips in it.
  // Deep enough to clear the road, and still above the water.
  cover.drape = (p) => soil(p) - 0.3;
  cover.steps = BREAKS;
  // Lanes and canals behind a bank would otherwise be painted over it.
  const bank = (p: Point) => bankRise(p) > 0.8;
  for (let x = 7300; x < 9104; x += 4)
    for (let z = 740; z < 8290; z += 4)
      if (nearEarthworks([x + 2, z + 2])) fill(x, z, 4, bank, 0.6);
  // At Ghedi the survey has the banks already: compared with the plain beside.
  const steep = (p: Point) => bankAbove(p, surveyed) > 0.8;
  const filled = new Set<string>();
  for (const line of RAMPS)
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      if (a[1] > -15000) continue;
      const from = (k: 0 | 1) =>
        Math.floor((Math.min(a[k], b[k]) - 22) / 4) * 4;
      for (let x = from(0); x < Math.max(a[0], b[0]) + 22; x += 4)
        for (let z = from(1); z < Math.max(a[1], b[1]) + 22; z += 4) {
          const key = `${x},${z}`;
          if (
            filled.has(key) ||
            nearestOnLine(
              [x + 2, z + 2],
              [
                [a[0], a[1]],
                [b[0], b[1]],
              ],
            ).distance > 20
          )
            continue;
          filled.add(key);
          fill(x, z, 4, steep, 0.6);
        }
    }
  for (const [a, b, width] of decks(data))
    cover.ribbon([a, b], width, "#fff", false);

  const sectors = new Map<string, Layers>();
  const near = new Map<string, Sector>(),
    far = new Set<Sector>();
  const keyOf = (p: Point) =>
    `${Math.floor(p[0] / SECTOR)},${Math.floor(p[1] / SECTOR)}`;
  /** Mesh layers for something standing at p, on the ground there. */
  const layersAt = (
    p: Point,
    lift: MeshBuilder["lift"] = elevation(p),
  ): Layers => {
    const key = keyOf(p);
    let entry = sectors.get(key);
    if (!entry)
      sectors.set(
        key,
        (entry = {
          plain: new MeshBuilder(),
          plaster: new MeshBuilder(),
          brick: new MeshBuilder(),
          roof: new MeshBuilder(),
          opening: new MeshBuilder(),
          rail: new MeshBuilder(),
          detail: new MeshBuilder(),
        }),
      );
    for (const b of Object.values(entry)) b.lift = lift;
    return entry;
  };

  // Larger areas first, so small patches stay visible on top.
  const size = (f: Feature) =>
    (f.polygons ?? []).reduce((s, p) => s + Math.abs(signedArea(p[0])), 0);
  const closestRoad = (p: Point) => {
    let best = Infinity,
      dir: Point = [1, 0],
      at = p;
    for (const { line } of nav.segmentsNear(p)) {
      const hit = nearestOnLine(p, line);
      if (hit.distance >= best) continue;
      best = hit.distance;
      at = hit.point;
      const [a, b] = line;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    }
    return { dir, at, distance: best };
  };
  for (const f of data.features
    .filter((f) => f.kind === "land")
    .sort((a, b) => size(b) - size(a)))
    for (const polygon of f.polygons ?? [])
      land.cap(polygon, 0, f.tags.color ?? "#97a262");
  const fronts = planShops(data, nav);
  const taken: Taken[] = [
    ...fronts,
    ...CORNERS,
    ...COMPANY_DOORS,
    ...TOWN_DOORS,
    {
      p: [
        (RAFFAELE.a[0] + RAFFAELE.b[0]) / 2,
        (RAFFAELE.a[1] + RAFFAELE.b[1]) / 2,
      ],
      half: 3.6,
    },
  ];
  const plots = new Plots<Feature>(
    SECTOR,
    (f) => {
      if (f.kind === "wall") return addBarrier(f);
      const ring = f.polygons![0][0];
      const heights = ring.map(elevation);
      const floor = heights.reduce((s, h) => s + h, 0) / heights.length;
      addBuilding(
        f,
        layersAt(ring[0], floor),
        nav,
        landmarkStyle(f),
        // Foundations reach below the ground, which hides them.
        floor - Math.min(...heights) + (ring.some(raised) ? 0 : 0.4),
        taken,
      );
    },
    raise,
  );
  const waters = indexWaters();
  const watersNear = waters.near;
  for (const f of data.features) {
    if (f.kind === "building" || f.kind === "wall") {
      const first = (f.polygons?.[0]?.[0] ?? f.lines?.[0])?.[0];
      if (first) plots.add(first, f);
    } else if (f.kind === "surface") paveSurface(f);
    else if (f.kind === "road") paveRoad(f);
    else if (f.kind === "waterway") {
      const width = waterWidth(f.tags.waterway);
      for (const line of f.lines ?? []) {
        land.ribbon(line, width + (width === DITCH ? 1.2 : 1.8), "#71864a");
        digDitch(line, width);
      }
    } else if (f.kind === "water") digCanal(f);
  }
  addLandmarks(layersAt, nav);
  const signs = new Signs();
  addShops(fronts, layersAt, elevation, signs, nav);
  addRuralSites(data, layersAt);
  addMonuments(layersAt, nav, signs);
  addMortars(layersAt, nav);
  addFiesse(data, scene, layersAt, nav, signs);
  addAsola(layersAt, nav, signs);
  addMemorial(layersAt, nav);
  addCemetery(data.features, layersAt, nav, signs);
  addFiesseCemetery(data, layersAt, nav, signs);
  const paving = { asphalt: kerbs, marks };
  addMangeriParking(layersAt, nav, paving);
  const fuel = new FuelPumps();
  for (const town of Object.values<TownCode>(TOWN_CODE))
    town.add?.({ data, at: layersAt, nav, signs, paving, fuel, fronts });
  addTownFronts({ data, at: layersAt, nav, signs, paving, fuel, fronts });
  addRailway(layersAt, nav, paving);
  addAsolaWorks({ data, at: layersAt, nav, signs, paving, fuel });
  addRoundabouts(data.features, layersAt, nav, paving);
  const playFountain = addServices(
    data,
    scene,
    layersAt,
    nav,
    signs,
    paving,
    fuel,
  );
  const showLights = addSignals(scene, layersAt, nav, marks);
  const roadside = addRoadside(data, layersAt, nav, signs);
  const boards = signs.build();
  boards.traverse((o) => (o.userData.breakable = true));
  scene.add(boards);
  waters.clear();
  for (const b of [land, channels, paths, lanes, stone, asphalt, kerbs, marks])
    b.finish();
  const solid = new THREE.Mesh(
    ground.build(1),
    new THREE.MeshBasicMaterial({
      colorWrite: false,
      // Canals stay open, see createChannels.
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.NotEqualStencilFunc,
    }),
  );
  grounds.push(solid.geometry);
  solid.renderOrder = order++;
  solid.matrixAutoUpdate = false;
  scene.add(solid);
  // Unlike the street, these have thickness.
  for (const [builder, map, metres] of [
    [pavements.top, cobble, 1.6],
    [pavements.kerbs, null, 1],
  ] as const) {
    const mesh = new THREE.Mesh(
      builder.build(metres),
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        map,
        // The kerb lies on the edge of the paving.
        polygonOffset: !map,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -4,
      }),
    );
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    grounds.push(mesh.geometry);
    scene.add(mesh);
  }
  const covered = new THREE.Mesh(
    cover.build(),
    new THREE.MeshBasicMaterial({ colorWrite: false }),
  );
  // Before the rest, so that nothing lower down is painted over it.
  covered.renderOrder = -21;
  covered.matrixAutoUpdate = false;
  release(covered.geometry);
  scene.add(covered);

  /** Finds the water within a few metres, other than `own`. */
  function indexWaters() {
    type Water = { own: unknown; depth: number; has: (p: Point) => boolean };
    const SIZE = 16;
    const cells = new Map<string, Water[]>();
    /** Files it under the cells along its edges, where the banks are. */
    const add = (line: Point[], water: Water) => {
      const seen = new Set<string>();
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8) || 1;
        for (let k = 0; k <= n; k++)
          for (const dx of [-6, 6])
            for (const dz of [-6, 6])
              seen.add(
                `${Math.floor((a[0] + ((b[0] - a[0]) * k) / n + dx) / SIZE)},${Math.floor((a[1] + ((b[1] - a[1]) * k) / n + dz) / SIZE)}`,
              );
      }
      for (const key of seen) {
        const cell = cells.get(key);
        if (cell) cell.push(water);
        else cells.set(key, [water]);
      }
    };
    for (const f of data.features) {
      if (f.kind === "water")
        for (const polygon of f.polygons ?? []) {
          const [ring] = polygon;
          const [xs, zs] = [0, 1].map((k) => ring.map((p) => p[k]));
          const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
          const [z0, z1] = [Math.min(...zs), Math.max(...zs)];
          const within = polygonTest(polygon, 3);
          add(ring, {
            own: polygon,
            depth: WATERLINE,
            has: ([x, z]) =>
              x >= x0 && x <= x1 && z >= z0 && z <= z1 && within([x, z]),
          });
        }
      if (f.kind !== "waterway") continue;
      const half = waterWidth(f.tags.waterway) / 2;
      for (const line of f.lines ?? [])
        for (let i = 1; i < line.length; i++) {
          const piece = [line[i - 1], line[i]];
          add(piece, {
            own: line,
            depth: SHALLOW,
            has: (p) => nearestOnLine(p, piece).distance < half,
          });
        }
    }
    const near = (p: Point, own: unknown) =>
      (
        cells.get(`${Math.floor(p[0] / SIZE)},${Math.floor(p[1] / SIZE)}`) ?? []
      ).filter((w) => w.own !== own);
    return { near, clear: () => cells.clear() };
  }

  /** Water below its banks, seen through a hole the stencil cuts in the ground. */
  function createChannels(map: THREE.Texture) {
    const holes = new MeshBuilder(true),
      surface = new MeshBuilder(true),
      banks = new MeshBuilder(true);
    const first = order;
    order += 3;
    // Long slivers of water would stand on edge above a dip in the road.
    holes.finest = surface.finest = 0;
    holes.steps = BREAKS;
    holes.drape = (p) => soil(p) + (onPavement(p) ? KERB : 0);
    surface.drape = (p) => soil(p) - WATERLINE;
    const inside = {
      vertexColors: true,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.EqualStencilFunc,
    };
    return {
      holes,
      surface,
      banks,
      finish() {
        const parts: [MeshBuilder, THREE.Material][] = [
          [
            holes,
            new THREE.MeshBasicMaterial({
              colorWrite: false,
              depthWrite: false,
              stencilWrite: true,
              stencilRef: 1,
              stencilZPass: THREE.ReplaceStencilOp,
            }),
          ],
          [surface, new THREE.MeshLambertMaterial(inside)],
          [
            banks,
            new THREE.MeshLambertMaterial({
              ...inside,
              map,
              side: THREE.DoubleSide,
            }),
          ],
        ];
        for (const [i, [builder, material]] of parts.entries()) {
          if (builder.empty) continue;
          const mesh = new THREE.Mesh(builder.build(5), material);
          mesh.renderOrder = first + i;
          mesh.receiveShadow = i > 0;
          mesh.matrixAutoUpdate = false;
          grounds.push(mesh.geometry);
          scene.add(mesh);
        }
      },
    };
  }

  function digCanal(f: Feature) {
    for (const polygon of f.polygons ?? []) {
      const moat = pointInPolygon(MOAT, polygon);
      channels.holes.cap(polygon, 0, "#fff");
      channels.surface.cap(polygon, 0, moat ? "#4c6a50" : WATER);
      for (const ring of polygon) {
        // Water is on the left of outlines that turn this way.
        const inside = (ring === polygon[0]) === signedArea(ring) > 0;
        addBank(inside ? ring : [...ring].reverse(), polygon, WATERLINE);
      }
      if (moat) growLilies(polygon[0]);
    }
  }

  function digDitch(line: Point[], width: number) {
    const course = line.filter(
      (p, i) =>
        !i || Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) > 0.05,
    );
    if (course.length < 2) return;
    const sides = course.map((p, i): [Point, Point] => {
      const [a, b] = [
        course[Math.max(0, i - 1)],
        course[Math.min(course.length - 1, i + 1)],
      ];
      const unit = (s: Point, e: Point): Point => {
        const l = Math.hypot(e[0] - s[0], e[1] - s[1]) || 1;
        return [(e[0] - s[0]) / l, (e[1] - s[1]) / l];
      };
      const before = unit(i ? a : p, i ? p : b),
        after = unit(i < course.length - 1 ? p : a, b);
      const x = before[0] + after[0],
        z = before[1] + after[1];
      // Corners stick out further, up to a point.
      const reach = width / Math.max(x * x + z * z, 1);
      return [
        [p[0] - z * reach, p[1] + x * reach],
        [p[0] + z * reach, p[1] - x * reach],
      ];
    });
    for (let i = 1; i < sides.length; i++) {
      const [[a, b], [d, c]] = [sides[i - 1], sides[i]];
      for (const [builder, y] of [
        [channels.holes, 0],
        [channels.surface, WATERLINE - SHALLOW],
      ] as const)
        builder.quad(
          [a[0], y, a[1]],
          [d[0], y, d[1]],
          [c[0], y, c[1]],
          [b[0], y, b[1]],
          WATER,
        );
    }
    const left = sides.map((s) => s[0]),
      right = sides.map((s) => s[1]);
    addBank([...right, ...left.reverse(), right[0]], line, SHALLOW);
  }

  /** Bank around some water, open where it meets other water. */
  function addBank(ring: Point[], own: unknown, depth: number) {
    for (let i = 1; i < ring.length; i++) {
      const [a, b] = [ring[i - 1], ring[i]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < 0.01) continue;
      const out: Point = [
        ((b[1] - a[1]) / length) * 0.12,
        ((a[0] - b[0]) / length) * 0.12,
      ];
      const at = (d: number): Point => [
        a[0] + ((b[0] - a[0]) * d) / length,
        a[1] + ((b[1] - a[1]) * d) / length,
      ];
      const n = Math.ceil(length / 5);
      for (let k = 0; k < n; k++) {
        const [from, to] = [(k * length) / n, ((k + 1) * length) / n];
        const others = watersNear(at((from + to) / 2), own);
        const parts = others.length ? Math.ceil((to - from) / 0.4) : 1;
        /** Level of the water across each part, if there is any. */
        const levels = Array.from({ length: parts }, (_, j) => {
          const [x, z] = at(from + ((to - from) * (j + 0.5)) / parts);
          const beyond: Point = [x + out[0], z + out[1]];
          return Math.max(
            0,
            ...others.filter((w) => w.has(beyond)).map((w) => w.depth),
          );
        });
        for (let j = 0, next = 0; j < parts; j = next) {
          while (next < parts && levels[next] === levels[j]) next++;
          // Shallow water falls into the deeper one.
          if (levels[j] >= depth) continue;
          const [s, e] = [j, next].map((v) =>
            at(from + ((to - from) * v) / parts),
          );
          const [g, h] = [soil(s), soil(e)];
          channels.banks.quad(
            [s[0], g - depth - 0.1, s[1]],
            [e[0], h - depth - 0.1, e[1]],
            [e[0], h - levels[j], e[1]],
            [s[0], g - levels[j], s[1]],
            levels[j] ? WATER : "#7f8a55",
          );
        }
      }
    }
  }

  function growLilies(ring: Point[]) {
    const xs = ring.map((p) => p[0]),
      zs = ring.map((p) => p[1]);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.9)
      for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.9) {
        const p: Point = [x + noise(x, z), z + noise(z, x)];
        const patch = noise(Math.floor(x / 7), Math.floor(z / 7), 3);
        if (noise(x, z, 5) > patch * 1.1 || !pointInPolygon(p, [ring]))
          continue;
        const r = 0.28 + noise(z, x, 6) * 0.22;
        if (nearestOnLine(p, ring).distance < r) continue;
        const y = soil(p) - WATERLINE + 0.04;
        const color = ["#7fa35c", "#6a9150", "#93b06a"][
          Math.floor(noise(x, z, 8) * 3)
        ];
        const rim = (k: number): [number, number, number] => [
          p[0] + Math.sin((k * Math.PI) / 3) * r,
          y,
          p[1] + Math.cos((k * Math.PI) / 3) * r,
        ];
        for (let k = 0; k < 6; k++)
          channels.banks.tri([p[0], y, p[1]], rim(k), rim(k + 1), color);
      }
  }

  /** Clipped hedge, a little uneven so that it reads as leaves. */
  function addHedge(line: Point[]) {
    for (let i = 1; i < line.length; i++) {
      const whole = new Wall(line[i - 1], line[i], layersAt(line[i - 1]));
      if (whole.length < 0.01) continue;
      const n = Math.max(1, Math.round(whole.length / 1.4));
      for (let k = 0; k < n; k++) {
        const [a, b] = [k, k + 1].map((j) =>
          whole.point((j * whole.length) / n, 0),
        );
        const layers = layersAt(a, elevation);
        const height = 1.35 + noise(a[0], a[1]) * 0.35,
          half = 0.42 + noise(a[0], a[1], 4) * 0.12;
        const color = ["#4f7538", "#5a8040", "#466a34"][
          Math.floor(noise(a[1], a[0], 2) * 3)
        ];
        for (const [p, q] of [
          [a, b],
          [b, a],
        ]) {
          const side = new Wall(p, q, layers);
          side.slab([0, side.length, 0, height], half, color);
        }
      }
    }
  }

  function paveSurface(f: Feature) {
    const kind = f.tags.surface;
    for (const polygon of f.polygons ?? []) {
      const ring = polygon[0];
      const near = (p: Point) =>
        Math.hypot(ring[0][0] - p[0], ring[0][1] - p[1]) < 480;
      const central = near(CENTRE) || near(ASOLA);
      if (pointInPolygon(SQUARE.centre, polygon) && kind === "square") {
        // Asphalt, with a pale concrete end.
        asphalt.cap(polygon, 0, "#a9a7a1");
        asphalt.cap([ROUND_END], 0, "#cfcabb");
      } else if (STONE.has(kind)) {
        // Porphyry in the historic centre, concrete blocks further out.
        const color =
          f.tags.tint ??
          (PLATFORM.has(f.id)
            ? "#d2cfc6"
            : kind === "square"
              ? near(ASOLA)
                ? "#a59a92"
                : "#c39a88"
              : central
                ? "#bfa294"
                : "#c3bdb0");
        if (isRaised(f)) {
          pavements.add(polygon, color);
          continue;
        }
        stone.cap(polygon, 0, color);
        if (kind === "pavement") kerbs.ribbon(ring, 0.16, "#dad4c6", false);
      } else if (kind === "verge" || kind === "gravel" || kind === "path")
        paths.cap(polygon, 0, SURFACES[kind]);
      else
        asphalt.cap(
          polygon,
          0,
          f.tags.tint ?? SURFACES[kind] ?? SURFACES.asphalt,
        );
      if (kind === "island") kerbs.ribbon(ring, 0.2, "#dad4c6", false);
      if (kind !== "crossing") continue;
      const middle = ring
        .slice(0, -1)
        .reduce(
          (s, p): Point => [
            s[0] + p[0] / (ring.length - 1),
            s[1] + p[1] / (ring.length - 1),
          ],
          [0, 0] as Point,
        );
      const { dir } = closestRoad(middle);
      const along = ring.map((p) => p[0] * dir[0] + p[1] * dir[1]);
      const side = ring.map((p) => p[1] * dir[0] - p[0] * dir[1]);
      const [a0, a1] = [Math.min(...along) + 0.2, Math.max(...along) - 0.2];
      const at = (a: number, s: number): Point => [
        dir[0] * a - dir[1] * s,
        dir[1] * a + dir[0] * s,
      ];
      for (
        let s = Math.min(...side) + 0.5;
        s < Math.max(...side) - 0.2;
        s += 1
      ) {
        let from = NaN;
        // Each bar covers just the part of its strip inside the polygon.
        for (let a = a0; a <= a1 + 0.25; a += 0.25) {
          const inside = a <= a1 && pointInPolygon(at(a, s), polygon);
          if (inside && Number.isNaN(from)) from = a;
          else if (!inside && !Number.isNaN(from)) {
            marks.ribbon([at(from, s), at(a, s)], 0.5, "#f1efe8", false);
            from = NaN;
          }
        }
      }
    }
  }

  function paveRoad(f: Feature) {
    if (DECKS.some((d) => d.id === f.id)) return;
    const highway = f.tags.highway,
      unpaved = UNPAVED.has(highway);
    for (const [l, line] of (f.lines ?? []).entries()) {
      // Join contiguous fallback segments once, rather than cap every piece.
      for (let from = 1; from < line.length;) {
        const measured = f.widths?.[l]?.[from - 1] ?? 0;
        const width = measured || roadWidth(highway);
        let to = from + 1;
        while (to < line.length && (f.widths?.[l]?.[to - 1] ?? 0) === measured)
          to++;
        if (unpaved || !measured)
          (unpaved ? paths : lanes).ribbon(
            line.slice(from - 1, to),
            width,
            unpaved
              ? highway === "track"
                ? "#b9a67c"
                : "#c5b592"
              : SURFACES.asphalt,
          );
        from = to;
      }
      for (let i = 1; i < line.length; i++) {
        const measured = f.widths?.[l]?.[i - 1] ?? 0;
        const width = measured || roadWidth(highway);
        const [a, b] = [line[i - 1], line[i]];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (length < 0.01) continue;
        if (unpaved) continue;
        if (!MAIN.has(highway)) continue;
        const [dx, dz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
        const paint = (t0: number, t1: number, o: number) => {
          const p = (t: number): Point => [
            a[0] + dx * t - dz * o,
            a[1] + dz * t + dx * o,
          ];
          if (roundAt(data.features, p((t0 + t1) / 2))) return;
          const ground = nav.groundAt(p((t0 + t1) / 2));
          if (ground === "junction" || ground === "crossing") return;
          if (measured && ground !== "asphalt") return;
          // Lines stop where another road crosses or joins.
          const middle = p((t0 + t1) / 2);
          for (const { line: other, half } of nav.segmentsNear(middle)) {
            const [c, d] = other;
            const l = Math.hypot(d[0] - c[0], d[1] - c[1]) || 1;
            const turn = (dx * (d[1] - c[1]) - dz * (d[0] - c[0])) / l;
            if (
              Math.abs(turn) > 0.35 &&
              nearestOnLine(middle, other).distance < half - 0.4
            )
              return;
          }
          marks.ribbon([p(t0), p(t1)], 0.13, "#efede5", false);
        };
        const pieces = Math.max(1, Math.round(length / 3));
        for (let k = 0; k < pieces; k++) {
          const [t0, t1] = [(k * length) / pieces, ((k + 1) * length) / pieces];
          for (const side of [-1, 1]) paint(t0, t1, side * (width / 2 - 0.3));
          if (width > 5.2 && k % 2 === 0) paint(t0, t1, 0);
        }
      }
    }
  }

  /** Low walls with railings, some with a hedge behind: none is tall or blank. */
  function addBarrier(f: Feature) {
    const kind = f.tags.barrier,
      seed = hash(f.id);
    if (kind === "hedge") return f.lines?.forEach(addHedge);
    for (const line of f.lines ?? []) {
      const layers = layersAt(line[0], elevation);
      const guarded = kind === "military";
      const planted = seed % 3 === 0 && !guarded;
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        const w = new Wall(a, b, layers);
        if (w.length < 0.05) continue;
        const up = ([px, pz]: Point, y: number): [number, number, number] => [
          px,
          y,
          pz,
        ];
        const wire = kind === "wire" || guarded;
        const low = wire ? 0 : LOW_WALL,
          brick = seed % 4 === 0 && !nearCemetery(a);
        if (low)
          gardenWall(
            layers,
            a,
            b,
            low,
            brick ? "#b8795a" : "#d6cfbf",
            brick ? "brick" : "plaster",
            "#cbc3b2",
          );
        w.rail(
          up(a, low),
          up(b, low),
          guarded ? 2.1 : wire ? 1.3 : 0.8,
          w.length,
          wire ? "#8f9a8c" : ["#4c534f", "#3f5b48", "#6f7572"][seed % 3],
        );
        if (guarded)
          w.rail(up(a, 2.15), up(b, 2.15), 0.35, w.length, "#6d7470");
        if (!planted) continue;
        // Hedges grow on the garden side, away from the road.
        const mid = w.point(w.length / 2, 1);
        const other = w.point(w.length / 2, -1);
        const inward =
          nav.roadClearance(mid) > nav.roadClearance(other) ? 1 : -1;
        const back = inward > 0 ? w : new Wall(b, a, layers);
        back.slab(
          [0, w.length, 0, 1.15 + (seed % 4) * 0.08],
          0.75,
          ["#4f6e3a", "#5c7d42", "#466335"][seed % 3],
          "detail",
          0.15,
        );
        const inner = inward > 0 ? new Wall(b, a, layers) : w;
        inner.panel(
          "detail",
          [0, w.length, low, 1.15 + (seed % 4) * 0.08],
          -0.15,
          "#4f6e3a",
        );
      }
    }
  }

  // Red and white tape marks the edge of the playable municipality.
  const tape = new MeshBuilder();
  tape.lift = elevation;
  for (const polygon of data.boundary)
    for (const ring of polygon)
      for (let i = 1; i < ring.length; i++) {
        const [a, b] = [ring[i - 1], ring[i]];
        const n = Math.max(
          1,
          Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6),
        );
        for (let j = 0; j < n; j++) {
          const p = [j, j + 1].map((k): Point => [
            a[0] + ((b[0] - a[0]) * k) / n,
            a[1] + ((b[1] - a[1]) * k) / n,
          ]);
          tape.quad(
            [p[0][0], 0.75, p[0][1]],
            [p[1][0], 0.75, p[1][1]],
            [p[1][0], 0.95, p[1][1]],
            [p[0][0], 0.95, p[0][1]],
            j % 2 ? "#c9463a" : "#f4efe2",
          );
        }
      }
  scene.add(
    new THREE.Mesh(
      tape.build(),
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
      }),
    ),
  );

  const lambert = (options: THREE.MeshLambertMaterialParameters = {}) =>
    new THREE.MeshLambertMaterial({ vertexColors: true, ...options });
  const paint = lambert();
  const materials: Record<Layer, THREE.Material> = {
    plain: paint,
    detail: paint,
    plaster: lambert({ map: textures.plaster() }),
    brick: lambert({ map: textures.brick() }),
    roof: lambert({ map: textures.tiles() }),
    opening: lambert({ map: textures.openings(), alphaTest: 0.5 }),
    rail: lambert({
      map: textures.railing(),
      alphaTest: 0.4,
      side: THREE.DoubleSide,
    }),
  };
  const sector = (key: string) => {
    let entry = near.get(key);
    if (!entry) {
      const [x, z] = key.split(",").map(Number);
      near.set(
        key,
        (entry = {
          group: new THREE.Group(),
          x: (x + 0.5) * SECTOR,
          z: (z + 0.5) * SECTOR,
        }),
      );
      scene.add(entry.group);
    }
    return entry;
  };
  /** Puts what is in the mesh layers into the scene. */
  function raise() {
    const meshes: THREE.Mesh[] = [];
    for (const [key, layers] of sectors)
      for (const [name, b] of Object.entries(layers) as [
        Layer,
        MeshBuilder,
      ][]) {
        if (b.empty) continue;
        const mesh = new THREE.Mesh(b.build(), materials[name]);
        mesh.receiveShadow = true;
        mesh.castShadow = name !== "opening";
        mesh.userData.breakable = true;
        mesh.matrixAutoUpdate = false;
        const { group, x, z } = sector(key);
        if (["opening", "rail", "detail"].includes(name)) group.add(mesh);
        else {
          scene.add(mesh);
          far.add({ group: mesh, x, z });
        }
        meshes.push(mesh);
      }
    sectors.clear();
    return {
      altered: () => meshes.some((mesh) => mesh.userData.struck),
      remove() {
        for (const mesh of meshes) {
          mesh.removeFromParent();
          mesh.geometry.dispose();
        }
        for (const s of far)
          if (meshes.includes(s.group as THREE.Mesh)) far.delete(s);
      },
    };
  }
  raise();

  type Tree = { p: Point; scale: number; poplar: boolean; tall: boolean };
  const trees = new Map<string, Tree[]>(),
    lamps = new Map<string, { p: Point; angle: number }[]>();
  const push = <T>(map: Map<string, T[]>, key: string, value: T) => {
    const list = map.get(key);
    if (list) list.push(value);
    else map.set(key, [value]);
  };
  const plant = (p: Point, poplar: boolean) => {
    // Keeps the first view of the game open.
    if (Math.hypot(p[0] - START.point[0], p[1] - START.point[1]) < 6) return;
    if (inFrontOfCemetery(p) || inFountain(p)) return;
    if (roundAt(data.features, p, 0.5)) return;
    const young = SAPLINGS.includes(p) || ARCI_LIMES.includes(p);
    if (!young && nav.roadClearance(p) < 0.3) return;
    if (!nav.isFree(p, 0.35) || besideRails(p, 4.5)) return;
    push(trees, keyOf(p), {
      p,
      poplar,
      tall: TALL_LIMES.includes(p),
      scale:
        (young ? 0.55 : 0.75) + noise(p[0], p[1], 2) * (young ? 0.12 : 0.6),
    });
    nav.addObstacle(p, 0.3);
  };
  for (const p of data.trees)
    plant(p, !nav.inTown(p) && noise(p[0], p[1]) < 0.4);
  for (const f of data.features) {
    if (f.tags.cover !== "wood") continue;
    for (const polygon of f.polygons ?? []) {
      const xs = polygon[0].map((p) => p[0]),
        zs = polygon[0].map((p) => p[1]);
      for (let x = Math.min(...xs) + 2; x < Math.max(...xs); x += 7)
        for (let z = Math.min(...zs) + 2; z < Math.max(...zs); z += 7) {
          const p: Point = [x + noise(x, z) * 5, z + noise(z, x) * 5];
          if (pointInPolygon(p, polygon)) plant(p, noise(z, x, 4) < 0.3);
        }
    }
  }
  for (const p of data.lamps) {
    const { at } = closestRoad(p);
    if (!nav.isFree(p, 0.05)) continue;
    push(lamps, keyOf(p), {
      p,
      angle: Math.atan2(at[0] - p[0], at[1] - p[1]),
    });
    nav.addObstacle(p, 0.1);
  }
  const mast = new MeshBuilder();
  mast.box(0.3, 8.5, 0.3, 0, 0, 0, "#a39a88", 0.12);
  mast.box(1.5, 0.1, 0.1, 0, 7.9, 0, "#7d7568");
  for (const o of [-0.65, 0, 0.65]) mast.box(0.1, 0.2, 0.1, o, 8, 0, "#e8e4d8");
  const masts = new THREE.InstancedMesh(
    mast.build(),
    paint,
    data.pylons.length,
  );
  data.pylons.forEach((p, i) => {
    const { dir } = closestRoad(p);
    masts.setMatrixAt(
      i,
      new THREE.Matrix4()
        .makeRotationY(Math.atan2(dir[0], dir[1]))
        .setPosition(p[0], elevation(p), p[1]),
    );
    if (nav.isFree(p, 0.1)) nav.addObstacle(p, 0.15);
  });
  masts.castShadow = true;
  scene.add(masts);

  const dummy = new THREE.Object3D(),
    tint = new THREE.Color();
  const crownGeometry = new THREE.IcosahedronGeometry(1, 1);
  crownGeometry.computeVertexNormals();
  const simpleCrown = new THREE.IcosahedronGeometry(1.08, 0);
  const crownMeshes: THREE.InstancedMesh[] = [];
  const crownMaterial = new THREE.MeshLambertMaterial({ flatShading: true });
  const trunkGeometry = new THREE.CylinderGeometry(0.16, 0.26, 3, 5);
  const trunkMaterial = new THREE.MeshLambertMaterial({ color: "#6f5640" });
  let treeCount = 0;
  for (const [key, list] of trees) {
    treeCount += list.length;
    const crowns = new THREE.InstancedMesh(
      crownGeometry,
      crownMaterial,
      list.length,
    );
    const trunks = new THREE.InstancedMesh(
      trunkGeometry,
      trunkMaterial,
      list.length,
    );
    list.forEach(({ p, scale, poplar, tall }, i) => {
      dummy.rotation.set(0, i * 1.7, 0);
      dummy.scale.setScalar(scale);
      const ground = elevation(p);
      dummy.position.set(p[0], ground + 1.5 * scale, p[1]);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      if (poplar) dummy.scale.set(1.35 * scale, 5.6 * scale, 1.35 * scale);
      else if (tall) dummy.scale.set(2.3 * scale, 3.3 * scale, 2.3 * scale);
      else dummy.scale.set(2.5 * scale, 2.2 * scale, 2.5 * scale);
      dummy.position.y = ground + (poplar ? 7.2 : tall ? 5.6 : 4.4) * scale;
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
      crowns.setColorAt(
        i,
        tint.set(
          ["#5d8244", "#6c8f4a", "#4f7540", "#7d9a4e"][
            Math.floor(noise(p[0], p[1], 7) * 4)
          ],
        ),
      );
    });
    crowns.castShadow = trunks.castShadow = true;
    crownMeshes.push(crowns);
    const { x, z } = sector(key);
    const group = new THREE.Group();
    group.add(crowns, trunks);
    scene.add(group);
    far.add({ group, x, z });
  }
  const pole = new MeshBuilder();
  pole.box(0.14, 5.4, 0.14, 0, 0, 0, "#4b5553");
  pole.box(0.1, 0.1, 1.5, 0, 5.3, 0.7, "#4b5553");
  const poleGeometry = pole.build();
  const bulbGeometry = new THREE.BoxGeometry(0.3, 0.12, 0.6).translate(
    0,
    5.25,
    1.3,
  );
  const bulbMaterial = new THREE.MeshLambertMaterial({
    color: "#e8e2c8",
    emissive: "#ffd98a",
    emissiveIntensity: 0,
  });
  // Fake light pools on the ground: cheaper than hundreds of real lights.
  const poolGeometry = new THREE.CircleGeometry(5.5, 16)
    .rotateX(-Math.PI / 2)
    .translate(0, 0.02, 1.3);
  const poolColor = new Float32Array(
    poolGeometry.attributes.position.count * 3,
  );
  poolColor.set([1, 1, 1]);
  poolGeometry.setAttribute("color", new THREE.BufferAttribute(poolColor, 3));
  const poolMaterial = new THREE.MeshBasicMaterial({
    color: "#8a6a30",
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pools: THREE.InstancedMesh[] = [];
  for (const [key, list] of lamps) {
    const parts = [
      new THREE.InstancedMesh(poleGeometry, paint, list.length),
      new THREE.InstancedMesh(bulbGeometry, bulbMaterial, list.length),
      new THREE.InstancedMesh(poolGeometry, poolMaterial, list.length),
    ];
    list.forEach(({ p, angle }, i) => {
      dummy.position.set(p[0], elevation(p), p[1]);
      dummy.rotation.set(0, angle, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      for (const part of parts) part.setMatrixAt(i, dummy.matrix);
    });
    parts[0].castShadow = true;
    parts[2].visible = false;
    pools.push(parts[2]);
    sector(key).group.add(...parts);
  }

  const runwayLights = new RunwayLights();
  scene.add(runwayLights.group);

  const signed = new Set(
    fronts
      .map((f) => f.place)
      .filter((p) => KINDS[p.type].group !== "Scuole e servizi"),
  );
  const labels = data.places
    .filter(
      (p) =>
        !signed.has(p) &&
        !["telephone", "atm", "village", "hamlet"].includes(p.type),
    )
    .map((place) => {
      const sprite = textSprite(place.name);
      sprite.scale.multiplyScalar(1.15);
      sprite.position.set(
        place.point[0],
        elevation(place.point) + (nav.heightAt(place.point) || 3) + 4.2,
        place.point[1],
      );
      scene.add(sprite);
      return sprite;
    });

  const tuft = new MeshBuilder();
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4,
      r = 0.07 + 0.03 * i,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    const wide: [number, number] = [Math.cos(a) * 0.035, -Math.sin(a) * 0.035];
    tuft.tri(
      [x - wide[0], 0, z - wide[1]],
      [x + wide[0], 0, z + wide[1]],
      [x * 2.3, 0.2 + noise(i, 2) * 0.16, z * 2.3],
      "#ffffff",
    );
  }
  const grass = new THREE.InstancedMesh(
    tuft.build(),
    new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
    GRASS,
  );
  grass.frustumCulled = false;
  scene.add(grass);
  let grassAt: Point = [Infinity, Infinity];
  function scatter(p: Point) {
    grassAt = [...p];
    const step = 1.5,
      reach = 26;
    const cx = Math.round(p[0] / step),
      cz = Math.round(p[1] / step);
    let n = 0;
    for (let i = cx - reach; i <= cx + reach && n < GRASS; i++)
      for (let j = cz - reach; j <= cz + reach && n < GRASS; j++) {
        if (noise(i, j, 9) < 0.35) continue;
        const q: Point = [(i + noise(i, j)) * step, (j + noise(j, i)) * step];
        if (nav.roadClearance(q) < 0.4 || nav.heightAt(q) || nav.inDitch(q))
          continue;
        if (Math.hypot(q[0] - CANNON[0], q[1] - CANNON[1]) < 2.8) continue;
        if (
          !["field", "wild", "wood", "green", "verge"].includes(nav.groundAt(q))
        )
          continue;
        dummy.position.set(q[0], elevation(q), q[1]);
        dummy.rotation.set(0, noise(i, j, 3) * 6, 0);
        dummy.scale.setScalar(0.35 + noise(i, j, 4) * 0.5);
        dummy.updateMatrix();
        grass.setMatrixAt(n, dummy.matrix);
        grass.setColorAt(
          n++,
          tint.set(
            ["#7d9a47", "#8fa04e", "#748f46", "#a8a65a"][
              Math.floor(noise(i, j, 5) * 4)
            ],
          ),
        );
      }
    grass.count = n;
    grass.instanceMatrix.needsUpdate = true;
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
  }

  const sky = createSky();
  const hemisphere = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -75,
    right: 75,
    top: 75,
    bottom: -75,
    near: 1,
    far: 420,
  });
  sun.shadow.bias = -0.0001;
  sun.shadow.normalBias = 0.05;
  const sunDirection = new THREE.Vector3();
  const haze = new THREE.Fog("#fff");
  scene.fog = haze;
  scene.add(sky.group, hemisphere, sun, sun.target);
  const falling = new Precipitation(scene);
  const cloudCorners = sky.clouds.geometry.attributes.position.count;
  const cloudMaterial = sky.clouds.material as THREE.MeshLambertMaterial;
  let simple = false;
  let shown: Look;
  const nearby = grounds.map((g) => new Nearby(g));
  grounds.forEach(release);
  let shownAt: Point = [Infinity, Infinity];
  let shownRadius = 0;
  /** Graphics for weak devices: no shadows, a short view and fewer details. */
  function setSimple(on: boolean) {
    simple = on;
    sun.castShadow = !on;
    grass.visible = !on;
    for (const mesh of crownMeshes)
      mesh.geometry = on ? simpleCrown : crownGeometry;
    shownAt = [Infinity, Infinity];
    setSky(shown);
  }
  function setSky(look: Look) {
    shown = look;
    sky.paint(look.low, look.high);
    haze.color.copy(look.low);
    const [clear, thick] = look.haze;
    haze.near = simple ? Math.min(clear, 200) : clear;
    haze.far = simple ? Math.min(thick, SHORT) : thick;
    sky.range.visible = look.mountains;
    (sky.range.material as THREE.MeshBasicMaterial).color.copy(look.range);
    sky.night.visible = look.stars;
    // Whole clouds, so that none is cut in half.
    const clouds = Math.round(look.clouds * CLOUDS);
    sky.clouds.visible = clouds > 0;
    sky.clouds.geometry.setDrawRange(0, (clouds * cloudCorners) / CLOUDS);
    cloudMaterial.color.setScalar(1 - look.gloom * 0.35);
    cloudMaterial.emissive.set("#6d7480").multiplyScalar(1 - look.gloom * 0.5);
    hemisphere.color.copy(look.above);
    hemisphere.groundColor.copy(look.below);
    hemisphere.intensity = look.ambient;
    sun.color.copy(look.sun);
    sun.intensity = look.power;
    sunDirection.copy(look.from);
    bulbMaterial.emissiveIntensity = look.bulbs;
    runwayLights.set(look.bulbs);
    if (look.pools) poolMaterial.color.copy(look.pools);
    for (const pool of pools) pool.visible = !!look.pools;
    const share = simple ? 0.5 : 1;
    falling.set(look.rain * share, look.snow * share, look.wind, look.low);
  }
  setSky(chosen("day", false));

  return {
    treeCount,
    fuel,
    fronts,
    signs: { used: signs.used, room: signs.room, dropped: signs.dropped },
    roadside,
    posts: fronts.filter((f) => f.place.type === "post"),
    setSky,
    setSimple,
    fall: (dt: number, camera: THREE.Vector3) => falling.update(dt, camera),
    update(p: Point, seconds: number, camera: THREE.PerspectiveCamera) {
      showLights(seconds);
      playFountain(seconds, p);
      const reach = simple ? SHORT + SECTOR * 0.75 : 2500;
      plots.update(p, reach);
      const away = (s: { x: number; z: number }) =>
        Math.hypot(s.x - p[0], s.z - p[1]);
      for (const s of near.values())
        s.group.visible = away(s) < (simple ? 420 : 560);
      for (const s of far) s.group.visible = away(s) < reach;
      const required = simple
        ? SHORT
        : viewRadius(camera) +
          Math.hypot(camera.position.x - p[0], camera.position.z - p[1]);
      const moved = Math.hypot(p[0] - shownAt[0], p[1] - shownAt[1]);
      // Leave room for movement and small lens changes between index uploads.
      if (
        moved > 80 ||
        required + moved > shownRadius ||
        required + GROUND_MARGIN * 2 < shownRadius
      ) {
        shownAt = [...p];
        shownRadius = required + GROUND_MARGIN;
        for (const part of nearby) part.show(p, shownRadius);
      }
      for (const l of labels)
        l.visible = Math.hypot(l.position.x - p[0], l.position.z - p[1]) < 140;
      if (!simple && Math.hypot(p[0] - grassAt[0], p[1] - grassAt[1]) > 10)
        scatter(p);
      const ground = elevation(p);
      sky.group.position.set(p[0], ground, p[1]);
      // Snap to whole metres so shadow edges do not crawl.
      sun.target.position.set(Math.round(p[0]), ground, Math.round(p[1]));
      sun.position.copy(sun.target.position).addScaledVector(sunDirection, 200);
    },
  };
}
export type World = ReturnType<typeof createWorld>;
