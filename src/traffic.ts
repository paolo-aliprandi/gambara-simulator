import * as THREE from "three";
import {
  createPerson,
  officerLook,
  randomLook,
  say,
  sentryLook,
  swatLook,
  tumble,
  type Fall,
  type Person,
} from "./actors";
import {
  angleDelta,
  bodyPoints,
  direction,
  SCALE,
  type VehicleKind,
} from "./driving";
import { busLines, DWELL, type Line } from "./bus";
import { nearestOnLine, noise, type Point } from "./geo";
import type { Navigation } from "./navigation";
import { STOP } from "./railway";
import type { Edge, RoadGraph } from "./roads";
import { approaches, light, type Approach } from "./signals";
import { deckAt } from "./earthworks";
import { bed, elevation } from "./terrain";
import { ARMY, PATROL, SWAT, Vehicle } from "./vehicles";

/** Shouted at whoever nearly runs them over. */
const NEARLY_HIT = [
  "Ocio!",
  "Oè, piano!",
  "Va a lümaghe!",
  "Ma 'scolto!",
  "Va a belase!",
  "Insiminit!",
  "Ma che broet zecc!",
  "Va a pifiu!",
  "Ta set un toregiani!",
];

const PAINT = [
  "#d9dcd8",
  "#3e5f8a",
  "#8e2f2c",
  "#4a4f50",
  "#e6e2d3",
  "#5f7d5a",
  "#b6b9b7",
  "#27466b",
  "#c9a227",
];
const GREETINGS = [
  "Va a fat binidì!",
  "Alùro?",
  "Ah, 'ndu ndet?",
  "Pota!",
  "Aluro, che fomi?",
  "Bondé, gnaro!",
  "Cuma ala?",
  "Mòchela!",
  "Va' a laurà!",
  "Che calt, pota!",
  "Ta 'l dize me!",
  "Fà mia 'l bambo!",
  "Ndom a bìer giü bianchì!",
];
const BUS = "#1f5fae";
const CARS = 18,
  PEOPLE = 22;
/** Way out of the carabinieri station, on Via Lamarmora. */
export const STATION: Point = [-141, 215];
const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Seconds between a bus and the next, the other way. */
const BUS_EVERY = 110;

type Follower = {
  edge: Edge;
  next: Edge | null;
  t: number;
  /** Fixed way to go, for the buses, and how far along it they are. */
  line?: Line;
  leg?: number;
};
type Driver = Follower & {
  vehicle: Vehicle;
  speed: number;
  /** Has made up its mind to stop at the light. */
  yielding?: boolean;
  stuck: number;
  bold: number;
  halted: number;
  /** Carabinieri on their rounds, outside the usual number of cars. */
  patrol?: boolean;
};
type Walker = Follower & {
  person: Person;
  side: number;
  pace: number;
  position: Point;
  heading: number;
  dodge: Point;
  shouted: number;
  fall: Fall | null;
};
export type Threat = {
  vehicle: Vehicle | null;
  position: Point;
  speed: number;
  /** Height of the ground, or of the bridge, under the player. */
  footing?: number;
  /** Up in the air, and in nobody's way. */
  airborne?: boolean;
  /** On the ground, stunned. */
  down?: boolean;
  /** Where to shoot at, or null while out of reach. */
  aim?: THREE.Vector3 | null;
};

const pick = <T>(items: readonly T[]) =>
  items[Math.floor(Math.random() * items.length)];
const cruise = (e: Edge, town: boolean) =>
  town
    ? e.highway === "residential"
      ? 8
      : 11
    : ({ primary: 20, secondary: 18, tertiary: 16 }[e.highway] ?? 11);
/** Position on the edge, offset to the right of the direction of travel. */
const lane = (e: Edge, t: number, offset: number): Point => [
  e.a[0] + e.dir[0] * t - e.dir[1] * offset,
  e.a[1] + e.dir[1] * t + e.dir[0] * offset,
];

/** Everyday life around the player; distant actors are recycled. */
export class Traffic {
  readonly vehicles: Vehicle[] = [];
  readonly drivers: Driver[] = [];
  readonly walkers: Walker[] = [];
  /** The helicopter, wherever it was left. */
  obstacle: Point | null = null;
  /** Told about everybody the player knocks over. */
  onKnock: () => void = () => {};
  /** Told about every wreck that has just blown up and gone. */
  onExplode: (vehicle: Vehicle) => void = () => {};
  onSplash: (v: Vehicle) => void = () => {};
  onSunk: (v: Vehicle) => void = (v) => this.discard(v);
  /** Level crossings, closed while a train goes by. */
  gates: readonly { at: Point; gated: boolean; closed: boolean }[] = [];
  /** Clock of the traffic light. */
  seconds = 0;
  private signals: Map<Edge, Approach>;
  private spawnClock = 0;
  private filled = false;
  private quiet = 1.5;
  private lastGreeting = -1;
  /** Until the next patrol leaves the station. */
  private patrolClock = 12;
  /** Until the next bus is due. */
  private busClock = 20;
  private lines: Line[];
  /** The line of the next bus: they take turns. */
  private due = 0;

  constructor(
    readonly scene: THREE.Scene,
    private graph: RoadGraph,
    private nav: Navigation,
  ) {
    this.lines = busLines(graph);
    this.signals = approaches(graph);
    // Deterministic parked vehicles: half on the pavement, never in the lane.
    let since = 0;
    for (const e of graph.edges) {
      if (e.length < 9 || !e.allowed) continue;
      since += e.length;
      const farm = e.highway === "track";
      if (since < (farm ? 900 : 70) || noise(e.a[0], e.a[1]) < 0.5) continue;
      const town = nav.inTown(e.a);
      if (
        farm === town ||
        !["residential", "tertiary", "service", "track"].includes(e.highway)
      )
        continue;
      const p = lane(e, e.length / 2, e.width / 2 + 0.75);
      const seed = Math.floor(noise(e.a[1], e.a[0]) * 100);
      const kind: VehicleKind = farm
        ? "trattore"
        : (
            [
              "utilitaria",
              "berlina",
              "utilitaria",
              "ape",
              "furgone",
              "berlina",
            ] as const
          )[seed % 6];
      if (
        this.park(
          kind,
          farm
            ? ["#b03a2e", "#3f7a45", "#2f6fa3"][seed % 3]
            : PAINT[seed % PAINT.length],
          p,
          Math.atan2(e.dir[0], e.dir[1]),
        )
      )
        since = 0;
    }
  }
  /** Adds a parked vehicle unless the spot is obstructed. */
  park(
    kind: VehicleKind,
    color: string,
    p: Point,
    heading: number,
    onRoad = false,
  ): Vehicle | null {
    const vehicle = new Vehicle(kind, color, p, heading);
    const reach = vehicle.spec.length / 2;
    const clear = [-reach, 0, reach].every(
      (f) =>
        this.nav.isFree(vehicle.world(0, f), 0.75) &&
        (onRoad || this.nav.roadClearance(vehicle.world(0, f)) > -0.4),
    );
    if (
      !clear ||
      this.vehicles.some((v) => v.hits(p, heading, vehicle.spec.length))
    )
      return null;
    this.add(vehicle);
    return vehicle;
  }
  private add(vehicle: Vehicle) {
    this.vehicles.push(vehicle);
    this.scene.add(vehicle.group);
  }
  private remove(driver: Driver) {
    this.drivers.splice(this.drivers.indexOf(driver), 1);
    this.discard(driver.vehicle);
  }
  discard(vehicle: Vehicle) {
    this.vehicles.splice(this.vehicles.indexOf(vehicle), 1);
    this.scene.remove(vehicle.group);
    vehicle.dispose();
  }
  /** The player takes over: a driver, if any, gets out and complains. */
  claim(vehicle: Vehicle) {
    if (vehicle.crewed) this.evict(vehicle);
    const driver = this.drivers.find((d) => d.vehicle === vehicle);
    if (!driver) return;
    this.drivers.splice(this.drivers.indexOf(driver), 1);
    if (driver.patrol) return;
    const p = vehicle.world(vehicle.spec.width / 2 + 0.6, 0);
    const walker = this.addWalker(driver.edge, driver.t, 1);
    walker.position = p;
    walker.person.group.position.y = vehicle.ground;
    say(
      walker.person.group,
      driver.line ? "Ehi! E i passeggeri?" : "Ehi! La mia macchina!",
    );
  }
  /** The carabiniere is left on the road, shouting. */
  private evict(vehicle: Vehicle) {
    vehicle.crewed = false;
    const out = vehicle.spec.width / 2 + 0.6;
    const p =
      [-out, out]
        .map((r) => vehicle.world(r, 0))
        .find((q) => this.nav.isFree(q, 0.3)) ?? vehicle.world(out, 0);
    const { edge } = this.graph.nearest(p);
    const t =
      (p[0] - edge.a[0]) * edge.dir[0] + (p[1] - edge.a[1]) * edge.dir[1];
    const walker = this.addWalker(
      edge,
      Math.max(0, Math.min(edge.length, t)),
      1,
      vehicle.livery === SWAT
        ? swatLook()
        : vehicle.livery === ARMY
          ? sentryLook()
          : officerLook(),
    );
    // He stays by the road rather than walking off.
    walker.pace = 0.1;
    walker.shouted = 20;
    walker.dodge = [p[0] - walker.position[0], p[1] - walker.position[1]];
    walker.position = p;
    walker.person.group.position.y = vehicle.ground;
    say(walker.person.group, "Fermet! Delinquent!", 4500);
  }
  private addWalker(
    edge: Edge,
    t: number,
    side: number,
    look = randomLook(),
  ): Walker {
    const person = createPerson(look);
    this.scene.add(person.group);
    const walker: Walker = {
      edge,
      t,
      side,
      person,
      next: null,
      pace: 1 + Math.random() * 0.7,
      dodge: [0, 0],
      shouted: 0,
      fall: null,
      position: lane(edge, t, side * (edge.width / 2 + 0.8)),
      heading: Math.atan2(edge.dir[0], edge.dir[1]),
    };
    person.group.position.y = elevation(walker.position);
    this.walkers.push(walker);
    return walker;
  }
  private spawn(p: Point, view: number, initial: boolean) {
    const [vx, vz] = direction(view);
    const visible = (q: Point) => (q[0] - p[0]) * vx + (q[1] - p[1]) * vz > -5;
    const candidates = (
      near: number,
      hidden: number,
      limit: number,
      test: (e: Edge) => boolean,
    ) =>
      this.graph.edges.filter((e) => {
        const q = lane(e, e.length / 2, 0),
          d = gap(q, p);
        return (
          d < limit &&
          d > (initial ? near : visible(q) ? hidden : near) &&
          // On a bridge or under it, one could not tell.
          deckAt(q) === null &&
          test(e)
        );
      });
    const cars = this.drivers.filter((d) => !d.patrol && !d.line).length;
    if (cars < CARS) {
      const options = candidates(
        35,
        190,
        330,
        (e) => e.traffic && e.length > 6,
      );
      const total = options.reduce((s, e) => s + e.length, 0);
      // Quiet lanes in the fields should stay quiet.
      if (options.length && cars < total / 260) {
        const edge = pick(options);
        const q = lane(edge, edge.length / 2, edge.width / 4);
        if (this.vehicles.every((v) => gap(v.position, q) > 14)) {
          const kind = pick([
            "utilitaria",
            "utilitaria",
            "berlina",
            "berlina",
            "furgone",
            "ape",
          ] as const);
          const vehicle = new Vehicle(
            kind,
            pick(PAINT),
            q,
            Math.atan2(edge.dir[0], edge.dir[1]),
          );
          this.add(vehicle);
          this.drivers.push({
            vehicle,
            edge,
            next: this.choose(edge),
            t: edge.length / 2,
            speed: 6,
            stuck: 0,
            bold: 0,
            halted: 0,
          });
        }
      }
    }
    if (this.walkers.length < PEOPLE) {
      const options = candidates(
        12,
        90,
        170,
        (e) => e.traffic && this.nav.inTown(e.a),
      );
      if (options.length > 8)
        this.addWalker(pick(options), 0, Math.random() < 0.5 ? 1 : -1);
    }
  }
  /** Sends a patrol out, unless one is about or the road is taken. */
  private patrol() {
    if (this.drivers.some((d) => d.patrol)) return;
    const near = this.graph.edges
      .filter((e) => e.traffic && e.length > 6)
      .map((e) => ({ e, ...nearestOnLine(STATION, [e.a, e.b]) }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 2);
    const edge = pick(near)?.e;
    if (!edge) return;
    const t = Math.min(
      edge.length,
      Math.max(
        0,
        (STATION[0] - edge.a[0]) * edge.dir[0] +
          (STATION[1] - edge.a[1]) * edge.dir[1],
      ),
    );
    const p = lane(edge, t, edge.width / 4);
    if (this.vehicles.some((v) => gap(v.position, p) < 7)) return;
    const vehicle = new Vehicle(
      "berlina",
      PATROL,
      p,
      Math.atan2(edge.dir[0], edge.dir[1]),
    );
    this.add(vehicle);
    this.drivers.push({
      vehicle,
      edge,
      t,
      next: this.choose(edge),
      speed: 0,
      stuck: 0,
      bold: 0,
      halted: 1,
      patrol: true,
    });
    this.patrolClock = 60 + Math.random() * 60;
  }
  /** Sends a bus through, from out of sight, if its line passes near p. */
  private bus(p: Point) {
    if (this.drivers.some((d) => d.line)) return;
    const line = this.departures(p)[0];
    if (!line) return;
    const edge = line.line.edges[line.leg];
    const q = lane(edge, line.t, edge.width / 4);
    // Parked cars leave the lane free.
    if (this.drivers.some((d) => gap(d.vehicle.position, q) < 14)) return;
    const vehicle = new Vehicle(
      "autobus",
      BUS,
      q,
      Math.atan2(edge.dir[0], edge.dir[1]),
    );
    this.add(vehicle);
    this.drivers.push({
      vehicle,
      edge,
      t: line.t,
      line: line.line,
      leg: line.leg,
      next: line.line.edges[line.leg + 1] ?? null,
      speed: 8,
      stuck: 0,
      bold: 0,
      halted: 0,
    });
    this.busClock = BUS_EVERY;
    this.due = (this.lines.indexOf(line.line) + 1) % this.lines.length;
  }
  /** Lines coming within reach of p, in the order they are going to run. */
  private departures(p: Point) {
    return this.lines.flatMap((_, i) => {
      const line = this.lines[(this.due + i) % this.lines.length];
      const start = line.approach(p, 320);
      return start ? [{ line, ...start }] : [];
    });
  }
  /** Next bus calling at the stop at p: where to and in how many seconds. */
  nextBus(p: Point): { to: string; seconds: number } | null {
    const pace = (e: Edge) => cruise(e, this.nav.inTown(e.a)) * 0.85;
    const callAt = (line: Line) => line.calls.find((c) => c.p === p);
    const bus = this.drivers.find((d) => d.line);
    const call = bus?.line && callAt(bus.line);
    if (bus?.line && call && bus.leg !== undefined) {
      const { line } = bus;
      const along = line.starts[bus.leg] + bus.t;
      // Still at the stop, just past the point where it halted.
      if (bus.halted > 0 && Math.abs(along - call.along) < 1)
        return { to: line.to, seconds: 0 };
      if (along < call.along)
        return {
          to: line.to,
          seconds: Math.max(
            1,
            line.travel(along, call.along, pace) + Math.max(0, bus.halted),
          ),
        };
    }
    const departures = this.departures(p);
    const turns = departures.findIndex((d) => callAt(d.line));
    if (turns < 0) return null;
    const { line, leg, t } = departures[turns];
    return {
      to: line.to,
      seconds:
        Math.max(0, this.busClock) +
        turns * BUS_EVERY +
        line.travel(line.starts[leg] + t, callAt(line)!.along, pace),
    };
  }
  private choose(edge: Edge) {
    return this.graph.next(edge, (e) => e.traffic, Math.random);
  }
  private advance(f: Follower, distance: number): boolean {
    f.t += distance;
    while (f.t > f.edge.length) {
      const next = f.next ?? this.choose(f.edge);
      if (!next) return false;
      f.t -= f.edge.length;
      f.edge = next;
      if (f.line && f.leg !== undefined) f.leg++;
      f.next = f.line?.edges[(f.leg ?? 0) + 1] ?? this.choose(next);
    }
    return true;
  }

  update(dt: number, player: Threat, view: number) {
    const p = player.position;
    this.spawnClock -= dt;
    if (!this.filled) {
      for (let i = 0; i < 90; i++) this.spawn(p, view, true);
      this.filled = true;
    } else if (this.spawnClock < 0) {
      this.spawnClock = 0.25;
      this.spawn(p, view, false);
    }
    this.patrolClock -= dt;
    if (this.patrolClock < 0 && gap(p, STATION) < 330) this.patrol();
    this.busClock -= dt;
    if (this.busClock < 0) {
      this.busClock = 3;
      this.bus(p);
    }
    this.quiet -= dt;
    for (const driver of [...this.drivers]) this.drive(driver, dt, player);
    for (const walker of [...this.walkers]) this.walk(walker, dt, player);
    for (const v of this.vehicles) {
      const d = gap(v.position, p);
      v.group.visible = d < 420;
      if (v.push[0] || v.push[1]) this.slide(v, dt);
    }
    for (const v of [...this.vehicles]) this.soak(v, dt, player);
    // Wrecks burn for a while, then nothing is left of them.
    for (const v of this.vehicles.filter(
      (v) => v.wrecked && v.sinking === null && (v.fuse -= dt) < 0,
    )) {
      this.discard(v);
      this.onExplode(v);
    }
  }
  /** Whatever ends up in the water goes to the bottom. */
  private soak(v: Vehicle, dt: number, player: Threat) {
    if (v.sinking === null) {
      if (v.airborne || !this.nav.wet(v.position)) return;
      this.claim(v);
      v.push = [0, 0];
      v.sinking = 0;
      this.onSplash(v);
    }
    if (v === player.vehicle) return;
    v.sync(dt);
    if (v.sunk) this.onSunk(v);
  }
  /** Repopulate around a new place after fast travel. */
  reset() {
    for (const d of [...this.drivers]) this.remove(d);
    for (const w of this.walkers) this.scene.remove(w.person.group);
    this.walkers.length = 0;
    this.filled = false;
  }
  private slide(v: Vehicle, dt: number) {
    const next: Point = [
      v.position[0] + v.push[0] * dt,
      v.position[1] + v.push[1] * dt,
    ];
    const blocked =
      bodyPoints(next, v.motion.heading, v.spec.length).some(
        (q) => !this.nav.isFree(q, 0.8 * SCALE, true, v.ground),
      ) ||
      this.vehicles.some(
        (other) =>
          other !== v &&
          other.beside(v.ground) &&
          other.hits(next, v.motion.heading, v.spec.length),
      );
    if (blocked) v.push = [0, 0];
    else {
      v.motion.position = next;
      const keep = Math.exp(-3.5 * dt);
      v.push =
        Math.hypot(...v.push) < 0.15
          ? [0, 0]
          : [v.push[0] * keep, v.push[1] * keep];
    }
    v.sync(0);
  }
  /** Something hits a vehicle at p; its driver leaves a wreck. */
  strike(vehicle: Vehicle, p: Point, impulse: Point, amount: number) {
    vehicle.hurt(p, amount);
    if (vehicle.wrecked) this.claim(vehicle);
    this.bump(vehicle, impulse);
  }
  private bump(vehicle: Vehicle, impulse: Point) {
    const driver = this.drivers.find((d) => d.vehicle === vehicle);
    if (driver) {
      driver.speed = 0;
      driver.halted = 2.5;
      say(
        vehicle.group,
        driver.patrol
          ? "Patente e libretto!"
          : pick(["Ma guarda te!", "Ocio!", "La patente!"]),
      );
    }
    vehicle.push = [impulse[0] * 0.55, impulse[1] * 0.55];
  }
  /** True when a bullet of the player's gets somebody at that point. */
  shoot(at: THREE.Vector3, way: THREE.Vector3): boolean {
    const w = this.walkers.find(
      (w) =>
        !w.fall &&
        gap(w.position, [at.x, at.z]) < 0.4 &&
        at.y - w.person.group.position.y < 1.35,
    );
    if (w) this.knock(w, [way.x * 4, way.z * 4]);
    return !!w;
  }
  private knock(w: Walker, velocity: Point) {
    w.fall = { age: 0, velocity };
    say(w.person.group, pick(["Ahia!", "Ohi ohi!", "Ma sét orbo?!"]));
    this.onKnock();
  }
  /** Wrecks, dents and knocks over whatever is near an explosion. */
  blast(p: Point, mine: Vehicle | null, power = 1) {
    for (const v of [...this.vehicles]) {
      const d = gap(v.position, p);
      const reach = v.distance(p);
      if (v === mine || reach > 5) continue;
      const force = 26 * power * (1 - reach / 7);
      this.strike(
        v,
        p,
        [
          ((v.position[0] - p[0]) / (d || 1)) * force,
          ((v.position[1] - p[1]) / (d || 1)) * force,
        ],
        (1.05 - reach / 4) * power,
      );
    }
    for (const w of this.walkers) {
      const d = gap(w.position, p);
      if (d > 6 || w.fall) continue;
      const force = 9 * (1 - d / 8);
      this.knock(w, [
        ((w.position[0] - p[0]) / (d || 1)) * force,
        ((w.position[1] - p[1]) / (d || 1)) * force,
      ]);
    }
    const near = this.walkers.filter((w) => gap(w.position, p) < 25 && !w.fall);
    for (const w of near.slice(0, 3))
      say(w.person.group, pick(["Pota, el canù!", "Ocio!", "Ma sét mat?!"]));
  }
  private drive(d: Driver, dt: number, player: Threat) {
    const v = d.vehicle,
      m = v.motion;
    if (gap(m.position, player.position) > 420) return this.remove(d);
    let target = cruise(d.edge, this.nav.inTown(m.position));
    if (d.next) {
      const turn =
        1 - (d.edge.dir[0] * d.next.dir[0] + d.edge.dir[1] * d.next.dir[1]);
      const left = d.edge.length - d.t;
      if (turn > 0.1)
        target = Math.min(target, Math.max(3.5, 11 - turn * 8) + left * 0.45);
    }
    target = Math.min(target, v.spec.maxSpeed);
    let waiting = false;
    const signal = this.signals.get(d.edge);
    // Those who turn off before the light need not wait for it.
    if (signal && (signal.left < 0 || (d.next && this.signals.has(d.next)))) {
      const shown = light(signal.road, this.seconds);
      const room = d.edge.length - d.t + signal.left - v.spec.length / 2 - 0.4;
      // On yellow, only those who can brake gently, with no second thoughts.
      waiting =
        room > -1.5 &&
        (shown === "red" ||
          (shown === "yellow" && (d.yielding || room > d.speed ** 2 / 14)));
      if (waiting) target = Math.min(target, Math.max(0, room * 0.9));
    }
    d.yielding = waiting;
    for (const g of this.gates) {
      if (!g.closed || !g.gated || gap(g.at, m.position) > 70) continue;
      const [right, forward] = v.local(g.at);
      const room = forward - STOP - v.spec.length / 2 - 0.4;
      if (Math.abs(right) > 6 || room < -1.5) continue;
      waiting = true;
      target = Math.min(target, Math.max(0, room * 0.9));
    }
    if (d.line && d.leg !== undefined) {
      const along = (d.line.starts[d.leg] ?? Infinity) + d.t;
      const call = d.line.calls.find((c) => c.along > along);
      const left = call ? call.along - along : Infinity;
      target = Math.min(target, 1 + left * 0.55);
      // Close enough: the doors open, and it moves on past the stop.
      if (call && left < 0.6) {
        this.advance(d, left + 0.05);
        d.halted = DWELL;
      }
    }
    let blocked = false;
    const reach = 3.2 + d.speed * 1.1;
    const check = (q: Point, half: number, side: number) => {
      const [right, forward] = v.local(q);
      const room = forward - v.spec.length / 2 - half;
      if (forward < 0 || room > reach || Math.abs(right) > side) return;
      blocked = true;
      target = Math.min(target, Math.max(0, (room - 2) * 0.9));
    };
    if (player.footing !== undefined && !v.beside(player.footing)) {
      // It is over a bridge, or under it.
    } else if (player.vehicle)
      check(player.position, player.vehicle.spec.length / 2, 2);
    else if (!player.airborne) check(player.position, 0.4, 1.6);
    if (this.obstacle) check(this.obstacle, 1.3, 1.9);
    d.bold -= dt;
    if (d.bold <= 0) {
      for (const other of this.vehicles)
        if (
          other !== v &&
          other !== player.vehicle &&
          gap(other.position, m.position) < 32 &&
          other.beside(v.ground)
        ) {
          const facing = Math.abs(angleDelta(m.heading, other.motion.heading));
          // Oncoming cars keep to their own lane, so only brake if truly ahead.
          check(
            other.position,
            other.spec.length / 2,
            facing > 2.4 ? 1.1 : 1.6,
          );
        }
      for (const w of this.walkers)
        if (v.beside(w.person.group.position.y)) check(w.position, 0.4, 1.3);
    }
    d.halted -= dt;
    // Still being pushed about by a blow.
    if (v.push[0] || v.push[1]) return;
    if (d.halted > 0) target = 0;
    d.stuck = blocked && !waiting && d.speed < 0.5 ? d.stuck + dt : 0;
    if (d.stuck > 5) {
      d.stuck = 0;
      d.bold = 2.5;
    }
    d.speed =
      target < d.speed
        ? Math.max(target, d.speed - 11 * dt)
        : Math.min(target, d.speed + 3.2 * dt);
    if (!this.advance(d, d.speed * dt)) return this.remove(d);
    const oneway = !this.graph.out[d.edge.to].some(
      (e) => e.to === d.edge.from && e.allowed,
    );
    const goal = lane(d.edge, d.t, oneway ? 0 : d.edge.width / 4);
    // The body trails its lane position, which rounds off the corners.
    const ease = 1 - Math.exp(-4.5 * dt);
    let dx = (goal[0] - m.position[0]) * ease,
      dz = (goal[1] - m.position[1]) * ease;
    let moved = Math.hypot(dx, dz);
    const most = (d.speed * 1.6 + 1.5) * dt;
    if (moved > most) {
      dx *= most / moved;
      dz *= most / moved;
      moved = most;
    }
    if (moved > 0.002) {
      const turn = angleDelta(m.heading, Math.atan2(dx, dz));
      m.heading += turn * Math.min(1, dt * (1 + d.speed) * 0.9);
      m.steer = THREE.MathUtils.clamp(-turn * 2, -1, 1);
    }
    m.position = [m.position[0] + dx, m.position[1] + dz];
    m.travel = m.heading;
    m.speed = d.speed;
    v.sync(dt);
  }
  /** People on foot wait for the train too, short of the barriers. */
  private heldAtRails({ edge, position }: Walker) {
    return this.gates.some((g) => {
      if (!g.closed) return false;
      const ahead =
        (g.at[0] - position[0]) * edge.dir[0] +
        (g.at[1] - position[1]) * edge.dir[1];
      return ahead > 4 && ahead < STOP + 1 && gap(g.at, position) < 12;
    });
  }
  private walk(w: Walker, dt: number, player: Threat) {
    if (
      gap(w.position, player.position) > 230 ||
      !this.advance(w, this.heldAtRails(w) ? 0 : w.pace * dt)
    ) {
      this.scene.remove(w.person.group);
      this.walkers.splice(this.walkers.indexOf(w), 1);
      return;
    }
    const feet = w.person.group.position.y;
    const middle = lane(w.edge, w.t, 0);
    // On a bridge, along the inside of its guardrail.
    const aside = bed(middle, feet) === deckAt(middle) ? -0.5 : 0.8;
    const goal = lane(w.edge, w.t, w.side * (w.edge.width / 2 + aside));
    if (w.fall) {
      const up = tumble(w.person, w.fall, w.position, dt, (p) =>
        this.nav.isFree(p, 0.3, false, feet),
      );
      w.dodge = [w.position[0] - goal[0], w.position[1] - goal[1]];
      if (up) {
        w.fall = null;
        say(w.person.group, pick(["Pota, che bòta!", "Ciame i carabinier!"]));
      }
      return;
    }
    const before = w.position;
    let dx = goal[0] + w.dodge[0] - before[0],
      dz = goal[1] + w.dodge[1] - before[1];
    const v = player.vehicle?.beside(feet) ? player.vehicle : null;
    let hurry = 3.2;
    if (v && Math.abs(player.speed) > 1) {
      const sign = Math.sign(player.speed);
      const speed = Math.abs(player.speed);
      // Too fast, and there is hardly time to jump aside.
      const fast = speed > 6;
      const [right, f] = v.local(before);
      const forward = f * sign - v.spec.length / 2;
      const half = v.spec.width / 2 + 1.1;
      if (
        forward > -v.spec.length &&
        forward < (fast ? speed * 0.2 : 3 + speed * 0.9) &&
        Math.abs(right) < half
      ) {
        const away = right >= 0 ? 1 : -1;
        const [hx, hz] = direction(v.motion.heading);
        const shift = (half + 1.2 - Math.abs(right)) * away;
        w.dodge = [
          w.dodge[0] - hz * shift * dt * 9,
          w.dodge[1] + hx * shift * dt * 9,
        ];
        dx = -hz * away * 4;
        dz = hx * away * 4;
        hurry = fast ? 2.4 : 9;
        if (w.shouted <= 0) {
          w.shouted = 5;
          say(w.person.group, pick(NEARLY_HIT));
        }
      }
    }
    if (
      !player.vehicle &&
      !player.airborne &&
      this.quiet < 0 &&
      w.shouted <= 0 &&
      gap(before, player.position) < 5
    ) {
      // One at a time, and never the same line twice in a row.
      this.quiet = 2.5;
      w.shouted = 14;
      const step = 1 + Math.floor(Math.random() * (GREETINGS.length - 1));
      this.lastGreeting = (this.lastGreeting + step) % GREETINGS.length;
      say(w.person.group, GREETINGS[this.lastGreeting], 3000);
    }
    w.shouted -= dt;
    const relax = Math.exp(-0.6 * dt);
    w.dodge = [w.dodge[0] * relax, w.dodge[1] * relax];
    const length = Math.hypot(dx, dz),
      step = Math.min(length, hurry * dt);
    if (length > 0.01)
      w.position = [
        before[0] + (dx / length) * step,
        before[1] + (dz / length) * step,
      ];
    if (v && Math.abs(player.speed) > 3 && v.distance(w.position) < 0.3) {
      const [hx, hz] = direction(v.motion.heading);
      return this.knock(w, [hx * player.speed * 0.8, hz * player.speed * 0.8]);
    }
    // Anyone else touching a car is placed beside it.
    for (const other of this.vehicles) {
      if (
        Math.abs(other.position[0] - w.position[0]) > 4 ||
        Math.abs(other.position[1] - w.position[1]) > 4 ||
        !other.beside(feet) ||
        other.distance(w.position) > 0.25
      )
        continue;
      const [right, forward] = other.local(w.position);
      w.position = other.world(
        (right >= 0 ? 1 : -1) * (other.spec.width / 2 + 0.26),
        forward,
      );
    }
    const mx = w.position[0] - before[0],
      mz = w.position[1] - before[1];
    if (Math.hypot(mx, mz) > 0.003)
      w.heading +=
        angleDelta(w.heading, Math.atan2(mx, mz)) * Math.min(1, dt * 9);
    w.person.group.position.set(
      w.position[0],
      elevation(w.position, feet),
      w.position[1],
    );
    w.person.group.rotation.y = w.heading;
    w.person.animate(dt, dt ? Math.min(7, Math.hypot(mx, mz) / dt) : 0);
  }
}
