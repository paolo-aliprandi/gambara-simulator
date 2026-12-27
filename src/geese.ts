import * as THREE from "three";
import { say } from "./actors";
import { angleDelta } from "./driving";
import { pointInRing, type Point } from "./geo";
import { MeshBuilder } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { shrub, type At } from "./street";
import { elevation } from "./terrain";

/** Grass on the left bank of the Gambara, just below the bridge. */
export const GEESE: Point[] = [
  [808, 19],
  [817, 17.5],
  [820.3, 33],
  [821.6, 42],
  [812.6, 42.5],
  [810.6, 31],
  [808, 19],
];
/** Middle of the stretch of river where they swim, and its half-axes. */
const POND = { centre: [802.6, 27] as Point, across: 2.6, along: 8 };
const FLOCK = 9,
  AFLOAT = ["goose", "goose", "drake", "duck", "duckling", "duckling"] as const;
const WATER = 0.75,
  SHY = 3.2;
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
  const hut: Point = [814.6, 20.6];
  const m = new Prop(at(hut), hut, -0.25);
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
  const trough: Point = [812.4, 23.4];
  const t = new Prop(at(trough), trough, 1.3, "detail");
  t.box(0, 0, 0, 1.2, 0.2, 0.4, "#a9a59a");
  t.box(0, 0.2, 0, 1.05, 0.01, 0.26, "#d9b95a");
  nav.addObstacle(trough, 0.45);
  // Looking over the water.
  const seat: Point = [818.6, 34.5];
  const bench = new Prop(at(seat), seat, -Math.PI / 2 - 0.2);
  bench.box(0, 0.4, 0, 1.7, 0.08, 0.45, TIMBER);
  bench.box(0, 0.62, -0.24, 1.7, 0.3, 0.06, TIMBER);
  for (const x of [-0.65, 0.65])
    bench.box(x, 0, -0.05, 0.1, 0.92, 0.4, "#4b5553", 0.02);
  nav.addWall(bench.spot(-0.8, 0), bench.spot(0.8, 0));
  for (const p of [
    [808.9, 21.5],
    [810.4, 27.6],
    [812.7, 39.5],
    [816.6, 41.2],
  ] as Point[])
    shrub(at, p, 0.38);

  const ashore = (p: Point) => pointInRing(p, GEESE) && nav.isFree(p, 0.35);
  const somewhere = (): Point => {
    for (let i = 0; i < 60; i++) {
      const p: Point = [808 + Math.random() * 13.6, 17.5 + Math.random() * 25];
      if (ashore(p)) return p;
    }
    return [814, 30];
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
    const near = Math.hypot(viewer[0] - 813, viewer[1] - 30) < 220;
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
      // The bed runs slightly east of south.
      const lean = 0.12 * Math.cos(a) * along;
      const p: Point = [
        centre[0] + Math.sin(a) * across + lean,
        centre[1] + Math.cos(a) * along,
      ];
      group.position.set(
        p[0],
        elevation(p) -
          WATER -
          0.16 * group.scale.y +
          Math.sin(seconds * 2 + i) * 0.015,
        p[1],
      );
      group.rotation.y = Math.atan2(
        Math.cos(a) * across - 0.12 * Math.sin(a) * along,
        -Math.sin(a) * along,
      );
      neck.rotation.x = 0.1 + Math.sin(seconds * 1.3 + i) * 0.08;
    });
  };
}
