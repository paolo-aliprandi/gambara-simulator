import * as THREE from "three";
import {
  bodyPoints,
  direction,
  FULL_SIZE,
  SCALE,
  SPECS,
  type Motion,
  type VehicleKind,
  type VehicleSpec,
} from "./driving";
import { noise, type Point } from "./geo";
import { MeshBuilder, type V3 } from "./mesh";
import { Prop } from "./monuments";
import type { Layers } from "./buildings";
import { bed, kerbAt, WATERLINE } from "./terrain";

/** Heights closer than this are on the same level of a road over another. */
const STOREY = 3;
const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const GRAVITY = 9.8;
/** Seconds a vehicle takes to disappear in the water. */
const AFLOAT = 7;
const GLASS = "#3d5560",
  DARK = "#2c3030";
const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
const lampMaterial = new THREE.MeshBasicMaterial({
  vertexColors: true,
  color: "#c8c8c8",
});
/** Livery of the patrol car, in place of a colour. */
export const PATROL = "carabinieri";
/** Livery of the armoured van of the special forces. */
export const SWAT = "gis";
/** Livery of the jeeps of the air base. */
export const ARMY = "militari";
const bodies = new Map<string, THREE.BufferGeometry>();

function lights(b: MeshBuilder, w: number, l: number, y: number) {
  for (const x of [-1, 1]) {
    b.box(0.26, 0.16, 0.06, (x * (w - 0.42)) / 2, y, l / 2, "#fff3cc");
    b.box(0.24, 0.16, 0.06, (x * (w - 0.4)) / 2, y, -l / 2, "#d8392f");
  }
}
function buildBody(
  kind: VehicleKind,
  livery: string,
): [MeshBuilder, MeshBuilder] {
  const patrol = livery === PATROL;
  const swat = livery === SWAT;
  const color = patrol
    ? "#1c2c4c"
    : swat
      ? "#23292e"
      : livery === ARMY
        ? "#59643f"
        : livery;
  const b = new MeshBuilder(),
    lamp = new MeshBuilder();
  const { width: w, length: l } = FULL_SIZE[kind];
  const glass = (
    gw: number,
    gl: number,
    h: number,
    y: number,
    z: number,
    taper: number,
  ) => {
    b.box(gw, h, gl, 0, y, z, GLASS, taper);
    b.box(
      gw - taper * 0.9,
      0.07,
      gl - taper * 1.85,
      0,
      y + h,
      z,
      patrol ? "#f1f1ec" : color,
    );
    for (const x of [-1, 1])
      b.box(0.05, h, 0.1, x * (gw / 2 - taper / 4), y, z - 0.05, color);
  };
  const plate = (y: number) => {
    b.box(0.5, 0.12, 0.03, 0, y, l / 2 + 0.03, "#f2f2ea");
    b.box(0.5, 0.12, 0.03, 0, y, -l / 2 - 0.03, "#f2f2ea");
  };
  if (kind === "utilitaria") {
    b.box(w, 0.52, l, 0, 0.3, 0, color, 0.08);
    b.box(w + 0.02, 0.16, l + 0.06, 0, 0.3, 0, DARK);
    glass(w - 0.14, 2.25, 0.55, 0.8, -0.35, 0.34);
    lights(lamp, w, l, 0.58);
    plate(0.4);
  } else if (kind === "berlina") {
    b.box(w, 0.5, l, 0, 0.3, 0, color, 0.1);
    b.box(w + 0.02, 0.15, l + 0.06, 0, 0.3, 0, DARK);
    glass(w - 0.16, 2.35, 0.5, 0.78, -0.25, 0.44);
    lights(lamp, w, l, 0.56);
    plate(0.38);
    if (patrol) {
      for (const x of [-1, 1]) {
        b.box(0.03, 0.09, l - 0.5, (x * (w + 0.01)) / 2, 0.55, 0, "#d2322b");
        b.box(0.02, 0.16, 1.5, (x * (w - 0.03)) / 2, 0.64, -0.2, "#f1f1ec");
      }
      b.box(1.05, 0.07, 0.26, 0, 1.35, -0.25, DARK);
      for (const x of [-1, 1])
        lamp.box(0.4, 0.13, 0.22, x * 0.31, 1.41, -0.25, "#2f7dff");
    }
  } else if (kind === "furgone") {
    b.box(w, 1.75, 3.5, 0, 0.4, -0.82, color, 0.08);
    b.box(w, 0.75, 1.65, 0, 0.4, 1.75, color, 0.06);
    b.box(w - 0.08, 0.75, 1.1, 0, 1.12, 1.4, GLASS, 0.24, 0.12);
    b.box(w + 0.02, 0.2, l + 0.06, 0, 0.34, 0, DARK);
    for (const x of [-1, 1])
      b.box(
        0.03,
        swat ? 0.12 : 0.35,
        swat ? 3.3 : 2.2,
        (x * w) / 2,
        swat ? 0.8 : 1.25,
        -0.9,
        swat ? "#d2322b" : "#e3b341",
      );
    if (swat) {
      // GIS on both sides, a bull bar in front and lights on the roof.
      ["111100101101111", "111010010010111", "111100111001111"].forEach(
        (letter, i) =>
          [...letter].forEach((dot, k) => {
            if (dot === "0") return;
            const along = -0.62 + i * 0.62 + (k % 3) * 0.15 - 0.15;
            const y = 1.8 - Math.floor(k / 3) * 0.14;
            for (const x of [-1, 1])
              b.box(
                0.03,
                0.14,
                0.15,
                (x * w) / 2,
                y,
                -0.9 - x * along,
                "#f1f1ec",
              );
          }),
      );
      b.box(w + 0.1, 0.5, 0.14, 0, 0.35, l / 2 + 0.1, "#12161a");
      b.box(1.2, 0.08, 0.3, 0, 2.15, 0.5, DARK);
      for (const x of [-1, 1])
        lamp.box(0.45, 0.15, 0.26, x * 0.34, 2.22, 0.5, "#2f7dff");
    }
    lights(lamp, w, l, 0.72);
    plate(0.5);
  } else if (kind === "ape") {
    b.box(1.15, 0.6, 1.1, 0, 0.36, 0.86, color, 0.12);
    b.box(1.08, 0.58, 0.95, 0, 0.92, 0.75, GLASS, 0.14);
    b.box(1.02, 0.08, 0.85, 0, 1.5, 0.72, color);
    b.box(w, 0.12, 1.7, 0, 0.55, -0.6, DARK);
    for (const x of [-1, 1])
      b.box(0.06, 0.32, 1.7, (x * w) / 2, 0.66, -0.6, color);
    for (const z of [-1.43, 0.23]) b.box(w, 0.32, 0.06, 0, 0.66, z, color);
    for (const [x, z] of [
      [-0.35, -0.2],
      [0.3, -0.4],
      [-0.2, -0.95],
      [0.35, -1],
    ])
      b.box(0.5, 0.3, 0.45, x, 0.66, z, "#b98a4d");
    lights(lamp, 1.2, l, 0.6);
  } else if (kind === "autobus") {
    b.box(w, 1.05, l, 0, 0.36, 0, color, 0.03);
    b.box(w - 0.06, 1.15, l - 0.06, 0, 1.41, 0, GLASS, 0.06);
    b.box(w - 0.1, 0.34, l - 0.1, 0, 2.56, 0, color, 0.08);
    b.box(1.5, 0.22, 2.6, 0, 2.9, -1.2, "#e8ebec", 0.08);
    b.box(w + 0.02, 0.18, l + 0.06, 0, 0.34, 0, DARK);
    for (const x of [-1, 1]) {
      b.box(0.03, 0.14, l - 0.3, (x * w) / 2, 1.12, 0, "#eef1f2");
      for (let k = 0; k < 7; k++)
        b.box(
          0.05,
          1.16,
          0.12,
          x * (w / 2 - 0.05),
          1.41,
          -4.6 + k * 1.5,
          color,
        );
      b.box(0.1, 0.42, 0.2, x * (w / 2 + 0.16), 1.75, l / 2 + 0.05, DARK);
    }
    // Doors, on the side of the pavement.
    for (const z of [4.3, -0.6]) {
      b.box(0.05, 2.02, 1.15, -w / 2, 0.5, z, DARK);
      for (const k of [-1, 1])
        b.box(0.03, 1.8, 0.48, -w / 2 - 0.03, 0.62, z + k * 0.27, "#7f98a1");
    }
    b.box(1.7, 0.3, 0.06, 0, 2.57, l / 2 - 0.02, DARK);
    lamp.box(1.3, 0.14, 0.03, 0, 2.65, l / 2 + 0.02, "#ffb52e");
    lights(lamp, w, l, 0.68);
    plate(0.46);
  } else if (kind === "jeep") {
    const CANVAS = "#454d33";
    b.box(w - 0.3, 0.55, l - 0.1, 0, 0.5, 0, color, 0.02);
    b.box(w - 0.42, 0.24, 1.35, 0, 1.05, 1.2, color, 0.05);
    // Square mudguards over the wheels, and the bumpers.
    for (const z of [-1.2, 1.2]) b.box(w, 0.1, 1.05, 0, 0.86, z, color);
    for (const x of [-1, 1]) b.box(0.06, 0.1, 1.5, x * 0.86, 0.46, 0, DARK);
    b.box(w, 0.2, 0.14, 0, 0.44, l / 2 + 0.02, DARK);
    b.box(w, 0.16, 0.12, 0, 0.46, -l / 2, DARK);
    for (let k = -3; k <= 3; k++)
      b.box(0.07, 0.36, 0.03, k * 0.13, 0.78, l / 2 - 0.02, DARK);
    // Windscreen, canvas top and what holds it up.
    b.box(w - 0.36, 0.55, 0.07, 0, 1.28, 0.5, GLASS);
    b.box(w - 0.3, 0.07, 0.1, 0, 1.82, 0.5, color);
    for (const x of [-1, 1])
      for (const z of [0.5, -0.45, -1.75])
        b.box(0.07, 0.8, 0.07, x * 0.73, 1.05, z, color);
    b.box(w - 0.24, 0.1, 2.4, 0, 1.87, -0.65, CANVAS, 0.04);
    b.box(w - 0.32, 0.8, 0.06, 0, 1.08, -1.8, CANVAS);
    for (const x of [-1, 1])
      b.box(0.05, 0.8, 1.25, x * 0.74, 1.08, -1.13, CANVAS);
    // White star on the bonnet and the doors, spare wheel at the back.
    for (const x of [-1, 1])
      b.box(0.02, 0.24, 0.24, x * 0.755, 0.68, 0, "#e4e4d8");
    b.box(0.3, 0.02, 0.3, 0, 1.29, 1.2, "#e4e4d8");
    b.box(0.66, 0.66, 0.2, 0, 0.72, -l / 2 - 0.12, "#262827", 0.1);
    lights(lamp, w - 0.25, l, 0.86);
    plate(0.48);
  } else if (kind === "cannone") {
    gun(new Prop({ plain: b } as Layers, [0, 0], 0), color);
  } else {
    // Chassis, bonnet and grille.
    b.box(0.5, 0.42, 3, 0, 0.5, 0.15, DARK);
    b.box(0.74, 0.5, 1.75, 0, 0.88, 0.95, color, 0.04);
    b.box(0.66, 0.12, 1.65, 0, 1.38, 0.93, color, 0.05);
    b.box(0.6, 0.42, 0.05, 0, 0.92, 1.84, DARK);
    for (let k = 0; k < 4; k++)
      b.box(0.54, 0.03, 0.03, 0, 0.98 + k * 0.09, 1.87, "#8b908c");
    for (const x of [-1, 1])
      for (let k = 0; k < 4; k++)
        b.box(0.02, 0.24, 0.07, x * 0.375, 1, 0.7 + k * 0.16, DARK);
    // Axles and weights in front.
    b.box(1.2, 0.14, 0.16, 0, 0.38, 1.3, DARK);
    b.box(1.5, 0.24, 0.3, 0, 0.68, -0.9, DARK);
    for (let k = -2; k <= 2; k++)
      b.box(0.11, 0.34, 0.24, k * 0.13, 0.5, 1.98, "#3a3f40", 0.02);
    // Cab: posts round the glass, under a roof.
    b.box(0.86, 0.36, 1.25, 0, 0.86, -0.6, color);
    b.box(0.98, 0.98, 1.1, 0, 1.22, -0.6, GLASS, 0.06);
    for (const x of [-1, 1])
      for (const z of [-1.14, -0.5, -0.06])
        b.box(0.07, 1, 0.07, x * 0.47, 1.22, z, DARK);
    b.box(1.16, 0.1, 1.36, 0, 2.2, -0.6, color, 0.05);
    for (const x of [-1, 1]) {
      // Mudguards follow the wheel.
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI + 0.05,
          c = ((k + 1) / 7) * Math.PI + 0.05,
          r = 0.9;
        const at = (t: number, side: number, up = 0): V3 => [
          x * (side ? 1.09 : 0.45),
          0.8 + Math.sin(t) * (r + up),
          -0.9 + Math.cos(t) * (r + up),
        ];
        const strip = (up: number, flip: boolean) => {
          const q = [at(a, 0, up), at(a, 1, up), at(c, 1, up), at(c, 0, up)];
          if (flip) q.reverse();
          b.quad(q[0], q[1], q[2], q[3], color);
        };
        strip(0.05, x > 0);
        strip(0, x < 0);
      }
      b.box(0.24, 0.05, 0.3, x * 0.56, 0.52, 0.12, "#6d7371");
      b.box(0.24, 0.05, 0.3, x * 0.52, 0.82, 0.08, "#6d7371");
      b.box(0.2, 0.14, 0.05, x * 0.62, 1.86, 0, DARK);
      lamp.box(0.17, 0.13, 0.05, x * 0.24, 1.18, 1.86, "#fff3cc");
      lamp.box(0.15, 0.12, 0.05, x * 0.4, 2.06, 0.03, "#fff3cc");
      lamp.box(0.12, 0.18, 0.05, x * 0.8, 1.3, -1.72, "#d8392f");
      b.box(0.1, 0.4, 0.05, x * 0.8, 1.05, -1.69, DARK);
    }
    b.box(0.09, 0.95, 0.09, 0.28, 1.45, 0.85, "#4a4f50");
    b.box(0.11, 0.06, 0.15, 0.28, 2.4, 0.83, "#8b908c");
    // Hitch
    b.box(0.5, 0.1, 0.5, 0, 0.5, -1.55, DARK);
    b.box(0.1, 0.1, 0.35, 0, 0.45, -1.9, "#8b908c");
  }
  return [b, lamp];
}
/** Muzzle of the cannon, in full size. */
const MUZZLE: V3 = [0, 1.72, 3.3];
function gun(m: Prop, color: string) {
  const dark = "#48534f",
    y = 0.62;
  for (const k of [-1, 1]) {
    // Split trail.
    m.bar([k * 0.25, y, -0.1], [k * 0.7, 0.2, -2.1], 0.12, 0.09, color, 6);
    m.box(k * 0.7, 0.08, -2.15, 0.4, 0.3, 0.12, color);
    const shield: [number, number][] = [
      [0.16, 0.45],
      [0.7, 0.45],
      [0.62, 1.6],
      [0.16, 1.7],
    ];
    m.slab(
      k > 0
        ? shield
        : shield.map(([x, h]): [number, number] => [-x, h]).reverse(),
      0.28,
      0.34,
      color,
    );
  }
  m.bar([-0.85, y, 0], [0.85, y, 0], 0.09, 0.09, color, 8);
  m.box(0, y, -0.25, 0.42, 0.45, 0.9, color);
  m.bar([0, 1.05, -0.9], MUZZLE, 0.16, 0.08, color, 10);
  m.bar([0, 1.67, 2.95], MUZZLE, 0.13, 0.13, color, 10);
  m.bar([0, 0.88, -0.3], [0, 1.18, 1.3], 0.1, 0.1, dark, 8);
}
function wheelLayout(kind: VehicleKind) {
  const { width: w, wheelbase } = FULL_SIZE[kind];
  const pair = (z: number, r: number, t: number, x = w / 2 - t / 2 + 0.03) =>
    [-1, 1].map((s) => ({ x: s * x, z, r, t }));
  if (kind === "ape")
    return [{ x: 0, z: 1.05, r: 0.24, t: 0.14 }, ...pair(-0.7, 0.26, 0.15)];
  if (kind === "cannone") return pair(0, 0.62, 0.2);
  if (kind === "trattore")
    return [...pair(1.3, 0.46, 0.3, 0.68), ...pair(-0.9, 0.8, 0.46, 0.82)];
  const r =
    { furgone: 0.38, autobus: 0.48, jeep: 0.42 }[kind as string] ?? 0.32;
  return [...pair(wheelbase / 2, r, 0.22), ...pair(-wheelbase / 2, r, 0.22)];
}
const wheelGeometry = (() => {
  const b = new MeshBuilder();
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      c = ((i + 1) / n) * Math.PI * 2;
    const p = (
      angle: number,
      r: number,
      x: number,
    ): [number, number, number] => [
      x,
      Math.sin(angle) * r,
      Math.cos(angle) * r,
    ];
    b.quad(p(a, 1, 0.5), p(a, 1, -0.5), p(c, 1, -0.5), p(c, 1, 0.5), "#262827");
    for (const s of [0.5, -0.5]) {
      const [i0, i1] = s > 0 ? [c, a] : [a, c];
      b.tri([s, 0, 0], p(i0, 1, s), p(i1, 1, s), "#262827");
      if (i % 2)
        b.tri(
          [s * 1.04, 0, 0],
          p(i0, 0.6, s * 1.04),
          p(i1, 0.6, s * 1.04),
          "#b9bdb8",
        );
      else
        b.tri(
          [s * 1.04, 0, 0],
          p(i0, 0.6, s * 1.04),
          p(i1, 0.6, s * 1.04),
          "#8b908c",
        );
    }
  }
  return b.build();
})();

/** Farm tyre with lugs in a chevron, round a deep painted rim. */
const tractorWheel = (() => {
  const b = new MeshBuilder();
  const n = 24,
    RUBBER = "#262827",
    LUG = "#333635",
    RIM = "#e2b733";
  const p = (angle: number, r: number, x: number): V3 => [
    x,
    Math.sin(angle) * r,
    Math.cos(angle) * r,
  ];
  // Profile from the tread to the hub, seen from one side.
  const profile: [number, number, string][] = [
    [0.94, 0, RUBBER],
    [0.94, 0.38, RUBBER],
    [0.84, 0.5, "#2e3130"],
    [0.62, 0.46, "#2e3130"],
    [0.58, 0.44, RIM],
    [0.54, 0.16, RIM],
    [0.26, 0.1, "#c99d22"],
    [0.22, 0.3, "#8b908c"],
    [0, 0.32, "#8b908c"],
  ];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      c = ((i + 1) / n) * Math.PI * 2;
    for (const s of [-1, 1])
      for (let k = 1; k < profile.length; k++) {
        const [r0, x0] = profile[k - 1],
          [r1, x1, color] = profile[k];
        const q = [
          p(a, r0, s * x0),
          p(c, r0, s * x0),
          p(c, r1, s * x1),
          p(a, r1, s * x1),
        ];
        if (s > 0) q.reverse();
        b.quad(q[0], q[1], q[2], q[3], color);
      }
  }
  const lugs = 14,
    w = 0.09;
  for (let i = 0; i < lugs; i++)
    for (const s of [-1, 1]) {
      const a = ((i + (s > 0 ? 0.5 : 0)) / lugs) * Math.PI * 2;
      // From the middle of the tread back to the shoulder.
      const lo = (t: number, x: number) => p(t, 0.92, s * x),
        hi = (t: number, x: number) => p(t, 1, s * x);
      const [e, f] = [a - 0.22, a];
      const faces: V3[][] = [
        [hi(f - w, 0.02), hi(e - w, 0.5), hi(e + w, 0.5), hi(f + w, 0.02)],
        [lo(e - w, 0.5), lo(e + w, 0.5), hi(e + w, 0.5), hi(e - w, 0.5)],
        [lo(f - w, 0.02), lo(e - w, 0.5), hi(e - w, 0.5), hi(f - w, 0.02)],
        [lo(e + w, 0.5), lo(f + w, 0.02), hi(f + w, 0.02), hi(e + w, 0.5)],
      ];
      for (const q of faces) {
        if (s < 0) q.reverse();
        b.quad(q[0], q[1], q[2], q[3], LUG);
      }
    }
  for (let i = 0; i < 6; i++) {
    const [, y, z] = p((i / 6) * Math.PI * 2, 0.4, 0);
    for (const s of [-1, 1])
      b.box(0.06, 0.06, 0.06, s * 0.16, y - 0.03, z, "#8b908c");
  }
  return b.build();
})();

const burnt = new THREE.MeshLambertMaterial({
  vertexColors: true,
  color: "#57504a",
});
export class Vehicle {
  readonly group = new THREE.Group();
  readonly spec: VehicleSpec;
  readonly motion: Motion;
  /** Momentum given to a stationary vehicle by a collision. */
  push: Point = [0, 0];
  /** Kick of the last shot, in metres. */
  recoil = 0;
  private wheels: { mesh: THREE.Mesh; radius: number; front: boolean }[] = [];
  private spin = 0;
  /** Height above the ground after a bump. */
  air = 0;
  /** Height of the ground, or of the bridge, it stands on. */
  ground = Infinity;
  /** Vertical speed of the last landing, until somebody asks. */
  private bump = 0;
  private climb = 0;
  private pitch = 0;
  private last: { at: Point; ground: number; street: number } | null = null;
  /** Height of the pavement under the front and the back. */
  private kerbs = [0, 0];
  private shell: THREE.Mesh;
  /** From 0, intact, to 1, a wreck. */
  damage = 0;
  /** Share of the tank left. */
  fuel = 0.4 + Math.random() * 0.6;
  /** Seconds since it ended up in the water, or null on dry land. */
  sinking: number | null = null;
  /** Seconds before a wreck blows up. */
  fuse = 7;
  private body: THREE.Group = new THREE.Group();
  /** Somebody of the carabinieri is inside, until the car is stolen. */
  crewed: boolean;

  constructor(
    readonly kind: VehicleKind,
    readonly livery: string,
    position: Point,
    heading: number,
  ) {
    this.spec = SPECS[kind];
    this.crewed = [PATROL, SWAT, ARMY].includes(livery);
    this.motion = {
      position: [...position],
      heading,
      travel: heading,
      speed: 0,
      steer: 0,
    };
    const key = `${kind}|${livery}`;
    if (!bodies.has(key)) {
      const [b, lamp] = buildBody(kind, livery);
      bodies.set(key, b.build());
      bodies.set(`${key}|lamp`, lamp.build());
    }
    const shell = new THREE.Mesh(bodies.get(key), paint);
    this.shell = shell;
    shell.castShadow = shell.receiveShadow = true;
    this.body.add(
      shell,
      new THREE.Mesh(bodies.get(`${key}|lamp`), lampMaterial),
    );
    this.group.add(this.body);
    this.group.scale.setScalar(SCALE);
    for (const { x, z, r, t } of wheelLayout(kind)) {
      const mesh = new THREE.Mesh(
        kind === "trattore" ? tractorWheel : wheelGeometry,
        paint,
      );
      mesh.scale.set(t, r, r);
      mesh.position.set(x, r, z);
      mesh.rotation.order = "YXZ";
      mesh.castShadow = true;
      this.group.add(mesh);
      this.wheels.push({ mesh, radius: r, front: z > 0 });
    }
    this.sync(0);
  }
  static setLamps(on: boolean) {
    lampMaterial.color.set(on ? "#ffffff" : "#c8c8c8");
  }
  get name() {
    return this.livery === PATROL
      ? "Auto dei carabinieri"
      : this.livery === SWAT
        ? "Blindato dei GIS"
        : this.livery === ARMY
          ? "Jeep militare"
          : this.spec.name;
  }
  get wrecked() {
    return this.damage >= 1;
  }
  /** Frees the bodywork, which is its own only once dented. */
  dispose() {
    if (this.damage) this.shell.geometry.dispose();
  }
  /** Dents the bodywork around p. The cannon is too sturdy for that. */
  hurt(p: Point, amount: number) {
    if (this.kind === "cannone" || this.wrecked || amount <= 0) return;
    if (!this.damage) this.shell.geometry = this.shell.geometry.clone();
    if (this.livery === SWAT) amount *= 0.45;
    this.damage = Math.min(1, this.damage + amount);
    const [right, forward] = this.local(p);
    const { width, length } = this.spec;
    const x = THREE.MathUtils.clamp(-right, -width / 2, width / 2) / SCALE,
      z = THREE.MathUtils.clamp(forward, -length / 2, length / 2) / SCALE;
    const vertices = this.shell.geometry.getAttribute("position");
    const reach = 0.9 + amount * 1.6;
    for (let i = 0; i < vertices.count; i++) {
      const [vx, vy, vz] = [
        vertices.getX(i),
        vertices.getY(i),
        vertices.getZ(i),
      ];
      const near = 1 - Math.hypot(vx - x, vz - z) / reach;
      if (near <= 0) continue;
      const dent =
        near * Math.min(0.6, amount * 1.3) * (0.5 + noise(vx * 9, vz * 9 + vy));
      const away = Math.hypot(vx, vz) || 1;
      vertices.setXYZ(
        i,
        vx - (vx / away) * dent,
        vy - dent * 0.25 * Math.min(1, vy),
        vz - (vz / away) * dent,
      );
    }
    vertices.needsUpdate = true;
    this.shell.geometry.computeVertexNormals();
    if (this.wrecked) this.shell.material = burnt;
  }
  /** Nothing sticks out of the water any more. */
  get sunk() {
    return this.sinking !== null && this.sinking > AFLOAT;
  }
  /** Drops into the water, floats a little and then goes under, nose first. */
  private sink(dt: number) {
    if (this.sinking === null) return;
    this.sinking += dt;
    const { geometry } = this.shell;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const tall = geometry.boundingBox!.max.y * SCALE + 0.6;
    const drop = Math.min(1, this.sinking / 0.45) ** 2;
    const under = Math.min(1.2, this.sinking / AFLOAT) ** 2;
    this.group.position.y -= WATERLINE * drop + 0.2 * drop + tall * under;
    this.group.rotation.x += 0.22 * Math.min(1, this.sinking / 2);
    this.group.rotation.z = Math.sin(this.sinking * 1.7) * 0.05;
  }
  get position() {
    return this.motion.position;
  }
  /** Coordinates of p in the vehicle frame: [right, forward]. */
  local(p: Point): Point {
    const [dx, dz] = direction(this.motion.heading);
    const x = p[0] - this.position[0],
      z = p[1] - this.position[1];
    return [-dz * x + dx * z, dx * x + dz * z];
  }
  /** Where the shots come out, for the cannon. */
  muzzle(): V3 {
    const p = this.world(0, MUZZLE[2] * SCALE);
    return [p[0], this.group.position.y + MUZZLE[1] * SCALE, p[1]];
  }
  /** Distance from p to the bodywork, 0 inside. */
  distance(p: Point): number {
    const [r, f] = this.local(p);
    return Math.hypot(
      Math.max(0, Math.abs(r) - this.spec.width / 2),
      Math.max(0, Math.abs(f) - this.spec.length / 2),
    );
  }
  /** World position from vehicle-frame coordinates. */
  world(right: number, forward: number): Point {
    const [dx, dz] = direction(this.motion.heading);
    return [
      this.position[0] - dz * right + dx * forward,
      this.position[1] + dx * right + dz * forward,
    ];
  }
  hits(p: Point, heading: number, length: number): boolean {
    if (
      Math.hypot(p[0] - this.position[0], p[1] - this.position[1]) >
      (length + this.spec.length) / 2 + 1
    )
      return false;
    const mine = bodyPoints(
      this.position,
      this.motion.heading,
      this.spec.length,
    );
    return bodyPoints(p, heading, length).some((a) =>
      mine.some((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.65 * SCALE),
    );
  }
  get airborne() {
    return this.air > 0.05;
  }
  /** How hard it has just come down, or 0. */
  landing() {
    const { bump } = this;
    this.bump = 0;
    return bump;
  }
  /** Whether something at height y is on the same level: not over or under. */
  beside(y: number) {
    return Math.abs(this.ground - y) < STOREY;
  }
  /** Leaves the ground when that falls away faster than the vehicle does. */
  private hop(dt: number, ground: number, street: number) {
    const at: Point = [...this.position];
    const { last } = this;
    this.last = { at, ground, street };
    if (!dt || !last || gap(at, last.at) > 5) {
      this.air = this.climb = 0;
      return;
    }
    const fall = this.climb - GRAVITY * dt;
    const y = last.ground + this.air + fall * dt;
    if (y > ground + 0.01 && (this.air || Math.abs(this.motion.speed) > 5)) {
      this.air = y - ground;
      this.climb = fall;
      return;
    }
    if (this.air > 0.05)
      this.bump = Math.max(0, (street - last.street) / dt - fall);
    this.air = 0;
    // Kerbs do not count: they would throw it up at every pavement.
    this.climb = Math.max(-6, Math.min(9, (street - last.street) / dt));
  }
  sync(dt: number) {
    const m = this.motion;
    const axle = 1.3 * SCALE;
    const ease = dt ? 1 - Math.exp(-20 * dt) : 1;
    const from = this.last?.at;
    // Put down somewhere else, it may well be on a bridge.
    if (from && gap(from, m.position) > 5) this.ground = Infinity;
    const [front, back] = [axle, -axle].map((along, i) => {
      const p = this.world(0, along);
      const ground = bed(p, this.ground);
      // Up and down the kerbs without a jolt.
      this.kerbs[i] += (kerbAt(p, this.ground) - this.kerbs[i]) * ease;
      return ground + this.kerbs[i];
    });
    const ground = (front + back) / 2;
    this.ground = ground;
    this.hop(dt, ground, ground - (this.kerbs[0] + this.kerbs[1]) / 2);
    this.group.position.set(m.position[0], ground + this.air, m.position[1]);
    const pitch = Math.atan2(back - front, 2 * axle);
    // In the air the nose comes down little by little.
    this.pitch +=
      (pitch - this.pitch) * (this.airborne ? 1 - Math.exp(-2 * dt) : 1);
    this.group.rotation.set(this.pitch, m.heading, 0, "YXZ");
    this.sink(dt);
    this.recoil *= Math.exp(-6 * dt);
    this.body.position.z = -this.recoil / SCALE;
    this.spin += m.speed * dt;
    this.body.rotation.z =
      -m.steer * Math.min(1, Math.abs(m.speed) / 16) * 0.05;
    for (const { mesh, radius, front } of this.wheels) {
      mesh.rotation.x = this.spin / (radius * SCALE);
      if (front) mesh.rotation.y = -m.steer * 0.45;
    }
  }
}
