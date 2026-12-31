import * as THREE from "three";
import { onAirfield, RUNWAYS } from "./ghedi-airbase";
import type { Point } from "./geo";
import { elevation } from "./terrain";

const WHITE = "#fff1cf",
  GREEN = "#3dff8a",
  RED = "#ff4a3a";
/** Metres between two lamps along the edges. */
const STEP = 60;

/** White along the edges, green beside the thresholds, red at the ends. */
export function runwayLamps(): { p: Point; color: string }[] {
  const lamps: { p: Point; color: string }[] = [];
  for (const { ends, thresholds, width } of RUNWAYS) {
    const [a, b] = ends;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d: Point = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const beside = (p: Point, along: number, right: number): Point => [
      p[0] + d[0] * along - d[1] * right,
      p[1] + d[1] * along + d[0] * right,
    ];
    const edge = width / 2 + 1.5;
    const count = Math.round(length / STEP);
    for (let i = 1; i < count; i++)
      for (const side of [-edge, edge]) {
        const p = beside(a, (length * i) / count, side);
        // None where the taxiways come in.
        if (!onAirfield(p)) lamps.push({ p, color: WHITE });
      }
    for (const t of thresholds)
      for (const side of [-1, 1])
        for (let i = 0; i < 5; i++)
          lamps.push({
            p: beside(t, 0, side * (edge + i * 2.5)),
            color: GREEN,
          });
    for (const [end, out] of [
      [a, -2],
      [b, 2],
    ] as const)
      for (let i = -4; i <= 4; i++)
        lamps.push({ p: beside(end, out, (i * edge) / 4), color: RED });
  }
  return lamps;
}

export class RunwayLights {
  readonly group = new THREE.Group();
  private lamp = new THREE.MeshBasicMaterial();
  /** Dots of a fixed size on screen, to be seen from the air. */
  private glow = new THREE.PointsMaterial({
    size: 4,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  constructor() {
    const lamps = runwayLamps();
    const shape = new THREE.CylinderGeometry(0.16, 0.24, 0.45, 6);
    const mesh = new THREE.InstancedMesh(shape, this.lamp, lamps.length);
    const at = new THREE.Matrix4(),
      color = new THREE.Color();
    const spots: number[] = [],
      colors: number[] = [];
    lamps.forEach((l, i) => {
      const y = elevation(l.p);
      mesh.setMatrixAt(i, at.makeTranslation(l.p[0], y + 0.22, l.p[1]));
      mesh.setColorAt(i, color.set(l.color));
      spots.push(l.p[0], y + 0.6, l.p[1]);
      colors.push(...color.toArray());
    });
    const dots = new THREE.BufferGeometry();
    dots.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
    dots.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    this.group.add(mesh, new THREE.Points(dots, this.glow));
  }
  /** From 0 by day to 1 and more in the dark. */
  set(power: number) {
    const on = Math.min(1, power);
    this.lamp.color.setScalar(0.8 + on * 0.2);
    this.glow.opacity = 0.45 + on * 0.55;
    this.glow.size = 2.5 + on * 2.5;
  }
}
