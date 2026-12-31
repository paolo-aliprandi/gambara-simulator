import * as THREE from "three";
import { say } from "./actors";
import { Chopper } from "./chopper";
import { angleDelta, bodyPoints, direction, drive } from "./driving";
import type { Point } from "./geo";
import { inBase } from "./ghedi-airbase-plan";
import type { Navigation } from "./navigation";
import type { RoadGraph } from "./roads";
import { RANGE, ROCKET } from "./mortars";
import { elevation } from "./terrain";
import { STATION, type Threat, type Traffic } from "./traffic";
import { BULLET, clearShot } from "./gunfire";
import { CREW, Squad } from "./swat";
import { ARMY, PATROL, SWAT, Vehicle } from "./vehicles";

const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const clamp = THREE.MathUtils.clamp;
/** Trouble put up with before anybody is sent. */
const PATIENCE = 3;
export const MAX_STARS = 5;
/** The blue star comes on past all the others, and goes out well below. */
const BLUE = PATIENCE + 4 * MAX_STARS,
  RELIEF = BLUE - 4;
/** Stars from which they shoot, and how far they and the special forces do. */
const ARMED = 2,
  AIM = 45,
  AIM_SWAT = 65,
  AIM_ROCKET = 170;
/** How close the vans stop below a helicopter, and how far they let it go. */
const BELOW = 120,
  BEYOND = 180;
/** Stars that call for their helicopter, and where it is based. */
const AIRBORNE = 3,
  BARRACKS: Point = [9478, 3597];
/** Up in a helicopter, and well off the ground. */
const flies = ({ airborne, aim, position }: Threat) =>
  !!airborne && !!aim && aim.y - elevation(position) > 5;
const PATROLS = [0, 2, 4, 5, 6, 6],
  VANS = 3;
/** Jeeps the military send at each star, four soldiers in each. */
const JEEPS = [0, 2, 3, 4, 4, 4];
/** How far away jeeps start from, inside the base. */
const JEEP_NEAR = 100,
  JEEP_FAR = 230;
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
  swat: boolean;
  /** Special forces still on board. */
  crew: number;
  /** Before the next burst, and what is left of this one. */
  trigger: number;
  rounds: number;
};
/** Flat out, in metres per second. */
const PURSUIT = 27;
const beacon = new THREE.BoxGeometry(1.1, 0.16, 0.26);

/**
 * Whoever comes after the player when things get out of hand: carabinieri, or
 * the military inside the fence of the air base.
 */
export class Police {
  readonly units: Unit[] = [];
  readonly squad: Squad;
  readonly chopper: Chopper;
  /** Where they have a helicopter to send. */
  airspace: (p: Point) => boolean = () => false;
  /** The blue star: the special forces are after the player. */
  blue = false;
  private heat = 0;
  private calm = 0;
  private spawnClock = 0;
  private holding = 0;
  private time = 0;
  private siren = 0;
  /** Between one blow to the player and the next. */
  private mercy = 0;
  /** Where the player was, and how fast that changes. */
  private seen: THREE.Vector3 | null = null;
  private drift = new THREE.Vector3();
  /** Told when a car runs into the player, on foot or on the bicycle. */
  onHit: (velocity: Point) => void = () => {};
  /** Told when a car rams the player's, at p and at some speed. */
  onRam: (p: Point, speed: number) => void = () => {};
  /** Told about every round fired at the player. */
  onShot: (from: THREE.Vector3, way: THREE.Vector3) => void = () => {};
  /** Told about every bazooka fired at the helicopter. */
  onRocket: (from: THREE.Vector3, way: THREE.Vector3) => void = () => {};
  constructor(
    private traffic: Traffic,
    private graph: RoadGraph,
    private nav: Navigation,
    private wail: (high: boolean, volume: number) => void,
    readonly army = false,
  ) {
    this.squad = new Squad(traffic, graph, nav, army);
    this.chopper = new Chopper(traffic.scene, nav);
    this.squad.onKnock = () => this.crime(1);
  }
  get stars() {
    return this.heat < PATIENCE
      ? 0
      : Math.min(MAX_STARS, 1 + Math.floor((this.heat - PATIENCE) / 4));
  }
  crime(weight: number) {
    this.heat = Math.min(this.army ? BLUE - 1 : BLUE + 4, this.heat + weight);
    if (this.heat >= (this.army ? PATIENCE : BLUE)) this.blue = true;
    this.calm = 0;
  }
  /** Takes over the chase at the fence of the air base. */
  inherit(other: Police) {
    this.crime(Math.max(0, other.heat - this.heat));
    other.heat = other.holding = 0;
    other.blue = false;
  }
  /** Lets the player go, whatever they did. */
  forgive() {
    this.heat = this.holding = 0;
    this.blue = false;
    this.recall();
  }
  recall() {
    for (const u of [...this.units]) this.dismiss(u);
    this.squad.clear();
    this.chopper.clear();
    this.seen = null;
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
    const lurking = this.squad.troopers.some(
      (t) => gap(t.position, player.position) < 60,
    );
    if (this.calm > (this.blue ? 20 : 12) && closest > 60 && !lurking)
      this.heat = Math.max(0, this.heat - dt * 0.4);
    if (this.heat < (this.army ? PATIENCE : RELIEF)) this.blue = false;
    this.track(dt, player);
    this.spawnClock -= dt;
    const vans = this.units.filter((u) => u.swat).length;
    const swat = this.blue && vans < (this.army ? JEEPS[this.stars] : VANS);
    if (
      this.spawnClock < 0 &&
      (swat || (!this.army && this.units.length - vans < PATROLS[this.stars]))
    ) {
      this.spawnClock = 1.3;
      this.send(player, swat);
    }
    for (const u of [...this.units]) this.chase(u, dt, player);
    this.deploy(dt, player);
    this.patrolSky(dt, player);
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
    const seized =
      this.stars > 0 &&
      !player.airborne &&
      (still || !player.vehicle) &&
      this.squad.troopers.some(
        (t) =>
          !t.fall &&
          (player.vehicle?.distance(t.position) ??
            gap(t.position, player.position)) < 1.8,
      );
    this.holding = caught || seized ? this.holding + dt : 0;
    return this.holding > (seized ? 1.4 : 2.2);
  }
  private track(dt: number, { aim }: Threat) {
    if (aim && this.seen && dt)
      this.drift.lerp(
        aim.clone().sub(this.seen).divideScalar(dt),
        1 - Math.exp(-5 * dt),
      );
    else if (!aim) this.drift.set(0, 0, 0);
    this.seen = aim?.clone() ?? null;
  }
  /** Pulls the trigger when it is time and the player is in sight. */
  fire(
    gun: { trigger: number; rounds: number },
    from: THREE.Vector3,
    dt: number,
    { aim, down }: Threat,
    swat: boolean,
  ) {
    gun.trigger -= dt;
    // Whoever gives up is not shot at.
    if (gun.trigger > 0 || !aim || down || this.holding) return;
    if (this.stars < (this.army ? 1 : ARMED)) return;
    const away = from.distanceTo(aim);
    if (away > (swat ? AIM_SWAT : AIM) || !clearShot(this.nav, from, aim)) {
      gun.rounds = 0;
      gun.trigger = 0.4;
      return;
    }
    if (!gun.rounds) gun.rounds = swat ? 4 : 2;
    gun.rounds--;
    gun.trigger = gun.rounds
      ? swat
        ? 0.11
        : 0.24
      : (swat ? 1.5 : 2.9 - this.stars * 0.3) * (0.8 + Math.random() * 0.5);
    const error = swat ? 0.05 : 0.07;
    const way = aim
      .clone()
      .addScaledVector(this.drift, (away / BULLET) * (swat ? 0.9 : 0.6))
      .sub(from)
      .normalize();
    way.x += (Math.random() - 0.5) * error;
    way.y += (Math.random() - 0.5) * error * 0.6;
    way.z += (Math.random() - 0.5) * error;
    this.onShot(from, way.normalize());
  }
  /** Fires a bazooka where the helicopter will be if it keeps going. */
  private launch(
    gun: { trigger: number },
    from: THREE.Vector3,
    dt: number,
    { aim }: Threat,
  ) {
    gun.trigger -= dt;
    if (gun.trigger > 0 || !aim) return;
    const away = from.distanceTo(aim);
    if (away > AIM_ROCKET || !clearShot(this.nav, from, aim)) {
      gun.trigger = 0.4;
      return;
    }
    gun.trigger = 2.6 + Math.random() * 1.2;
    const way = aim
      .clone()
      .addScaledVector(this.drift, away / ROCKET)
      .sub(from)
      .normalize();
    way.x += (Math.random() - 0.5) * 0.04;
    way.y += (Math.random() - 0.5) * 0.04;
    way.z += (Math.random() - 0.5) * 0.04;
    this.onRocket(from, way.normalize());
  }
  /** Their helicopter, which does not leave its airspace. */
  private patrolSky(dt: number, player: Threat) {
    const { chopper } = this;
    const wanted = this.stars >= AIRBORNE && this.airspace(player.position);
    if (wanted && !chopper.active) chopper.call(player.position, BARRACKS);
    if (!chopper.active) return;
    chopper.update(dt, player, !wanted);
    if (wanted && chopper.active)
      this.fire(chopper, chopper.muzzle, dt, player, true);
  }
  /** Lets the special forces out of the vans, and back in once left behind. */
  private deploy(dt: number, player: Threat) {
    const { squad } = this;
    const flying = flies(player);
    for (const u of this.units) {
      if (!u.swat || !u.crew || !this.blue) continue;
      if (player.airborne && !flying) continue;
      if (
        gap(u.vehicle.position, player.position) < (flying ? BELOW : 26) &&
        Math.abs(u.vehicle.motion.speed) < 7 &&
        (flying || Math.abs(player.speed) < 8)
      ) {
        u.crew = 0;
        squad.drop(u.vehicle, flying);
      }
    }
    const muzzle = (p: Point) =>
      new THREE.Vector3(p[0], elevation(p) + 1.35, p[1]);
    for (const t of [...squad.troopers]) {
      const away = gap(t.position, player.position);
      if (away < (!this.blue ? 40 : flying ? BEYOND : 75)) continue;
      squad.dismiss(t);
      const u = this.units.find((u) => u.vehicle === t.van);
      if (u && !squad.troopers.some((o) => o.van === t.van)) u.crew = CREW;
    }
    squad.update(
      dt,
      player,
      (t) =>
        !!player.aim && clearShot(this.nav, muzzle(t.position), player.aim),
    );
    for (const t of squad.troopers)
      if (t.fall) continue;
      else if (t.bazooka && flying)
        this.launch(
          t,
          muzzle(t.position).setY(muzzle(t.position).y + 0.5),
          dt,
          player,
        );
      else this.fire(t, muzzle(t.position), dt, player, true);
  }
  /** An explosion at p. */
  blast(p: Point) {
    this.squad.blast(p);
  }
  private send(player: Threat, swat: boolean) {
    const p = player.position;
    // In the way of whoever is racing off, while they are in sight.
    const cut =
      player.vehicle &&
      this.stars > 2 &&
      this.calm < 12 &&
      Math.abs(player.speed) > 8 &&
      Math.random() < 0.6
        ? direction(player.vehicle.motion.travel)
        : null;
    const [near, far] = this.army ? [JEEP_NEAR, JEEP_FAR] : [75, 170];
    const edges = this.graph.edges.filter((e) => {
      if (!(this.army ? e.allowed : e.traffic) || e.length < 8) return false;
      const x = (e.a[0] + e.b[0]) / 2 - p[0],
        z = (e.a[1] + e.b[1]) / 2 - p[1];
      const d = Math.hypot(x, z);
      return (
        d > near &&
        d < far &&
        (!cut || (x * cut[0] + z * cut[1]) / d > 0.6) &&
        (!this.army || (inBase(e.a) && inBase(e.b)))
      );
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
        this.army ? "jeep" : swat ? "furgone" : "berlina",
        this.army ? ARMY : swat ? SWAT : PATROL,
        spot,
        Math.atan2(e.dir[0] * way, e.dir[1] * way),
        true,
      );
      if (!vehicle) continue;
      const light = new THREE.Mesh(
        beacon,
        new THREE.MeshBasicMaterial({ color: "#2f6bff" }),
      );
      light.position.set(0, swat ? 2.36 : 1.56, swat ? 0.5 : 0);
      if (this.army) light.position.set(0, 1.98, -0.5);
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
        swat,
        crew: swat ? CREW : 0,
        trigger: 1,
        rounds: 0,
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
    const below =
      u.swat && flies(player) && away < (u.crew ? BELOW - 20 : BEYOND);
    if (below) u.lost = 0;
    if (
      away > (this.army ? 520 : 320) ||
      ((u.swat ? !this.blue : !this.stars) && away > 70) ||
      (u.lost > 15 && away > 20)
    )
      return this.dismiss(u);
    (u.light.material as THREE.MeshBasicMaterial).color.set(
      this.stars && Math.floor(this.time * 7) % 2 ? "#9cc4ff" : "#1238b8",
    );
    u.replan -= dt;
    if (u.replan < 0) {
      u.replan = 1.2 + Math.random() * 0.4;
      u.path = this.graph.route(m.position, player.position).slice(2);
      if (this.stars && away < 25 && Math.random() < 0.25)
        say(
          v.group,
          this.army
            ? "Alt! Zona militare!"
            : u.swat
              ? "Fermo! GIS!"
              : "Alt! Carabinieri!",
        );
    }
    const [mx, mz] = v.position;
    this.fire(
      u,
      new THREE.Vector3(mx, v.group.position.y + (u.swat ? 2 : 1.5), mz),
      dt,
      player,
      u.swat,
    );
    while (u.path.length > 1 && gap(u.path[0], m.position) < 5) u.path.shift();
    const goal = away < 22 || !u.path.length ? player.position : u.path[0];
    // Straight at whoever is still standing.
    const charge =
      this.stars > 0 &&
      !u.swat &&
      !player.vehicle &&
      !player.airborne &&
      !player.down;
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
        Math.max(0, (away - (u.swat ? 11 : 5.5)) * 0.9) +
          Math.abs(player.speed) * 0.8,
      );
    if (below) speed = 0;
    u.reverse -= dt;
    u.bold -= dt;
    const back = u.reverse > 0;
    const others = this.traffic.vehicles.filter(
      (o) =>
        o !== v &&
        o.beside(v.ground) &&
        (u.bold < 0 || o === player.vehicle) &&
        gap(o.position, m.position) < 12 &&
        !o.hits(m.position, m.heading, v.spec.length),
    );
    const was = m.speed;
    const impact = drive(
      m,
      u.swat ? { ...v.spec, maxSpeed: 42, acceleration: 9 } : v.spec,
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
          this.nav.isFree(q, v.spec.width / 2, false, v.ground),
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
