import type * as THREE from "three";
import { createPerson, randomLook, say, type Person } from "./actors";
import { angleDelta } from "./driving";
import type { Point } from "./geo";
import type { Navigation } from "./navigation";
import { elevation } from "./terrain";
import type { Vehicle } from "./vehicles";

/** A place where people linger, while `open` says so. */
export type Gathering = {
  centre: Point;
  /** Where somebody can stand. */
  spots: Point[];
  size: number;
  /** People who stay at their place, such as stallholders. */
  fixed?: { p: Point; heading: number }[];
  open: () => boolean;
  lines: () => string[];
};
type Guest = {
  person: Person;
  position: Point;
  heading: number;
  /** Where to look while standing. */
  facing: number;
  target: Point | null;
  wait: number;
  stays: boolean;
  fixed: boolean;
};
const SHOW = 170,
  HIDE = 210;
const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const pick = <T>(items: readonly T[]) =>
  items[Math.floor(Math.random() * items.length)];

const clearLine = (nav: Navigation, a: Point, b: Point) => {
  const n = Math.ceil(gap(a, b) / 0.5);
  for (let i = 0; i <= n; i++)
    if (
      !nav.isFree(
        [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n],
        0.25,
      )
    )
      return false;
  return true;
};

/** Free spots off the road that can be reached in a straight line. */
export function spotsAround(
  nav: Navigation,
  anchor: Point,
  radius: number,
): Point[] {
  const spots: Point[] = [];
  for (let x = -radius; x <= radius; x += 1.3)
    for (let z = -radius; z <= radius; z += 1.3) {
      const p: Point = [anchor[0] + x, anchor[1] + z];
      if (Math.hypot(x, z) > radius || nav.roadClearance(p) < 0.35) continue;
      if (nav.isFree(p, 0.4) && clearLine(nav, anchor, p)) spots.push(p);
    }
  return spots;
}

export class Crowd {
  private present = new Map<Gathering, Guest[]>();
  private quiet = 1;
  constructor(
    private scene: THREE.Scene,
    private nav: Navigation,
    private gatherings: Gathering[],
  ) {}
  get people(): Point[] {
    return [...this.present.values()].flat().map((g) => g.position);
  }
  private guest(p: Point, facing: number, stays: boolean, fixed = false) {
    const person = createPerson(randomLook());
    this.scene.add(person.group);
    return {
      person,
      position: p,
      heading: facing,
      facing,
      target: null,
      wait: 1 + Math.random() * 8,
      stays,
      fixed,
    } satisfies Guest;
  }
  private gather(g: Gathering): Guest[] {
    const guests = (g.fixed ?? []).map(({ p, heading }) =>
      this.guest(p, heading, true, true),
    );
    const taken: Point[] = [];
    const goal = guests.length + g.size;
    for (let tries = 0; guests.length < goal && tries < g.size * 12; tries++) {
      const p = pick(g.spots);
      if (!p) break;
      if (taken.some((q) => gap(p, q) < 1.9)) continue;
      taken.push(p);
      // Two to four people chatting in a ring, or somebody strolling alone.
      const n = Math.random() < 0.3 ? 1 : 2 + Math.floor(Math.random() * 3);
      const turn = Math.random() * 6;
      for (let i = 0; i < n && guests.length < goal; i++) {
        const a = turn + (i * Math.PI * 2) / n;
        const q: Point =
          n === 1 ? p : [p[0] + Math.sin(a) * 0.45, p[1] + Math.cos(a) * 0.45];
        if (this.nav.isFree(q, 0.2))
          guests.push(this.guest(q, a + Math.PI, n > 1));
      }
    }
    return guests;
  }
  private dismiss(g: Gathering) {
    for (const { person } of this.present.get(g) ?? [])
      this.scene.remove(person.group);
    this.present.delete(g);
  }
  update(
    dt: number,
    player: Point,
    grounded: boolean,
    vehicles: readonly Vehicle[],
  ) {
    this.quiet -= dt;
    for (const g of this.gatherings) {
      const away = gap(g.centre, player);
      let guests = this.present.get(g);
      if (guests && (away > HIDE || !g.open())) this.dismiss(g);
      else if (!guests && away < SHOW && g.open())
        this.present.set(g, (guests = this.gather(g)));
      if (!this.present.has(g) || !guests) continue;
      for (const guest of guests) this.live(guest, g, dt, vehicles);
      if (!grounded || this.quiet > 0 || away > 60) continue;
      const near = guests.filter((x) => gap(x.position, player) < 3.5);
      if (!near.length) continue;
      this.quiet = 2.8;
      say(pick(near).person.group, pick(g.lines()), 2800);
    }
  }
  private live(
    guest: Guest,
    g: Gathering,
    dt: number,
    vehicles: readonly Vehicle[],
  ) {
    const before = guest.position;
    let [x, z] = before;
    guest.wait -= dt;
    if (!guest.stays && guest.wait < 0 && !guest.target) {
      const next = pick(g.spots);
      if (gap(next, before) < 14 && clearLine(this.nav, before, next))
        guest.target = next;
      else guest.wait = 0.4;
    }
    if (guest.target) {
      const left = gap(guest.target, before);
      const step = Math.min(left, 0.85 * dt);
      if (left > 0.05) {
        x += ((guest.target[0] - x) / left) * step;
        z += ((guest.target[1] - z) / left) * step;
      } else {
        guest.target = null;
        guest.wait = 3 + Math.random() * 9;
        guest.facing = guest.heading + (Math.random() - 0.5) * 2;
      }
    }
    // As with passers-by, whoever touches a car is moved beside it.
    if (!guest.fixed)
      for (const v of vehicles) {
        if (gap(v.position, [x, z]) > 4 || v.distance([x, z]) > 0.25) continue;
        const [right, forward] = v.local([x, z]);
        [x, z] = v.world(
          (right >= 0 ? 1 : -1) * (v.spec.width / 2 + 0.26),
          forward,
        );
        guest.target = null;
      }
    guest.position = [x, z];
    const moved = Math.hypot(x - before[0], z - before[1]);
    const wanted =
      moved > 0.001 ? Math.atan2(x - before[0], z - before[1]) : guest.facing;
    guest.heading +=
      angleDelta(guest.heading, wanted) * (1 - Math.exp(-6 * dt));
    guest.person.group.position.set(x, elevation([x, z]), z);
    guest.person.group.rotation.y = guest.heading;
    guest.person.animate(dt, dt ? Math.min(6, moved / dt) : 0);
  }
}
