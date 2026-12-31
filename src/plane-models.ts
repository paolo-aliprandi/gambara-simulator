import * as THREE from "three";
import { redDevilsTail } from "./red-devils";

type V3 = [number, number, number];
export type Airframe = {
  skin: THREE.Material;
  fire: THREE.Material;
  body: THREE.BufferGeometry;
  gear: THREE.BufferGeometry;
  flame: THREE.BufferGeometry;
  /** Hot end of the exhausts, without the afterburner. */
  glow: THREE.BufferGeometry;
  ember: THREE.Material;
  panels: Panel[];
  /** Special colours on the tail. */
  tail?: { geometry: THREE.BufferGeometry; material: THREE.Material };
  /** Wings of variable sweep, left and right, around their pivots. */
  wings?: { geometry: THREE.BufferGeometry; pivot: V3 }[];
};
/** A flap or an airbrake: hidden in the skin until it swings out. */
export type Panel = {
  geometry: THREE.BufferGeometry;
  hinge: V3;
  axis: THREE.Vector3;
  /** Radians, wide open. */
  angle: number;
  /** Metres it moves back while opening. */
  slide: number;
  /** Which of the `wings` carries it, if any. */
  wing?: number;
};
/** Cross section of a hull: `mid` is the height of its widest point. */
type Ring = {
  z: number;
  /** Half width. */
  w: number;
  top: number;
  low: number;
  mid?: number;
  x?: number;
  /** 1 ellipse, less for square corners, more for a sharp chine. */
  edge?: number;
};
const ring = (
  z: number,
  w: number,
  top: number,
  low: number,
  mid?: number,
  edge = 1,
  x = 0,
): Ring => ({ z, w, top, low, mid, edge, x });

/** Real metres, nose towards +z, wheels at y 0. */
class Skin {
  private position: number[] = [];
  private normal: number[] = [];
  private color: number[] = [];
  private put(p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color) {
    this.position.push(p.x, p.y, p.z);
    this.normal.push(n.x, n.y, n.z);
    this.color.push(c.r, c.g, c.b);
  }
  tri(a: V3, b: V3, c: V3, color: string) {
    const [p, q, r] = [a, b, c].map((v) => new THREE.Vector3(...v));
    const n = q.clone().sub(p).cross(r.clone().sub(p)).normalize();
    const tint = new THREE.Color(color);
    for (const v of [p, q, r]) this.put(v, n, tint);
  }
  quad(a: V3, b: V3, c: V3, d: V3, color: string) {
    this.tri(a, b, c, color);
    this.tri(a, c, d, color);
  }
  /** Rounded hull through the rings, from the tail to the nose or back. */
  loft(rings: Ring[], color: string, sides = 14, ends = "") {
    if (rings[0].z > rings[rings.length - 1].z) rings = [...rings].reverse();
    const bend = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
    const points = rings.map((r) => {
      const mid = r.mid ?? (r.top + r.low) / 2,
        e = r.edge ?? 1;
      return Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * Math.PI * 2;
        const up = bend(Math.sin(a), e);
        return new THREE.Vector3(
          (r.x ?? 0) + bend(Math.cos(a), e) * r.w,
          mid + up * (up > 0 ? r.top - mid : mid - r.low),
          r.z,
        );
      });
    });
    const normals = points.map((row, k) =>
      row.map((_, i) => {
        const before = points[Math.max(0, k - 1)][i],
          after = points[Math.min(points.length - 1, k + 1)][i];
        const round = row[(i + 1) % sides]
          .clone()
          .sub(row[(i + sides - 1) % sides]);
        return round.cross(after.clone().sub(before)).normalize();
      }),
    );
    const tint = new THREE.Color(color);
    for (let k = 1; k < points.length; k++)
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        for (const [r, s] of [
          [k - 1, i],
          [k - 1, j],
          [k, j],
          [k - 1, i],
          [k, j],
          [k, i],
        ])
          this.put(points[r][s], normals[r][s], tint);
      }
    if (ends)
      for (const [row, flip] of [
        [points[0], false],
        [points[points.length - 1], true],
      ] as const)
        for (let i = 2; i < sides; i++) {
          const [a, b, c] = [row[0], row[i - 1], row[i]].map((v): V3 => [
            v.x,
            v.y,
            v.z,
          ]);
          if (flip) this.tri(a, b, c, ends);
          else this.tri(a, c, b, ends);
        }
  }
  /** Thin wing: four corners, thickest at two fifths of the chord. */
  wing(
    root: [front: V3, back: V3],
    tip: [front: V3, back: V3],
    thick: number,
    color: string,
    /** Which way the thickness goes. */
    out: V3 = [0, 1, 0],
  ) {
    const at = ([f, b]: [V3, V3], share: number, off: number): V3 => [
      f[0] + (b[0] - f[0]) * share + out[0] * off,
      f[1] + (b[1] - f[1]) * share + out[1] * off,
      f[2] + (b[2] - f[2]) * share + out[2] * off,
    ];
    const half = thick / 2;
    for (const s of [1, -1]) {
      const r = at(root, 0.4, half * s),
        t = at(tip, 0.4, half * s * 0.45);
      // Wound so that each side faces outwards whichever way it points.
      const side = (a: V3, b: V3, c: V3, d: V3) => {
        const u = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
        const v = new THREE.Vector3(...d).sub(new THREE.Vector3(...a));
        if (u.cross(v).dot(new THREE.Vector3(...out)) * s > 0)
          this.quad(a, b, c, d, color);
        else this.quad(d, c, b, a, color);
      };
      side(root[0], tip[0], t, r);
      side(r, t, tip[1], root[1]);
    }
    const up = at(tip, 0.4, half * 0.45),
      down = at(tip, 0.4, -half * 0.45);
    this.tri(tip[0], up, tip[1], color);
    this.tri(tip[0], tip[1], down, color);
  }
  /** Flat disc standing on its edge, facing sideways. */
  disc(at: V3, r: number, side: number, color: string) {
    const n = 14;
    const p = (i: number): V3 => {
      const a = (i / n) * Math.PI * 2;
      return [at[0], at[1] + Math.sin(a) * r, at[2] + Math.cos(a) * r];
    };
    for (let i = 0; i < n; i++)
      if (side > 0) this.tri(at, p(i + 1), p(i), color);
      else this.tri(at, p(i), p(i + 1), color);
  }
  roundel(at: V3, r: number, side: number, rings: string[]) {
    rings.forEach((c, i) =>
      this.disc(
        [at[0] + side * i * 0.012, at[1], at[2]],
        r * (1 - i / 3),
        side,
        c,
      ),
    );
  }
  wheel(at: V3, r: number, w: number) {
    const n = 12;
    const p = (i: number, x: number): V3 => {
      const a = (i / n) * Math.PI * 2;
      return [at[0] + x, at[1] + Math.sin(a) * r, at[2] + Math.cos(a) * r];
    };
    for (let i = 0; i < n; i++)
      this.quad(p(i, -w), p(i + 1, -w), p(i + 1, w), p(i, w), "#1d1f1f");
    for (const s of [1, -1]) {
      this.disc([at[0] + s * w, at[1], at[2]], r, s, "#1d1f1f");
      this.disc([at[0] + s * (w + 0.01), at[1], at[2]], r * 0.5, s, "#d8d8d2");
    }
  }
  box([x, y, z]: V3, [w, h, d]: V3, color: string) {
    const p = (i: number, j: number, k: number): V3 => [
      x + (i * w) / 2,
      y + (j * h) / 2,
      z + (k * d) / 2,
    ];
    for (const s of [1, -1]) {
      this.quad(p(s, -1, s), p(s, -1, -s), p(s, 1, -s), p(s, 1, s), color);
      this.quad(p(-s, -1, s), p(s, -1, s), p(s, 1, s), p(-s, 1, s), color);
      this.quad(p(-1, s, s), p(1, s, s), p(1, s, -s), p(-1, s, -s), color);
    }
  }
  /** Numbers in seven strokes, read from the given side. */
  code(
    text: string,
    side: number,
    /** Position on the skin of a point `along` and `up` the writing. */
    place: (along: number, up: number) => V3,
    height: number,
    color: string,
  ) {
    const LIT: Record<string, string> = {
      "0": "abcdef",
      "1": "bc",
      "3": "abcdg",
      "4": "bcfg",
      "6": "acdefg",
      "7": "abc",
      "-": "g",
    };
    const w = height * 0.5,
      t = height * 0.16;
    const bars: Record<string, [number, number, number, number]> = {
      a: [0, height - t, w, height],
      b: [w - t, height / 2, w, height],
      c: [w - t, 0, w, height / 2],
      d: [0, 0, w, t],
      e: [0, 0, t, height / 2],
      f: [0, height / 2, t, height],
      g: [0, (height - t) / 2, w, (height + t) / 2],
    };
    const pitch = height * 0.72;
    const start = (-pitch * text.length) / 2;
    [...text].forEach((c, i) => {
      for (const bar of LIT[c]) {
        const [x0, y0, x1, y1] = bars[bar];
        const p = (x: number, y: number) =>
          place(-side * (start + i * pitch + x), y);
        this.quad(p(x0, y0), p(x1, y0), p(x1, y1), p(x0, y1), color);
      }
    });
  }
  build() {
    const g = new THREE.BufferGeometry();
    const set = (name: string, values: number[]) =>
      g.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
    set("position", this.position);
    set("normal", this.normal);
    set("color", this.color);
    return g;
  }
}

const skin = new THREE.MeshLambertMaterial({
  vertexColors: true,
  side: THREE.DoubleSide,
});
const fire = new THREE.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.75,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const ember = new THREE.MeshBasicMaterial({
  vertexColors: true,
  side: THREE.DoubleSide,
});
const PLAIN = ["#3f7a4d", "#eceae2", "#b8372f"];
const FAINT = ["#6a6f74", "#494d52", "#6a6f74"];
const LEG = "#dcdcd6";
const SIDES = [1, -1];
const LINING = "#e4e3da";

function flames(jets: { x: number; y: number; z: number; r: number }[]) {
  const s = new Skin();
  for (const { x, y, z, r } of jets) {
    const cone = (r: number, long: number, color: string) =>
      s.loft(
        [
          ring(z, r, y + r, y - r, y, 1, x),
          ring(z - long * 0.35, r * 0.8, y + r * 0.8, y - r * 0.8, y, 1, x),
          ring(z - long, 0.03, y + 0.03, y - 0.03, y, 1, x),
        ],
        color,
        10,
      );
    cone(r * 0.85, 3.6, "#e2632a");
    cone(r * 0.55, 2.3, "#9ab6ff");
  }
  return s.build();
}

/** A red-hot rim around each nozzle, brighter inside. */
function embers(jets: { x: number; y: number; z: number; r: number }[]) {
  const s = new Skin();
  for (const { x, y, z, r } of jets) {
    const disc = (z: number, r: number) => ring(z, r, y + r, y - r, y, 1, x);
    s.loft([disc(z + 0.28, r * 1.09), disc(z, r)], "#b8341a", 14);
    [
      [1, "#d8431c"],
      [0.72, "#f47a26"],
      [0.42, "#ffc061"],
    ].forEach(([share, color], i) => {
      const at = (k: number): V3 => {
        const a = (k / 14) * Math.PI * 2;
        const wide = r * (share as number);
        return [x + Math.cos(a) * wide, y + Math.sin(a) * wide, z - i * 0.02];
      };
      for (let k = 0; k < 14; k++)
        s.tri([x, y, z - i * 0.02], at(k), at(k + 1), color as string);
    });
  }
  return s.build();
}

/** A plate hinged along its front edge, from `a` to `b`. */
function panel(
  a: V3,
  b: V3,
  chord: number,
  angle: number,
  color: string,
  { slide = 0, wing, inner = color }: Partial<Panel> & { inner?: string } = {},
): Panel {
  const s = new Skin();
  const end: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const axis = new THREE.Vector3(...end).normalize();
  const back = new THREE.Vector3(0, 0, -1);
  // Thickness, across the plate.
  const t = axis.clone().cross(back).normalize().multiplyScalar(0.025);
  const at = (p: V3, z: number, side: number): V3 => [
    p[0] + t.x * side,
    p[1] + t.y * side,
    p[2] + t.z * side - z,
  ];
  const zero: V3 = [0, 0, 0];
  const face = (side: number) => [
    at(zero, 0, side),
    at(end, 0, side),
    at(end, chord, side),
    at(zero, chord, side),
  ];
  const [p, q] = [face(1), face(-1)];
  // Opening one way shows the lining on the opposite side.
  const lining = angle > 0;
  s.quad(p[0], p[3], p[2], p[1], lining ? color : inner);
  s.quad(q[0], q[1], q[2], q[3], lining ? inner : color);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    s.quad(p[i], p[j], q[j], q[i], color);
  }
  return { geometry: s.build(), hinge: a, axis, angle, slide, wing };
}

/** Panavia Tornado of the 6th Wing: all grey, black nose, light blue band. */
export function tornado(special = false): Airframe {
  const GREY = "#8f9694",
    DARK = "#6f7675",
    BLACK = "#26292a";
  const s = new Skin();
  s.box([0, 1.95, 8.9], [0.05, 0.05, 1.3], "#b9b9b2");
  s.loft(
    [
      ring(8.3, 0.04, 1.99, 1.91),
      ring(7.3, 0.29, 2.24, 1.68),
      ring(6.2, 0.5, 2.5, 1.5),
      ring(5.6, 0.58, 2.64, 1.45),
    ],
    BLACK,
  );
  s.loft(
    [
      ring(5.6, 0.58, 2.64, 1.45),
      ring(4.4, 0.7, 2.82, 1.36),
      ring(3, 0.76, 2.98, 1.3, 2, 0.85),
      ring(1.5, 0.98, 3.02, 1.24, 2, 0.75),
      ring(-1, 1.28, 2.98, 1.24, 2.05, 0.65),
      ring(-4, 1.22, 2.9, 1.28, 2.05, 0.65),
      ring(-6.5, 1.02, 2.68, 1.42, 2.05, 0.7),
      ring(-7.2, 0.95, 2.56, 1.52, 2.05, 0.75),
    ],
    GREY,
    18,
    DARK,
  );
  // Raised spine from the cockpit to the fin.
  s.loft(
    [
      ring(1.8, 0.36, 3.24, 2.6),
      ring(-1, 0.34, 3.22, 2.6),
      ring(-3.5, 0.24, 3.12, 2.6),
      ring(-6.4, 0.1, 2.8, 2.5),
    ],
    GREY,
    10,
  );
  const glass = "#2d3d42";
  s.loft(
    [
      ring(5.35, 0.12, 2.76, 2.5),
      ring(4.5, 0.46, 3.24, 2.5),
      ring(3.6, 0.53, 3.45, 2.5),
      ring(2.4, 0.5, 3.42, 2.5),
      ring(1.2, 0.3, 3.22, 2.5),
    ],
    glass,
    14,
  );
  // Frames of the canopy, between the windscreen and the two seats.
  for (const [z, w, top] of [
    [4.55, 0.47, 3.25],
    [2.75, 0.53, 3.47],
  ])
    s.loft(
      [ring(z + 0.05, w, top, 2.5), ring(z - 0.05, w, top, 2.5)],
      DARK,
      14,
    );
  for (const x of SIDES) {
    s.loft(
      [
        ring(2.3, 0.4, 2.42, 1.2, undefined, 0.35, x * 1.1),
        ring(1, 0.42, 2.45, 1.16, undefined, 0.35, x * 1.12),
        ring(-1.6, 0.36, 2.4, 1.2, undefined, 0.4, x * 1.05),
        ring(-3.4, 0.2, 2.3, 1.35, undefined, 0.5, x * 1.05),
      ],
      GREY,
      16,
    );
    s.box([x * 1.1, 1.81, 2.29], [0.72, 1.06, 0.04], "#141616");
    // Fixed part of the wing, in front of the hinge.
    s.wing(
      [
        [x * 0.9, 2.62, 2.9],
        [x * 0.9, 2.62, -1.8],
      ],
      [
        [x * 1.95, 2.62, 0.9],
        [x * 1.95, 2.62, -1.4],
      ],
      0.3,
      GREY,
    );
    s.wing(
      [
        [x * 0.95, 2.05, -5.1],
        [x * 0.95, 2.05, -7.9],
      ],
      [
        [x * 3.4, 1.95, -7.4],
        [x * 3.4, 1.95, -8.6],
      ],
      0.16,
      GREY,
    );
    // Drop tanks on their pylons.
    const r = 0.36;
    s.loft(
      [
        [3, 0.03],
        [2.2, 0.26],
        [1.2, r],
        [-1.2, r],
        [-2.4, 0.22],
        [-3, 0.04],
      ].map(([z, w]) => ring(z, w, 1.75 + w, 1.75 - w, 1.75, 1, x * 2.5)),
      GREY,
      12,
    );
    s.box([x * 2.5, 2.3, -0.2], [0.1, 0.5, 1.7], DARK);
    s.wing(
      [
        [x * 2.5, 1.95, -2],
        [x * 2.5, 1.95, -2.9],
      ],
      [
        [x * 3, 1.95, -2.6],
        [x * 3, 1.95, -3],
      ],
      0.05,
      GREY,
    );
    // Nozzles, dark inside.
    s.loft(
      [
        ring(-6.9, 0.5, 2.5, 1.5, 2, 1, x * 0.5),
        ring(-7.6, 0.48, 2.48, 1.52, 2, 1, x * 0.5),
        ring(-8.05, 0.4, 2.4, 1.6, 2, 1, x * 0.5),
      ],
      "#4a4744",
      14,
      "#191817",
    );
    s.roundel([x * 1.545, 1.85, 0.3], 0.32, x, PLAIN);
    s.code(
      special ? "6-13" : "6-76",
      x,
      (along, up) => [x * 0.79, 1.72 + up, 3.55 + along],
      0.42,
      "#2f3334",
    );
  }
  const fin = (share: number): [V3, V3] => [
    [0, 2.85 + 3.1 * share, -2.7 - 3.6 * share],
    [0, 2.85 + 3.1 * share, -7.3 - 0.8 * share],
  ];
  const side: V3 = [1, 0, 0];
  if (special) s.wing(fin(0), fin(1), 0.26, "#202124", side);
  else {
    s.wing(fin(0), fin(0.74), 0.26, GREY, side);
    s.wing(fin(0.74), fin(0.88), 0.12, "#5f9fc9", side);
    s.wing(fin(0.88), fin(1), 0.11, GREY, side);
  }

  const g = new Skin();
  g.box([0, 0.95, 4.3], [0.13, 1.1, 0.13], LEG);
  g.box([0, 1.2, 3.85], [0.07, 0.6, 0.6], GREY);
  for (const x of SIDES) {
    g.wheel([x * 0.17, 0.29, 4.3], 0.29, 0.08);
    g.wheel([x * 1.4, 0.42, -1.3], 0.42, 0.14);
    g.box([x * 1.15, 0.95, -1.3], [0.17, 1.1, 0.17], LEG);
    g.box([x * 1.25, 0.42, -1.3], [0.3, 0.12, 0.12], LEG);
    g.box([x * 0.82, 1, -0.7], [0.05, 0.6, 1.5], GREY);
  }

  const wings = SIDES.map((x) => {
    const w = new Skin();
    w.wing(
      [
        [x * -0.35, 0, 1.15],
        [x * -0.35, 0, -1.6],
      ],
      [
        [x * 5.35, 0.02, -1.35],
        [x * 5.35, 0.02, -2.35],
      ],
      0.24,
      GREY,
    );
    return { geometry: w.build(), pivot: [x * 1.75, 2.66, 0.35] as V3 };
  });
  return {
    skin,
    fire,
    body: s.build(),
    gear: g.build(),
    tail: special ? redDevilsTail(fin, 0.26) : undefined,
    wings,
    flame: flames(SIDES.map((x) => ({ x: x * 0.5, y: 2, z: -8, r: 0.42 }))),
    panels: SIDES.flatMap((x, i) => [
      // Flaps along the moving wing, which they follow as it sweeps.
      panel(
        [x * 0.5, -0.02, -1.15],
        [x * 4.6, 0, -1.72],
        0.75,
        -x * 0.7,
        GREY,
        { slide: 0.4, wing: i, inner: LINING },
      ),
      // Airbrakes on the back, at both sides of the fin.
      panel(
        [x * 0.28, 2.63, -4.3],
        [x * 0.82, 2.5, -4.3],
        1.55,
        x * 0.95,
        GREY,
        { inner: LINING },
      ),
    ]),
    glow: embers(SIDES.map((x) => ({ x: x * 0.5, y: 2, z: -8.07, r: 0.41 }))),
    ember,
  };
}

/** Lockheed Martin F-35A: dark, faceted, with a golden canopy. */
export function f35(): Airframe {
  const GREY = "#5b6066",
    LIGHT = "#71767b",
    DARK = "#3d4145";
  const s = new Skin();
  s.loft(
    [ring(7.85, 0.03, 2.03, 1.97, 2), ring(6.9, 0.44, 2.33, 1.74, 2, 1.1)],
    LIGHT,
    16,
  );
  s.loft(
    [
      ring(6.9, 0.44, 2.33, 1.74, 2, 1.1),
      ring(5.5, 0.88, 2.76, 1.42, 2.05, 1.05),
      ring(4, 1.1, 2.95, 1.25, 2.1, 1),
      ring(2.6, 1.3, 3, 1.15, 2.15, 0.9),
      ring(1.2, 1.7, 3.05, 1.1, 2.2, 0.8),
      ring(-1, 1.95, 3.06, 1.05, 2.25, 0.75),
      ring(-3.5, 1.85, 2.98, 1.15, 2.25, 0.75),
      ring(-5.5, 1.35, 2.84, 1.35, 2.2, 0.8),
      ring(-6.6, 0.86, 2.7, 1.5, 2.1, 0.95),
    ],
    GREY,
    20,
    DARK,
  );
  s.loft(
    [
      ring(5.5, 0.1, 2.8, 2.5),
      ring(4.7, 0.5, 3.28, 2.5),
      ring(3.8, 0.6, 3.52, 2.5),
      ring(2.8, 0.58, 3.5, 2.5),
      ring(2, 0.5, 3.3, 2.5),
    ],
    "#7a5f2c",
    14,
  );
  s.loft(
    [
      ring(2.02, 0.51, 3.32, 2.5),
      ring(0.4, 0.52, 3.26, 2.5),
      ring(-2.2, 0.34, 3.12, 2.5),
      ring(-4.8, 0.1, 2.9, 2.4),
    ],
    GREY,
    14,
  );
  // Bow of the windscreen.
  s.loft([ring(4.36, 0.57, 3.42, 2.5), ring(4.26, 0.57, 3.42, 2.5)], DARK, 14);
  for (const x of SIDES) {
    // Slanted intakes on the cheeks.
    s.loft(
      [
        ring(3.1, 0.27, 2.5, 1.5, undefined, 0.6, x * 1.27),
        ring(1.6, 0.4, 2.64, 1.25, undefined, 0.6, x * 1.36),
        ring(-0.6, 0.35, 2.6, 1.25, undefined, 0.6, x * 1.55),
      ],
      GREY,
      14,
      "#17191a",
    );
    s.wing(
      [
        [x * 1.5, 2.42, 2.1],
        [x * 1.5, 2.42, -4.2],
      ],
      [
        [x * 5.35, 2.36, -2.2],
        [x * 5.35, 2.36, -3.75],
      ],
      0.26,
      GREY,
    );
    s.wing(
      [
        [x * 1.05, 2.2, -4.7],
        [x * 1.05, 2.2, -7.2],
      ],
      [
        [x * 3.45, 2.18, -6.6],
        [x * 3.45, 2.18, -7.9],
      ],
      0.15,
      GREY,
    );
    const lean: V3 = [x * 0.92, -0.39, 0];
    const fin = (share: number): [V3, V3] => [
      [x * (1.3 + 0.95 * share), 2.7 + 1.85 * share, -3 - 2.3 * share],
      [x * (1.3 + 0.95 * share), 2.7 + 1.85 * share, -6.3 - 0.7 * share],
    ];
    s.wing(fin(0), fin(1), 0.18, GREY, lean);
    s.code(
      "6-04",
      x,
      (along, up) => [x * (1.87 + up * 0.5), 3.55 + up * 0.87, -5.55 + along],
      0.42,
      "#8d9398",
    );
    s.roundel([x * 1.88, 2, 0.6], 0.28, x, FAINT);
  }
  s.loft(
    [
      ring(-6.3, 0.7, 2.75, 1.4),
      ring(-7, 0.66, 2.73, 1.41),
      ring(-7.65, 0.52, 2.6, 1.55),
    ],
    "#5a544d",
    16,
    "#1a1917",
  );

  const g = new Skin();
  g.box([0, 0.85, 4.6], [0.13, 1, 0.13], LEG);
  g.box([0.3, 1.05, 4.9], [0.05, 0.55, 1.2], LEG);
  g.wheel([0, 0.3, 4.6], 0.3, 0.1);
  for (const x of SIDES) {
    g.wheel([x * 1.65, 0.42, -0.9], 0.42, 0.14);
    g.box([x * 1.42, 0.85, -0.9], [0.18, 0.95, 0.18], LEG);
    g.box([x * 1.5, 0.42, -0.9], [0.3, 0.12, 0.12], LEG);
    g.box([x * 2, 1.05, -0.9], [0.05, 0.7, 1.5], LEG);
  }
  return {
    skin,
    fire,
    body: s.build(),
    gear: g.build(),
    flame: flames([{ x: 0, y: 2.08, z: -7.6, r: 0.55 }]),
    panels: SIDES.flatMap((x) => [
      panel([x * 1.9, 2.4, -3.75], [x * 5, 2.36, -3.35], 0.8, -x * 0.7, GREY, {
        slide: 0.3,
        inner: LIGHT,
      }),
      // It has no airbrakes: the rudders open outwards instead.
      panel(
        [x * 1.42, 2.93, -5.85],
        [x * 2.15, 4.36, -6.4],
        0.75,
        -x * 0.6,
        GREY,
        { inner: LIGHT },
      ),
    ]),
    glow: embers([{ x: 0, y: 2.08, z: -7.67, r: 0.53 }]),
    ember,
  };
}
