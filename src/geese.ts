import * as THREE from "three";
import { say } from "./actors";
import { angleDelta, direction } from "./driving";
import { pointInRing, type Point } from "./geo";
import { MeshBuilder } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { shrub, type At } from "./street";
import { elevation, WATERLINE } from "./terrain";

/** Grass between the Gambara and the path, across from the Madonna della Neve. */
export const GEESE: Point[] = [
  [840.4, -208],
  [844.8, -208],
  [840.1, -200],
  [833.9, -190],
  [828.7, -180],
  [826.4, -176],
  [823.2, -176],
  [825, -180],
  [829.6, -190],
  [835.9, -200],
  [840.4, -208],
];
const MIDDLE: Point = [832, -190];
/** Middle of the stretch of river where they swim, and its half-axes. */
export const POND = {
  centre: [823.5, -190] as Point,
  across: 2.6,
  along: 10,
  /** Which way the river runs. */
  heading: -0.52,
};
/** Towards the water from the bank. */
const RIVERWARDS = POND.heading - Math.PI / 2;
const FLOCK = 9,
  AFLOAT = ["goose", "goose", "drake", "duck", "duckling", "duckling"] as const;
const SHY = 3.2;
type Kind = "goose" | (typeof AFLOAT)[number];
const PLUMAGE: Record<Kind, { body: string; head: string; size: number }> = {
  goose: { body: "#f4f1e8", head: "#f7f5ee", size: 1 },
  drake: { body: "#a8a598", head: "#2f6b45", size: 0.72 },
  duck: { body: "#8a6a48", head: "#7a5c3e", size: 0.68 },
  duckling: { body: "#e6c65a", head: "#e9cd68", size: 0.36 },
};
const material = new THREE.MeshLambertMaterial({ vertexColors: true });

function createBird(kind: Kind, legs: boolean) {
  const { body, head, size } = PLUMAGE[kind];
  const group = new THREE.Group();
  const mesh = (draw: (b: MeshBuilder) => void) => {
    const b = new MeshBuilder();
    draw(b);
    const m = new THREE.Mesh(b.build(), material);
    m.castShadow = true;
    return m;
  };
  const trunk = mesh((b) => {
    b.box(0.3, 0.26, 0.56, 0, 0.2, 0, body, 0.05);
    b.box(0.18, 0.12, 0.2, 0, 0.34, -0.32, body, 0.04);
    for (const x of [-0.16, 0.16])
      b.box(0.05, 0.17, 0.4, x, 0.26, -0.04, body, 0.02);
    if (legs)
      for (const x of [-0.08, 0.08]) {
        b.box(0.03, 0.22, 0.03, x, 0, 0, "#e08a2c");
        b.box(0.09, 0.02, 0.12, x, 0, 0.04, "#e08a2c");
      }
  });
  // Turns about the shoulders, so that the beak reaches the grass.
  const long = kind === "goose" ? 0.42 : 0.2;
  const neck = mesh((b) => {
    b.box(0.1, long, 0.11, 0, 0, 0, head, 0.01);
    b.box(0.14, 0.13, 0.19, 0, long - 0.02, 0.04, head, 0.02);
    b.box(0.08, 0.05, 0.12, 0, long + 0.01, 0.18, "#e8952f", 0.01);
    for (const x of [-0.072, 0.072])
      b.box(0.01, 0.03, 0.03, x, long + 0.05, 0.08, "#22221f");
  });
  neck.position.set(0, 0.38, 0.22);
  group.add(trunk, neck);
  group.scale.setScalar(size);
  return { group, neck };
}

type Goose = ReturnType<typeof createBird> & {
  p: Point;
  heading: number;
  target: Point | null;
  wait: number;
};

/** The geese by the river: a hut, a trough, a bench, and the birds. */
export function addGeese(at: At, nav: Navigation, scene: THREE.Scene) {
  const TIMBER = "#8a6a48",
    ROOF = "#8f4a36";
  const hut: Point = [840.2, -203.2];
  const m = new Prop(at(hut), hut, RIVERWARDS);
  m.box(0, 0, 0, 1.5, 0.12, 1.3, "#6f563b");
  m.box(0, 0.12, 0, 1.4, 0.75, 1.2, TIMBER);
  m.box(0, 0.12, 0.6, 0.5, 0.5, 0.04, "#2d2620");
  m.slab(
    [
      [-0.9, 0.82],
      [0.9, 0.82],
      [0, 1.4],
    ],
    -0.75,
    0.78,
    ROOF,
  );
  m.box(0, 0, 0.95, 0.5, 0.07, 0.6, TIMBER);
  nav.addObstacle(hut, 0.85);
  const trough: Point = [836.2, -197.6];
  const t = new Prop(at(trough), trough, RIVERWARDS, "detail");
  t.box(0, 0, 0, 1.2, 0.2, 0.4, "#a9a59a");
  t.box(0, 0.2, 0, 1.05, 0.01, 0.26, "#d9b95a");
  nav.addObstacle(trough, 0.45);
  // Looking over the water.
  const seat: Point = [831, -186];
  const bench = new Prop(at(seat), seat, RIVERWARDS);
  bench.box(0, 0.4, 0, 1.7, 0.08, 0.45, TIMBER);
  bench.box(0, 0.62, -0.24, 1.7, 0.3, 0.06, TIMBER);
  for (const x of [-0.65, 0.65])
    bench.box(x, 0, -0.05, 0.1, 0.92, 0.4, "#4b5553", 0.02);
  nav.addWall(bench.spot(-0.8, 0), bench.spot(0.8, 0));
  for (const p of [
    [840, -206.4],
    [833.6, -194.8],
    [828, -185.6],
    [824.6, -178],
  ] as Point[])
    shrub(at, p, 0.38);

  const ashore = (p: Point) => pointInRing(p, GEESE) && nav.isFree(p, 0.35);
  const somewhere = (): Point => {
    for (let i = 0; i < 60; i++) {
      const p: Point = [823 + Math.random() * 22, -208 + Math.random() * 32];
      if (ashore(p)) return p;
    }
    return [...MIDDLE];
  };
  const flock = Array.from({ length: FLOCK }, (): Goose => {
    const bird = createBird("goose", true);
    scene.add(bird.group);
    return {
      ...bird,
      p: somewhere(),
      heading: Math.random() * 6,
      target: null,
      wait: Math.random() * 6,
    };
  });
  const swimmers = AFLOAT.map((kind) => {
    const bird = createBird(kind, false);
    scene.add(bird.group);
    return bird;
  });

  let last = 0,
    quiet = 0;
  return (seconds: number, viewer: Point) => {
    const dt = Math.min(0.1, Math.max(0, seconds - last));
    last = seconds;
    const near = Math.hypot(viewer[0] - MIDDLE[0], viewer[1] - MIDDLE[1]) < 220;
    for (const { group } of [...flock, ...swimmers]) group.visible = near;
    if (!near) return;
    quiet -= dt;
    for (const [i, g] of flock.entries()) {
      const away = Math.hypot(g.p[0] - viewer[0], g.p[1] - viewer[1]);
      const scared = away < SHY;
      if (scared && quiet < 0) {
        quiet = 3;
        say(g.group, ["Qua qua!", "Honk!", "Sssss!"][i % 3]);
      }
      if (scared && away > 0.01) {
        // Away from whoever comes, or along the edge of the grass.
        const from = Math.atan2(g.p[0] - viewer[0], g.p[1] - viewer[1]);
        for (const turn of [0, 0.7, -0.7, 1.4, -1.4]) {
          const q: Point = [
            g.p[0] + Math.sin(from + turn) * 1.5,
            g.p[1] + Math.cos(from + turn) * 1.5,
          ];
          if (!ashore(q)) continue;
          g.target = q;
          break;
        }
      } else if (!g.target && (g.wait -= dt) < 0) g.target = somewhere();
      let moving = 0;
      if (g.target) {
        const [dx, dz] = [g.target[0] - g.p[0], g.target[1] - g.p[1]];
        const left = Math.hypot(dx, dz);
        const pace = Math.min(left, (scared ? 2.4 : 0.5) * dt);
        const q: Point =
          left > 0.05
            ? [g.p[0] + (dx / left) * pace, g.p[1] + (dz / left) * pace]
            : g.p;
        if (left < 0.1 || !ashore(q)) {
          g.target = null;
          g.wait = 2 + Math.random() * 8;
        } else {
          g.p = q;
          moving = scared ? 14 : 7;
          g.heading +=
            angleDelta(g.heading, Math.atan2(dx, dz)) * (1 - Math.exp(-6 * dt));
        }
      }
      g.group.position.set(g.p[0], elevation(g.p), g.p[1]);
      g.group.rotation.set(
        0,
        g.heading,
        moving ? Math.sin(seconds * moving + i) * 0.09 : 0,
      );
      // Grazing when still, now and then with the head up.
      const graze = !moving && Math.sin(seconds * 0.6 + i * 2.1) > -0.2;
      const bow = graze ? 1.9 + Math.sin(seconds * 5 + i) * 0.12 : 0.12;
      g.neck.rotation.x += (bow - g.neck.rotation.x) * (1 - Math.exp(-4 * dt));
    }
    swimmers.forEach(({ group, neck }, i) => {
      // One behind the other, round and round.
      const a = seconds * 0.07 - [0, 0.35, 2.6, 2.9, 3.1, 3.25][i];
      const { centre, across, along } = POND;
      const [dx, dz] = direction(POND.heading);
      const side = Math.sin(a) * across,
        ahead = Math.cos(a) * along;
      const p: Point = [
        centre[0] + dz * side + dx * ahead,
        centre[1] - dx * side + dz * ahead,
      ];
      group.position.set(
        p[0],
        elevation(p) -
          WATERLINE -
          0.16 * group.scale.y +
          Math.sin(seconds * 2 + i) * 0.015,
        p[1],
      );
      group.rotation.y =
        POND.heading + Math.atan2(Math.cos(a) * across, -Math.sin(a) * along);
      neck.rotation.x = 0.1 + Math.sin(seconds * 1.3 + i) * 0.08;
    });
  };
}
