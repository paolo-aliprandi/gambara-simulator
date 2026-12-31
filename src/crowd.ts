import type * as THREE from "three";
import {
  createPerson,
  randomLook,
  say,
  tumble,
  type Fall,
  type Look,
  type Person,
} from "./actors";
import { angleDelta, direction } from "./driving";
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
  /** How they look, unless anybody may turn up. */
  looks?: () => Look;
  /** People who stay at their place, such as stallholders. */
  fixed?: { p: Point; heading: number }[];
  /** Walked up and down by all of them together, instead of the spots. */
  route?: Point[];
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
  fall: Fall | null;
  /** With a rifle: before the next shots, and how many are left. */
  armed: boolean;
  trigger: number;
  rounds: number;
  /** On patrol: where on the route it is heading, which way, and how far aside. */
  beat: { next: number; way: 1 | -1; aside: number } | null;
};
const SHOW = 170,
  HIDE = 210;
const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** How far sentries fire from. */
const ALERT = 45;
const ORDERS = ["Fermo o sparo!", "A terra!", "Mani in alto!"];
const pick = <T>(items: readonly T[]) =>
  items[Math.floor(Math.random() * items.length)];

export const clearLine = (nav: Navigation, a: Point, b: Point) => {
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
  /** Told about everybody the player knocks over. */
  onKnock: () => void = () => {};
  /** Told where a sentry falls, who leaves the rifle there. */
  onDisarm: (p: Point) => void = () => {};
  /** What sentries do with the player in range, while the alarm lasts. */
  alarm:
    ((gun: { trigger: number; rounds: number }, from: Point) => void) | null =
    null;
  private player: Point = [0, 0];
  private knock(guest: Guest, velocity: Point) {
    guest.fall = { age: 0, velocity };
    guest.target = null;
    say(guest.person.group, pick(["Ahia!", "Ohi ohi!", "Aiuto!"]));
    if (guest.armed) this.onDisarm([...guest.position]);
    this.onKnock();
  }
  /** True when a bullet of the player's gets somebody at that point. */
  shoot(at: THREE.Vector3, way: THREE.Vector3): boolean {
    const guest = this.guests.find(
      (g) =>
        !g.fall &&
        gap(g.position, [at.x, at.z]) < 0.4 &&
        at.y - g.person.group.position.y < 1.35,
    );
    if (guest) this.knock(guest, [way.x * 4, way.z * 4]);
    return !!guest;
  }
  /** Sentries on their feet. */
  get sentries(): Point[] {
    return this.guests.filter((g) => g.armed && !g.fall).map((g) => g.position);
  }
  /** Something said by the sentry closest to p. */
  challenge(p: Point, text: string) {
    const [guest] = this.guests
      .filter((g) => g.armed && !g.fall)
      .sort((a, b) => gap(a.position, p) - gap(b.position, p));
    if (guest) say(guest.person.group, text, 3500);
  }
  private get guests(): Guest[] {
    return [...this.present.values()].flat();
  }
  /** An explosion at p. */
  blast(p: Point) {
    for (const guest of [...this.present.values()].flat()) {
      const d = gap(guest.position, p);
      if (d > 6 || guest.fall) continue;
      const force = 9 * (1 - d / 8);
      this.knock(guest, [
        ((guest.position[0] - p[0]) / (d || 1)) * force,
        ((guest.position[1] - p[1]) / (d || 1)) * force,
      ]);
    }
  }
  get people(): Point[] {
    return [...this.present.values()].flat().map((g) => g.position);
  }
  private guest(
    p: Point,
    facing: number,
    stays: boolean,
    fixed = false,
    look = randomLook(),
  ) {
    const person = createPerson(look);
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
      fall: null,
      armed: !!look.armed,
      trigger: 0.5 + Math.random(),
      rounds: 0,
      beat: null,
    } as Guest;
  }
  private patrol(g: Gathering, route: Point[]): Guest[] {
    const from = Math.floor(Math.random() * (route.length - 1));
    const way = Math.random() < 0.5 ? 1 : -1;
    const [a, b] = [route[from], route[from + 1]];
    const facing = Math.atan2((b[0] - a[0]) * way, (b[1] - a[1]) * way);
    return Array.from({ length: g.size }, (_, i) => {
      const aside = (i - (g.size - 1) / 2) * 0.9;
      const p: Point = [
        a[0] + Math.cos(facing) * aside,
        a[1] - Math.sin(facing) * aside,
      ];
      const guest = this.guest(p, facing, true, false, g.looks?.());
      guest.beat = { next: way > 0 ? from + 1 : from, way, aside };
      return guest;
    });
  }
  /** The next stretch of the beat, walked abreast. */
  private march(guest: Guest, route: Point[]) {
    const beat = guest.beat!;
    if (gap(guest.position, route[beat.next]) < Math.abs(beat.aside) + 0.3) {
      if (!route[beat.next + beat.way]) beat.way = beat.way > 0 ? -1 : 1;
      beat.next += beat.way;
    }
    const [to, from] = [route[beat.next], route[beat.next - beat.way]];
    const a = from ? Math.atan2(to[0] - from[0], to[1] - from[1]) : 0;
    guest.target = [
      to[0] + Math.cos(a) * beat.aside,
      to[1] - Math.sin(a) * beat.aside,
    ];
  }
  private gather(g: Gathering): Guest[] {
    if (g.route) return this.patrol(g, g.route);
    const guests = (g.fixed ?? []).map(({ p, heading }) =>
      this.guest([...p], heading, true, true, g.looks?.()),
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
          guests.push(
            this.guest([...q], a + Math.PI, n > 1, false, g.looks?.()),
          );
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
    driven: Vehicle | null = null,
  ) {
    this.quiet -= dt;
    this.player = player;
    for (const g of this.gatherings) {
      const away = gap(g.centre, player);
      let guests = this.present.get(g);
      if (guests && (away > HIDE || !g.open())) this.dismiss(g);
      else if (!guests && away < SHOW && g.open())
        this.present.set(g, (guests = this.gather(g)));
      if (!this.present.has(g) || !guests) continue;
      for (const guest of [...guests])
        this.live(guest, g, dt, vehicles, driven);
      if (!grounded || this.quiet > 0 || away > 60) continue;
      const near = guests.filter((x) => gap(x.position, player) < 3.5);
      if (!near.length) continue;
      this.quiet = 2.8;
      const who = pick(near);
      const lines = this.alarm && who.armed ? ORDERS : g.lines();
      say(who.person.group, pick(lines), 2800);
    }
  }
  private live(
    guest: Guest,
    g: Gathering,
    dt: number,
    vehicles: readonly Vehicle[],
    driven: Vehicle | null,
  ) {
    if (guest.fall) {
      if (
        tumble(guest.person, guest.fall, guest.position, dt, (p) =>
          this.nav.isFree(p, 0.3),
        )
      ) {
        guest.fall = null;
        const guests = this.present.get(g);
        if (guest.armed && guests) {
          this.scene.remove(guest.person.group);
          guests.splice(guests.indexOf(guest), 1);
        }
      }
      return;
    }
    const speed = driven?.motion.speed ?? 0;
    if (
      driven &&
      Math.abs(speed) > 3 &&
      gap(driven.position, guest.position) < 5 &&
      driven.distance(guest.position) < 0.3
    ) {
      const [hx, hz] = direction(driven.motion.heading);
      return this.knock(guest, [hx * speed * 0.8, hz * speed * 0.8]);
    }
    if (this.alarm && guest.armed && gap(guest.position, this.player) < ALERT) {
      const [px, pz] = this.player;
      const at = guest.position;
      const { group } = guest.person;
      guest.heading +=
        angleDelta(guest.heading, Math.atan2(px - at[0], pz - at[1])) *
        (1 - Math.exp(-9 * dt));
      group.rotation.y = guest.heading;
      guest.person.animate(dt, 0);
      guest.person.aim();
      return this.alarm(guest, at);
    }
    const before = guest.position;
    let [x, z] = before;
    guest.wait -= dt;
    if (!guest.stays && guest.wait < 0 && !guest.target) {
      const next = pick(g.spots);
      if (gap(next, before) < 14 && clearLine(this.nav, before, next))
        guest.target = next;
      else guest.wait = 0.4;
    }
    if (guest.beat && !guest.target) this.march(guest, g.route!);
    if (guest.target) {
      const left = gap(guest.target, before);
      const step = Math.min(left, (guest.beat ? 1.25 : 0.85) * dt);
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
