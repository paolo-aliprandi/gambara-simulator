import * as THREE from "three";
import { say } from "./actors";
import { angleDelta, bodyPoints, direction, drive } from "./driving";
import type { Point } from "./geo";
import type { Navigation } from "./navigation";
import type { RoadGraph } from "./roads";
import { RANGE } from "./mortars";
import { STATION, type Threat, type Traffic } from "./traffic";
import { PATROL, Vehicle } from "./vehicles";

const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const clamp = THREE.MathUtils.clamp;
/** Trouble put up with before anybody is sent. */
const PATIENCE = 3;
export const MAX_STARS = 5;
type Unit = {
  vehicle: Vehicle;
  light: THREE.Mesh;
  path: Point[];
  replan: number;
  stuck: number;
  reverse: number;
  /** Squeezing past traffic that will not move. */
  bold: number;
  /** Closest it has been to the player, and for how long it got no nearer. */
  best: number;
  lost: number;
};
/** Flat out, in metres per second. */
const PURSUIT = 23;
const beacon = new THREE.BoxGeometry(1.1, 0.16, 0.26);

/** Carabinieri who come after the player when things get out of hand. */
export class Police {
  readonly units: Unit[] = [];
  private heat = 0;
  private calm = 0;
  private spawnClock = 0;
  private holding = 0;
  private time = 0;
  private siren = 0;
  /** Between one blow to the player and the next. */
  private mercy = 0;
  /** Told when a car runs into the player, on foot or on the bicycle. */
  onHit: (velocity: Point) => void = () => {};
  /** Told when a car rams the player's, at p and at some speed. */
  onRam: (p: Point, speed: number) => void = () => {};
  constructor(
    private traffic: Traffic,
    private graph: RoadGraph,
    private nav: Navigation,
    private wail: (high: boolean, volume: number) => void,
  ) {}
  get stars() {
    return this.heat < PATIENCE
      ? 0
      : Math.min(MAX_STARS, 1 + Math.floor((this.heat - PATIENCE) / 4));
  }
  crime(weight: number) {
    this.heat = Math.min(PATIENCE + 4 * MAX_STARS, this.heat + weight);
    this.calm = 0;
  }
  /** Lets the player go, whatever they did. */
  forgive() {
    this.heat = this.holding = 0;
    this.recall();
  }
  recall() {
    for (const u of [...this.units]) this.dismiss(u);
  }
  /** The player has stolen one of the cars. */
  lose(vehicle: Vehicle) {
    const u = this.units.find((u) => u.vehicle === vehicle);
    if (!u) return;
    u.light.visible = false;
    this.units.splice(this.units.indexOf(u), 1);
  }
  private dismiss(u: Unit) {
    this.units.splice(this.units.indexOf(u), 1);
    this.traffic.discard(u.vehicle);
  }
  /** True when the player has just been arrested. */
  update(dt: number, player: Threat): boolean {
    this.time += dt;
    this.calm += dt;
    this.mercy -= dt;
    // Nobody gets away while the mortars have the helicopter in sight.
    if (player.airborne && gap(player.position, STATION) < RANGE)
      this.calm = Math.min(this.calm, 8);
    const closest = Math.min(
      Infinity,
      ...this.units.map((u) => gap(u.vehicle.position, player.position)),
    );
    if (this.calm > 12 && closest > 60)
      this.heat = Math.max(0, this.heat - dt * 0.4);
    this.spawnClock -= dt;
    if (
      this.units.length < Math.min(5, this.stars && this.stars + 1) &&
      this.spawnClock < 0
    ) {
      this.spawnClock = 1.8;
      this.send(player.position);
    }
    for (const u of [...this.units]) this.chase(u, dt, player);
    this.siren -= dt;
    if (this.stars && this.units.length && this.siren < 0) {
      this.siren = 0.6;
      this.wail(
        Math.floor(this.time / 0.6) % 2 === 0,
        0.09 * clamp(1.1 - closest / 160, 0, 1),
      );
    }
    const still = Math.abs(player.speed) < 2;
    const caught =
      this.stars > 0 &&
      !player.airborne &&
      (closest < 4.5 ? still || !player.vehicle : closest < 9 && still);
    this.holding = caught ? this.holding + dt : 0;
    return this.holding > 2.2;
  }
  private send(p: Point) {
    const edges = this.graph.edges.filter((e) => {
      if (!e.traffic || e.length < 8) return false;
      const d = gap([(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2], p);
      return d > 75 && d < 170;
    });
    for (let tries = 0; tries < 12 && edges.length; tries++) {
      const e = edges[Math.floor(Math.random() * edges.length)];
      const spot: Point = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
      // Facing the way they have to go.
      const ahead = this.graph.route(spot, p)[2];
      if (!ahead) continue;
      const way = Math.sign(
        (ahead[0] - spot[0]) * e.dir[0] + (ahead[1] - spot[1]) * e.dir[1] || 1,
      );
      const vehicle = this.traffic.park(
        "berlina",
        PATROL,
        spot,
        Math.atan2(e.dir[0] * way, e.dir[1] * way),
        true,
      );
      if (!vehicle) continue;
      const light = new THREE.Mesh(
        beacon,
        new THREE.MeshBasicMaterial({ color: "#2f6bff" }),
      );
      light.position.y = 1.56;
      vehicle.group.add(light);
      this.units.push({
        vehicle,
        light,
        path: [],
        replan: 0,
        stuck: 0,
        reverse: 0,
        bold: 0,
        best: Infinity,
        lost: 0,
      });
      return;
    }
  }
  private chase(u: Unit, dt: number, player: Threat) {
    const v = u.vehicle,
      m = v.motion;
    const away = gap(m.position, player.position);
    if (v.wrecked || v.sinking !== null) {
      u.light.visible = false;
      this.units.splice(this.units.indexOf(u), 1);
      return;
    }
    if (away < u.best - 3) {
      u.best = away;
      u.lost = 0;
    } else u.lost += dt;
    // Another patrol is sent in place of one that cannot get through.
    if (away > 320 || (!this.stars && away > 70) || (u.lost > 15 && away > 20))
      return this.dismiss(u);
    (u.light.material as THREE.MeshBasicMaterial).color.set(
      this.stars && Math.floor(this.time * 7) % 2 ? "#9cc4ff" : "#1238b8",
    );
    u.replan -= dt;
    if (u.replan < 0) {
      u.replan = 1.2 + Math.random() * 0.4;
      u.path = this.graph.route(m.position, player.position).slice(2);
      if (this.stars && away < 25 && Math.random() < 0.25)
        say(v.group, "Alt! Carabinieri!");
    }
    while (u.path.length > 1 && gap(u.path[0], m.position) < 5) u.path.shift();
    const goal = away < 22 || !u.path.length ? player.position : u.path[0];
    // Straight at whoever is still standing.
    const charge =
      this.stars > 0 && !player.vehicle && !player.airborne && !player.down;
    const ram =
      this.stars > 0 && !!player.vehicle && Math.abs(player.speed) > 3;
    const turn = angleDelta(
      m.heading,
      Math.atan2(goal[0] - m.position[0], goal[1] - m.position[1]),
    );
    let speed = this.stars ? PURSUIT * Math.max(0.22, 1 - Math.abs(turn)) : 0;
    const next = u.path.length > 1 ? gap(u.path[0], m.position) : Infinity;
    speed = Math.min(speed, 7 + next * 0.5);
    if (ram && away < 24) speed = Math.min(speed, Math.abs(player.speed) + 5);
    else if (!charge && away < 24)
      speed = Math.min(
        speed,
        Math.max(0, (away - 5.5) * 0.9) + Math.abs(player.speed) * 0.8,
      );
    u.reverse -= dt;
    u.bold -= dt;
    const back = u.reverse > 0;
    const others = this.traffic.vehicles.filter(
      (o) =>
        o !== v &&
        (u.bold < 0 || o === player.vehicle) &&
        gap(o.position, m.position) < 12 &&
        !o.hits(m.position, m.heading, v.spec.length),
    );
    const was = m.speed;
    const impact = drive(
      m,
      v.spec,
      {
        throttle: back
          ? -1
          : m.speed < speed
            ? 1
            : m.speed > speed + 1
              ? -1
              : 0,
        steer: clamp(-turn * 2.2, -1, 1) * (back ? -1 : 1),
        handbrake: speed === 0 && !back,
      },
      true,
      dt,
      (p, h) =>
        bodyPoints(p, h, v.spec.length).every((q) =>
          this.nav.isFree(q, v.spec.width / 2),
        ) && !others.some((o) => o.hits(p, h, v.spec.length)),
    );
    if (this.mercy < 0) {
      const [dx, dz] = direction(m.heading);
      if (
        charge &&
        Math.abs(m.speed) > 3 &&
        v.distance(player.position) < 0.4
      ) {
        this.mercy = 2;
        this.onHit([dx * m.speed * 0.6, dz * m.speed * 0.6]);
        m.speed *= 0.25;
      } else if (
        ram &&
        impact > 2 &&
        player.vehicle!.distance(v.world(0, v.spec.length / 2)) < 1.2
      ) {
        this.mercy = 1;
        this.onRam(v.world(0, v.spec.length / 2), was);
      }
    }
    if (back || speed < 1.5 || Math.abs(m.speed) > 0.8) u.stuck = 0;
    else if ((u.stuck += dt) > 1) {
      u.stuck = 0;
      u.reverse = 1.1;
      u.bold = 4;
    }
    v.sync(dt);
  }
}
