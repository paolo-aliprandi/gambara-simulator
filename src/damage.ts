import * as THREE from "three";
import type { Point } from "./geo";
import type { Navigation } from "./navigation";
import { elevation } from "./terrain";

type Puff = { mesh: THREE.Mesh; rise: number; age: number; size: number };
type Chunk = {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  /** Rubble that stays where it lands. */
  stays: boolean;
};
const spread = (size: number) => (Math.random() - 0.5) * size;

/** Smoke, sparks and rubble. */
export class Effects {
  private puffs: Puff[] = [];
  private chunks: Chunk[] = [];
  private rubble: THREE.Mesh[] = [];
  private puff = new THREE.IcosahedronGeometry(1, 0);
  private brick = new THREE.BoxGeometry(0.3, 0.2, 0.24);
  private materials = new Map<string, THREE.MeshLambertMaterial>();
  constructor(private scene: THREE.Scene) {}
  smoke(at: THREE.Vector3, count: number, size: number, colors: string[]) {
    for (let i = 0; i < count && this.puffs.length < 160; i++) {
      const mesh = new THREE.Mesh(
        this.puff,
        new THREE.MeshLambertMaterial({
          color: colors[i % colors.length],
          transparent: true,
          depthWrite: false,
        }),
      );
      const wide = size * 2.4;
      mesh.position.set(
        at.x + spread(wide),
        at.y + Math.abs(spread(wide)) * 0.6,
        at.z + spread(wide),
      );
      mesh.rotation.set(spread(6), spread(6), spread(6));
      mesh.scale.setScalar(0.01);
      this.scene.add(mesh);
      this.puffs.push({
        mesh,
        rise: 0.6 + Math.random() * 1.6,
        age: -i * 0.02,
        size: size * (0.7 + Math.random() * 0.7),
      });
    }
  }
  /** Pieces thrown back towards `out`. */
  shatter(at: THREE.Vector3, out: THREE.Vector3, count: number, color: string) {
    let material = this.materials.get(color);
    if (!material)
      this.materials.set(
        color,
        (material = new THREE.MeshLambertMaterial({ color })),
      );
    for (let i = 0; i < count && this.chunks.length < 160; i++) {
      const mesh = new THREE.Mesh(this.brick, material);
      mesh.position.copy(at).addScaledVector(out, 0.4);
      mesh.scale.setScalar(0.5 + Math.random() * 0.9);
      mesh.castShadow = true;
      this.scene.add(mesh);
      this.chunks.push({
        mesh,
        velocity: new THREE.Vector3(
          out.x * 3 + spread(6),
          out.y * 3 + 1 + Math.random() * 4,
          out.z * 3 + spread(6),
        ),
        life: 4,
        stays: i % 2 === 0,
      });
    }
  }
  update(dt: number) {
    this.puffs = this.puffs.filter((puff) => {
      const material = puff.mesh.material as THREE.MeshLambertMaterial;
      puff.age += dt;
      const k = Math.max(0, puff.age) / 1.3;
      if (k >= 1) {
        this.scene.remove(puff.mesh);
        material.dispose();
        return false;
      }
      puff.mesh.position.y += puff.rise * dt;
      puff.mesh.scale.setScalar(Math.max(0.01, puff.size * Math.sqrt(k)));
      material.opacity = 1 - k * k;
      return true;
    });
    this.chunks = this.chunks.filter((c) => {
      const { position, rotation } = c.mesh;
      c.life -= dt;
      c.velocity.y -= 13 * dt;
      position.addScaledVector(c.velocity, dt);
      rotation.x += dt * 6;
      rotation.z += dt * 4;
      const floor = elevation([position.x, position.z], position.y) + 0.06;
      if (position.y > floor && c.life > 0) return true;
      position.y = floor;
      if (c.stays) this.rubble.push(c.mesh);
      else this.scene.remove(c.mesh);
      if (this.rubble.length > 400) this.scene.remove(this.rubble.shift()!);
      return false;
    });
  }
}

const FACES = (() => {
  const p = new THREE.IcosahedronGeometry(1, 0).getAttribute("position");
  const v = [0, 1, 2].map(() => new THREE.Vector3());
  return Array.from({ length: p.count / 3 }, (_, i) => {
    v.forEach((q, k) => q.fromBufferAttribute(p, i * 3 + k));
    return v[0].clone().add(v[1]).add(v[2]).normalize();
  });
})();

type Cut = {
  color: string;
  normal: THREE.Vector3;
};
type Plane = { n: THREE.Vector3; d: number };

/**
 * Cuts a convex hole out of a mesh made of loose triangles. What is left of the
 * triangles that were hit becomes a mesh of its own next to it.
 */
export function carve(
  mesh: THREE.Mesh,
  centre: THREE.Vector3,
  radius: number,
  planes: Plane[],
  removed: (normal: THREE.Vector3, area: number, color: THREE.Color) => void,
): boolean {
  const { geometry } = mesh;
  if (geometry.index) return false;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const reach = new THREE.Box3().setFromCenterAndSize(
    centre,
    new THREE.Vector3().setScalar(radius * 2),
  );
  if (!geometry.boundingBox!.intersectsBox(reach)) return false;
  const names = Object.keys(geometry.attributes).sort(
    (a, b) => Number(b === "position") - Number(a === "position"),
  );
  const attributes = names.map(
    (name) => geometry.getAttribute(name) as THREE.BufferAttribute,
  );
  const position = attributes[0].array;
  const { min, max } = reach;
  const left: number[][] = [];
  const triangle = new THREE.Triangle(),
    normal = new THREE.Vector3();
  let first = Infinity,
    last = -1;
  const cross = (a: number[], b: number[], k: number) =>
    a.map((v, i) => v + (b[i] - v) * k);
  for (let i = 0; i < position.length; i += 9) {
    if (
      Math.min(position[i], position[i + 3], position[i + 6]) > max.x ||
      Math.max(position[i], position[i + 3], position[i + 6]) < min.x ||
      Math.min(position[i + 2], position[i + 5], position[i + 8]) > max.z ||
      Math.max(position[i + 2], position[i + 5], position[i + 8]) < min.z ||
      Math.min(position[i + 1], position[i + 4], position[i + 7]) > max.y ||
      Math.max(position[i + 1], position[i + 4], position[i + 7]) < min.y
    )
      continue;
    let inside: number[][] = [0, 1, 2].map((k) =>
      attributes.flatMap((a) =>
        Array.from({ length: a.itemSize }, (_, n) =>
          a.getComponent(i / 3 + k, n),
        ),
      ),
    );
    const pieces: number[][][] = [];
    for (const { n, d } of planes) {
      const side = inside.map(
        (v) =>
          (v[0] - centre.x) * n.x +
          (v[1] - centre.y) * n.y +
          (v[2] - centre.z) * n.z -
          d,
      );
      const within: number[][] = [],
        without: number[][] = [];
      inside.forEach((v, k) => {
        const next = (k + 1) % inside.length;
        (side[k] <= 0 ? within : without).push(v);
        if (side[k] <= 0 === side[next] <= 0) return;
        const at = cross(v, inside[next], side[k] / (side[k] - side[next]));
        within.push(at);
        without.push(at);
      });
      if (without.length > 2) pieces.push(without);
      inside = within;
      if (inside.length < 3) break;
    }
    if (inside.length < 3) continue;
    triangle.a.fromArray(position, i);
    triangle.b.fromArray(position, i + 3);
    triangle.c.fromArray(position, i + 6);
    triangle.getNormal(normal);
    const c = names.indexOf("color");
    const offset = attributes
      .slice(0, Math.max(0, c))
      .reduce((s, a) => s + a.itemSize, 0);
    removed(
      normal,
      Math.min(triangle.getArea(), radius * radius),
      c < 0
        ? new THREE.Color("#b0a99a")
        : new THREE.Color().fromArray(inside[0], offset),
    );
    position.fill(0, i, i + 9);
    first = Math.min(first, i);
    last = i + 9;
    for (const piece of pieces)
      for (let k = 2; k < piece.length; k++)
        left.push(piece[0], piece[k - 1], piece[k]);
  }
  if (last < 0) return false;
  attributes[0].addUpdateRange(first, last - first);
  attributes[0].needsUpdate = true;
  mesh.userData.struck = true;
  if (left.length) {
    const rest = new THREE.BufferGeometry();
    let from = 0;
    names.forEach((name, k) => {
      const size = attributes[k].itemSize;
      rest.setAttribute(
        name,
        new THREE.Float32BufferAttribute(
          left.flatMap((v) => v.slice(from, from + size)),
          size,
        ),
      );
      from += size;
    });
    const piece = new THREE.Mesh(rest, mesh.material);
    piece.castShadow = mesh.castShadow;
    piece.receiveShadow = mesh.receiveShadow;
    piece.renderOrder = mesh.renderOrder;
    piece.userData.breakable = true;
    mesh.parent?.add(piece);
  }
  return true;
}

const gone = new THREE.Matrix4().makeScale(0, 0, 0);

/** Holes left in the town, until the page is reloaded. */
export class Damage {
  holes = 0;
  private marks: THREE.Mesh[] = [];
  private hollow = new THREE.MeshLambertMaterial({
    color: "#4a3f37",
    side: THREE.BackSide,
    flatShading: true,
  });
  private scorch = new THREE.MeshBasicMaterial({
    color: "#26221e",
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  constructor(
    private scene: THREE.Scene,
    private nav: Navigation,
    private effects: Effects,
  ) {}
  /** `travel` is where the blow was heading. False when nothing broke. */
  strike(at: THREE.Vector3, radius: number, travel: THREE.Vector3): boolean {
    const p: Point = [at.x, at.z];
    const ground = elevation(p);
    const planes = FACES.map((n) => ({
      n,
      d: radius * (0.68 + Math.random() * 0.22),
    }));
    const meshes: THREE.Mesh[] = [],
      groves: THREE.InstancedMesh[] = [];
    this.scene.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) {
        if (!o.userData.lively) groves.push(o);
      } else if (o instanceof THREE.Mesh && o.userData.breakable)
        meshes.push(o);
    });
    const cut: Cut = { color: "", normal: new THREE.Vector3() };
    let biggest = 0;
    for (const mesh of meshes)
      carve(mesh, at, radius, planes, (normal, area, color) => {
        const facing = -normal.dot(travel);
        if (facing > 0) cut.normal.addScaledVector(normal, area * facing);
        if (area > biggest || !cut.color) {
          biggest = area;
          cut.color = `#${color.getHexString()}`;
        }
      });
    if (at.y - ground < 4 && this.fell(groves, p, radius))
      cut.color ||= "#6f8f4a";
    if (!cut.color) return false;
    this.holes++;
    const out = cut.normal.lengthSq()
      ? cut.normal.normalize()
      : travel.clone().negate();
    const behind: Point = [at.x - out.x * 0.7, at.z - out.z * 0.7];
    if (
      this.nav.heightAt(behind) ||
      (out.y > 0.5 && this.nav.heightAt(p) > at.y - ground - 2)
    ) {
      // Not a glimpse of the sky, but a dark room.
      const room = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 1.1, 8, 4, 0, 7, 0, Math.PI / 2),
        this.hollow,
      );
      room.position.copy(at).addScaledVector(out, 0.15);
      room.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        out.clone().negate(),
      );
      this.scene.add(room);
    }
    this.effects.shatter(at, out, Math.round(radius * 12), cut.color);
    return true;
  }
  /** Burnt ground under an explosion. */
  burn(p: Point) {
    const mark = new THREE.Mesh(new THREE.CircleGeometry(1.5, 9), this.scorch);
    mark.rotation.set(-Math.PI / 2, 0, Math.random() * 6);
    mark.position.set(p[0], elevation(p) + 0.05, p[1]);
    this.scene.add(mark);
    this.marks.push(mark);
    if (this.marks.length > 40) {
      const old = this.marks.shift()!;
      this.scene.remove(old);
      old.geometry.dispose();
    }
  }
  /** Trees and lamps. */
  private fell(groves: THREE.InstancedMesh[], p: Point, radius: number) {
    let any = false;
    for (const mesh of groves) {
      const { array } = mesh.instanceMatrix;
      for (let i = 0; i < mesh.count; i++) {
        const k = i * 16;
        if (
          array[k + 15] === 0 ||
          (array[k] === 0 && array[k + 5] === 0) ||
          Math.hypot(array[k + 12] - p[0], array[k + 14] - p[1]) > radius
        )
          continue;
        mesh.setMatrixAt(i, gone);
        mesh.instanceMatrix.needsUpdate = true;
        any = true;
      }
    }
    return any;
  }
}
