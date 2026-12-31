import * as THREE from "three";
import { SCALE } from "./driving";
import { MeshBuilder, textSprite } from "./mesh";
import { elevation } from "./terrain";

const material = new THREE.MeshLambertMaterial({ vertexColors: true });
const part = (build: (b: MeshBuilder) => void) => {
  const b = new MeshBuilder();
  build(b);
  const mesh = new THREE.Mesh(b.build(), material);
  mesh.castShadow = true;
  return mesh;
};
export type Look = {
  shirt: string;
  trousers: string;
  skin: string;
  hair: string;
  hat?: string;
  /** Carries a rifle across the chest. */
  armed?: boolean;
};
const pick = <T>(items: readonly T[]) =>
  items[Math.floor(Math.random() * items.length)];
export const randomLook = (): Look => ({
  shirt: pick([
    "#c65b45",
    "#4f7ea3",
    "#e3c667",
    "#7c9a63",
    "#e9e3d3",
    "#8b6a95",
    "#3f4f5c",
  ]),
  trousers: pick(["#3c4a5e", "#5a4a3c", "#2f3436", "#7a7466"]),
  skin: pick(["#efc9a0", "#d9a678", "#a8744d", "#f3d5b5"]),
  hair: pick(["#3a2a20", "#7a5a38", "#b9b5ad", "#1f1c1a"]),
  hat:
    Math.random() < 0.25 ? pick(["#5b6b4c", "#8a5a3a", "#33424f"]) : undefined,
});
/** Dark uniform and cap of the carabinieri. */
export const officerLook = (): Look => ({
  ...randomLook(),
  shirt: "#1c2c4c",
  trousers: "#1b2336",
  hat: "#141f38",
});
/** Special forces, all in black. */
export const swatLook = (): Look => ({
  ...randomLook(),
  shirt: "#23292e",
  trousers: "#1d2226",
  hat: undefined,
});
/** Airmen on guard, in camouflage. */
export const sentryLook = (): Look => ({
  ...randomLook(),
  shirt: pick(["#5f6b45", "#66704c", "#586340"]),
  trousers: "#535e3e",
  hat: "#4a5438",
  armed: true,
});
/** Airmen off guard: blue-grey, or the overalls of the ground crew. */
export const airmanLook = (): Look => ({
  ...randomLook(),
  ...pick([
    { shirt: "#5f6b45", trousers: "#535e3e", hat: "#4a5438" },
    { shirt: "#5b6f86", trousers: "#2f3d50", hat: "#2c3a4d" },
    { shirt: "#4d5a4a", trousers: "#4d5a4a", hat: undefined },
  ]),
});
/** Guests of Ostello Corvione. */
export const hostelLook = (): Look => ({
  ...randomLook(),
  skin: pick(["#5b3b29", "#6e4933", "#4b3125", "#7d553b"]),
  hair: "#1f1c1a",
});
export type Person = ReturnType<typeof createPerson>;

/** Low-poly person facing +Z, about 1.8 m tall before it is scaled. */
export function createPerson(look: Look) {
  const group = new THREE.Group(),
    body = new THREE.Group();
  const torso = part((b) => {
    b.box(0.5, 0.62, 0.28, 0, 0.84, 0, look.shirt, 0.06);
    b.box(0.46, 0.14, 0.27, 0, 0.74, 0, look.trousers);
    b.box(0.27, 0.3, 0.27, 0, 1.49, 0, look.skin);
    b.box(
      0.31,
      look.hat ? 0.17 : 0.1,
      0.31,
      0,
      1.74,
      -0.01,
      look.hat ?? look.hair,
      0.03,
    );
    b.box(0.3, 0.22, 0.08, 0, 1.58, -0.13, look.hair);
    if (look.hat) b.box(0.28, 0.03, 0.18, 0, 1.75, 0.2, look.hat);
    for (const x of [-0.07, 0.07])
      b.box(0.04, 0.05, 0.02, x, 1.64, 0.135, "#2b2b2b");
    if (look.armed) {
      b.box(0.54, 0.4, 0.34, 0, 1, 0, "#4a5438", 0.03);
    }
  });
  const limb = (x: number, y: number, draw: (b: MeshBuilder) => void) => {
    const pivot = part(draw);
    pivot.position.set(x, y, 0);
    body.add(pivot);
    return pivot;
  };
  const leg = (b: MeshBuilder) => {
    b.box(0.19, 0.7, 0.21, 0, -0.68, 0, look.trousers);
    b.box(0.2, 0.12, 0.32, 0, -0.8, 0.05, "#3b322c");
  };
  const arm = (b: MeshBuilder) => {
    b.box(0.13, 0.36, 0.17, 0, -0.34, 0, look.shirt);
    b.box(0.11, 0.24, 0.13, 0, -0.56, 0, look.skin);
  };
  const legs = [limb(-0.125, 0.8, leg), limb(0.125, 0.8, leg)];
  const arms = [limb(-0.32, 1.42, arm), limb(0.32, 1.42, arm)];
  body.add(torso);
  const rifle = look.armed
    ? part((b) => {
        b.box(0.62, 0.09, 0.08, 0, 0, 0, "#17191a");
        b.box(0.08, 0.2, 0.07, -0.1, -0.16, 0, "#17191a");
      })
    : null;
  /** Across the chest, or levelled at somebody. */
  const carry = (levelled: boolean) => {
    rifle?.position.set(
      levelled ? 0 : 0.04,
      levelled ? 1.3 : 1.14,
      levelled ? 0.6 : 0.24,
    );
    if (rifle) rifle.rotation.y = levelled ? -Math.PI / 2 : 0;
  };
  carry(false);
  if (rifle) body.add(rifle);
  group.add(body);
  group.scale.setScalar(SCALE);
  let phase = 0;
  return {
    group,
    body,
    /** Both hands on something held in front, after animate. */
    aim() {
      for (const a of arms) a.rotation.x = -1.3;
      carry(true);
    },
    animate(dt: number, speed: number, cycling = false) {
      carry(false);
      phase += dt * (cycling ? speed * 1.1 : 2.2 + speed * 2.1);
      const swing =
        Math.sin(phase) * Math.min(1, speed / 4 + (speed > 0.1 ? 0.25 : 0));
      body.position.y = cycling
        ? 0.28
        : Math.abs(Math.sin(phase)) * Math.min(0.07, speed * 0.012);
      body.rotation.x = cycling ? 0.22 : Math.min(0.16, speed * 0.018);
      legs.forEach(
        (l, i) =>
          (l.rotation.x = cycling
            ? -0.85 + Math.sin(phase + i * Math.PI) * 0.4
            : swing * (i ? -0.8 : 0.8)),
      );
      arms.forEach(
        (a, i) => (a.rotation.x = cycling ? -1.15 : swing * (i ? 0.75 : -0.75)),
      );
    },
  };
}

/** Knocked over, and thrown at some speed. */
export type Fall = { age: number; velocity: [number, number] };
const DOWN = 5;
/** Falls on their back, stays there a while and gets up; true once standing. */
export function tumble(
  { group, body }: Person,
  fall: Fall,
  position: [number, number],
  dt: number,
  free: (p: [number, number]) => boolean,
): boolean {
  fall.age += dt;
  const next: [number, number] = [
    position[0] + fall.velocity[0] * dt,
    position[1] + fall.velocity[1] * dt,
  ];
  if (free(next)) [position[0], position[1]] = next;
  const slow = Math.exp(-2.5 * dt);
  fall.velocity = [fall.velocity[0] * slow, fall.velocity[1] * slow];
  const lying = Math.max(0, Math.min(1, fall.age / 0.35, DOWN - fall.age));
  body.rotation.x = (-lying * Math.PI) / 2;
  body.position.y =
    lying * 0.17 + Math.max(0, 3.2 * fall.age - 5 * fall.age ** 2);
  group.position.set(
    position[0],
    elevation(position, group.position.y),
    position[1],
  );
  return fall.age > DOWN;
}

export function createBicycle() {
  const group = new THREE.Group();
  for (const z of [-0.55, 0.55]) {
    const wheel = new THREE.Mesh(
      new THREE.TorusGeometry(0.33, 0.035, 4, 14),
      new THREE.MeshLambertMaterial({ color: "#2f3533" }),
    );
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(0, 0.36, z);
    wheel.castShadow = true;
    group.add(wheel);
  }
  group.add(
    part((b) => {
      b.box(0.05, 0.07, 0.95, 0, 0.62, 0, "#b8433a");
      b.box(0.05, 0.4, 0.06, 0, 0.55, -0.22, "#b8433a");
      b.box(0.05, 0.6, 0.06, 0, 0.45, 0.5, "#b8433a");
      b.box(0.16, 0.06, 0.26, 0, 0.95, -0.22, "#35302b");
      b.box(0.55, 0.05, 0.05, 0, 1.04, 0.46, "#4d5553");
      b.box(0.34, 0.24, 0.26, 0, 0.8, 0.68, "#a7834f");
    }),
  );
  return { group };
}

/** Short speech above someone's head; removes itself. */
export function say(parent: THREE.Object3D, text: string, time = 1800) {
  const sprite = textSprite(text, "#26302b", "rgba(255,252,240,.95)");
  sprite.scale.multiplyScalar(0.42);
  sprite.position.y = 2.3;
  parent.add(sprite);
  setTimeout(() => {
    parent.remove(sprite);
    sprite.material.map?.dispose();
    sprite.material.dispose();
  }, time);
}
