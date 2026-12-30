import * as THREE from "three";
import type { Layers } from "./buildings";
import { CROSSINGS, GHEDI_TRACK, paced, railHeight, TRACK } from "./earthworks";
import { nearestOnLine, type Point } from "./geo";
import { MeshBuilder } from "./mesh";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import { gatePosts } from "./railway";
import { elevation } from "./terrain";
import { ASOLA, type Departure } from "./timetable";

const CAR = 22,
  COUPLING = 0.6,
  HALF_WIDTH = 1.42,
  LENGTH = CAR * 2 + COUPLING;
const CRUISE = 28,
  ACCELERATION = 0.9,
  BRAKING = 0.8,
  DWELL = 25,
  /** The longest it waits for its time. */
  HELD = 240;
type Station = { name: string; stop: string; at: Point };
/** Where the trains stop, from north to south, with their code in the timetable. */
const SOUTH: Station[] = [
  { name: "Remedello Sopra", stop: "S01845", at: [6724.5, -2588] },
  { name: "Remedello Sotto", stop: "S01846", at: [7445.1, -247.2] },
  { name: "Asola", stop: ASOLA, at: [8537.2, 3888] },
];
const GHEDI: Station[] = [
  { name: "Ghedi", stop: "S01841", at: [-1012.5, -17169.1] },
];
export const STATIONS = [...SOUTH, ...GHEDI];
/** Between the two stretches of the railway. */
const MIDWAY = -8000;
/** How far from the player a train sets off, and how far it is followed. */
const START = 1100,
  LOST = 1400;
/** The railway only runs with someone this close to see it. */
const NEAR = 900;
const PAUSE = 50;
/** Seconds before a train of the timetable in which no other sets off. */
const CLEAR = 150;
/** Seconds of warning before the train, and before the barriers move. */
const WARNING = 22,
  LAMPS_FIRST = 4,
  LOWERING = 7;

const span = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Distance along a track of its point closest to p. */
function along(track: Point[], p: Point): number {
  let best = Infinity,
    at = 0,
    s = 0;
  for (let i = 1; i < track.length; i++) {
    const [a, b] = [track[i - 1], track[i]];
    const { point, distance } = nearestOnLine(p, [a, b]);
    if (distance < best) {
      best = distance;
      at = s + span(a, point);
    }
    s += span(a, b);
  }
  return at;
}
/** A stretch of railway, on which one train at a time runs. */
function lineOf(track: Point[], stations: Station[]) {
  const course = paced(track, 20).map(({ p, s }) => ({
    p,
    s,
    y: railHeight(p) + 0.19,
  }));
  const platforms = stations.map(({ at }) => along(track, at));
  return {
    track,
    stations,
    platforms,
    course,
    total: course[course.length - 1].s,
    /** Index of the station closest along the track. */
    closest: (s: number) =>
      platforms.reduce(
        (best, p, i) =>
          Math.abs(p - s) < Math.abs(platforms[best] - s) ? i : best,
        0,
      ),
  };
}
type Line = ReturnType<typeof lineOf>;
/** The station whose trains are told to whoever stands at p. */
export const stationNear = (p: Point) =>
  STATIONS.reduce((a, b) => (span(b.at, p) < span(a.at, p) ? b : a));

type Run = {
  /** Where the front is, along the track. */
  s: number;
  dir: 1 | -1;
  speed: number;
  /** Still to be spent at the station. */
  wait: number;
  /** Index of the station where it stands, or stops next. */
  next: number;
  /** Where the stations are, along the track. */
  platforms: number[];
  /** The one of the timetable it stands for. */
  departure?: Departure;
};
type Service = {
  run: Run | null;
  /** Seconds before the next one may set off. */
  pause: number;
  next: 1 | -1;
};
const standing = (r: Run) => r.speed === 0;
/** How far a train still has to go to stop at a station. */
const toStop = (platform: number, s: number, dir: 1 | -1) =>
  (platform - s) * dir + LENGTH / 2;
function setOff(
  { platforms }: Line,
  s: number,
  dir: 1 | -1,
  departure?: Departure,
): Run {
  let next = dir > 0 ? 0 : platforms.length - 1;
  while (toStop(platforms[next], s, dir) < 0) next += dir;
  return { s, dir, speed: CRUISE, wait: DWELL, next, platforms, departure };
}
function step(r: Run, dt: number) {
  let left = toStop(r.platforms[r.next], r.s, r.dir);
  if (r.next in r.platforms && left < 0.3) {
    r.speed = 0;
    r.wait -= dt;
    if (r.wait > 0) return;
    r.next += r.dir;
    r.wait = DWELL;
    left = toStop(r.platforms[r.next], r.s, r.dir);
  }
  const calling = r.next in r.platforms;
  const target = calling
    ? Math.min(CRUISE, Math.sqrt(2 * BRAKING * left) + 0.3)
    : CRUISE;
  r.speed = Math.min(target, r.speed + ACCELERATION * dt);
  r.s += r.dir * r.speed * dt;
}

type Gate = {
  line: Line;
  at: Point;
  s: number;
  gated: boolean;
  closed: boolean;
  /** Seconds since the lamps came on. */
  since: number;
  /** From 0, raised, to 1. */
  lowered: number;
  arms: THREE.Object3D[];
  /** Where the arms lie when lowered. */
  bars: [Point, Point][];
  lamps: THREE.MeshBasicMaterial[];
  group: THREE.Group;
};

const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
const meshOf = (
  draw: (layers: Layers) => void,
  material: THREE.Material = paint,
) => {
  const mesh = new MeshBuilder();
  draw({ plain: mesh } as Layers);
  return new THREE.Mesh(mesh.build(), material);
};

const WHITE = "#eef0ee",
  GREEN = "#1f8a4c",
  LIME = "#8cc63f",
  GLASS = "#22303a",
  DARK = "#3a3d40";
/** A coach with its cab towards +z, standing on the rails at y = 0. */
function coach(layers: Layers) {
  const m = new Prop(layers, [0, 0], 0),
    side = new Prop(layers, [0, 0], Math.PI / 2);
  const w = HALF_WIDTH,
    end = CAR / 2;
  // Seen from the side: the front slopes back above the bumper.
  const profile = (outline: [number, number][], x: number, color: string) =>
    side.slab(
      outline.map(([z, y]): [number, number] => [-z, y]).reverse(),
      -x,
      x,
      color,
    );
  profile(
    [
      [-end, 0.75],
      [end - 0.1, 0.75],
      [end, 1.5],
      [end - 0.35, 2.15],
      [end - 1.5, 3.55],
      [-end, 3.55],
    ],
    w,
    WHITE,
  );
  profile(
    [
      [-end, 3.55],
      [end - 1.5, 3.55],
      [end - 2.1, 3.85],
      [-end, 3.85],
    ],
    w - 0.25,
    "#b9bdbb",
  );
  profile(
    [
      [-end, 0.72],
      [end - 0.08, 0.72],
      [end + 0.02, 1.35],
      [-end, 1.35],
    ],
    w + 0.02,
    GREEN,
  );
  profile(
    [
      [end - 0.36, 2.2],
      [end - 0.31, 2.2],
      [end - 1.38, 3.5],
      [end - 1.46, 3.5],
    ],
    w - 0.15,
    GLASS,
  );
  profile(
    [
      [end - 2.4, 2],
      [end - 0.75, 2],
      [end - 1.6, 3.05],
      [end - 2.4, 3.05],
    ],
    w + 0.03,
    GLASS,
  );
  for (const x of [-1, 1]) {
    m.box(x * w, 1.4, -1.1, 0.05, 0.14, CAR - 2.4, LIME);
    for (let z = -end + 1.3; z < end - 3.4; z += 1.9)
      m.box(x * w, 1.95, z, 0.06, 1.05, 1.6, GLASS);
    for (const z of [-5.2, 4.6]) {
      m.box(x * w, 0.85, z, 0.1, 2.45, 1.5, GREEN);
      for (const k of [-0.36, 0.36])
        m.box(x * w, 1.75, z + k, 0.13, 1.25, 0.46, GLASS);
    }
    m.box(x * 0.85, 0.75, end - 0.05, 0.42, 0.3, 0.5, DARK);
  }
  m.box(0, 0.35, 0, w * 1.7, 0.4, CAR * 0.4, DARK);
  m.box(0, 3.85, -4, 1.7, 0.28, 5, "#9da2a0");
  for (const z of [-7.6, 7.2]) {
    m.box(0, 0.4, z, 2.1, 0.3, 3, DARK);
    for (const k of [-1.05, 1.05])
      for (const x of [-0.76, 0.76])
        m.bar(
          [x - 0.06, 0.42, z + k],
          [x + 0.06, 0.42, z + k],
          0.42,
          0.42,
          "#55524e",
          12,
        );
  }
  // Half of the gangway to the other coach.
  m.box(0, 1, -end - COUPLING / 4, 1.5, 2.4, COUPLING / 2 + 0.02, "#2c2e30");
}

/** Height of the eyes of who sits in the coach, above the rails. */
const EYES = 2.35;
/** What is seen from a seat: the coach again, with holes for windows. */
function cabin(layers: Layers) {
  const m = new Prop(layers, [0, 0], 0);
  const w = HALF_WIDTH - 0.06,
    end = CAR / 2 - 2.6;
  const [from, to] = [-CAR / 2 + 0.1, end],
    length = to - from,
    middle = (from + to) / 2;
  m.box(0, 0.95, middle, w * 2, 0.08, length, "#6b7075");
  m.slab(
    [
      [-w, 3.45],
      [w, 3.45],
      [w, 3.53],
      [-w, 3.53],
    ],
    from,
    to,
    "#f0f1ee",
  );
  for (const z of [from, to]) {
    m.box(0, 1, z, w * 2, 2.5, 0.08, "#dfe3e0");
    m.box(0, 1.03, z, 0.8, 2, 0.12, GREEN);
  }
  for (const x of [-1, 1]) {
    m.box(x * w, 1, middle, 0.06, 0.95, length, "#dfe3e0");
    m.box(x * w, 3, middle, 0.06, 0.5, length, "#dfe3e0");
    m.box(x * (w - 0.03), 1.92, middle, 0.1, 0.05, length, "#9aa19e");
    m.box(x * 0.95, 3.05, middle, 0.5, 0.04, length, "#aab0ad");
    for (let z = -CAR / 2 + 0.35; z < end; z += 1.9)
      m.box(x * w, 1.95, z, 0.06, 1.05, 0.3, "#dfe3e0");
    for (let z = -CAR / 2 + 0.35; z < end; z += 1.9) {
      m.box(x * 0.85, 1.03, z + 0.42, 0.9, 0.42, 0.5, "#2f6f9f");
      m.box(x * 0.85, 1.45, z + 0.16, 0.9, 0.85, 0.12, "#2f6f9f");
      m.box(x * 0.85, 2.1, z + 0.16, 0.84, 0.22, 0.16, "#eef0ee");
    }
  }
}

/** The trains through Remedello and Asola or through Ghedi, and the crossings that close for them. */
export class Railway {
  /** Trains that leave the stations at their real time. */
  timetable: Departure[] = [];
  private local = { of: this.timetable, stop: "", calls: this.timetable };
  private service: Service = { run: null, pause: 12, next: 1 };
  readonly gates: Gate[];
  /** Told about every signal of the train and every stroke of a bell. */
  onHorn: (p: Point) => void = () => {};
  onBell: (p: Point) => void = () => {};
  private readonly lines = [lineOf(TRACK, SOUTH), lineOf(GHEDI_TRACK, GHEDI)];
  /** The one closer to the player. */
  private line = this.lines[0];
  private readonly coaches: THREE.Group[];
  private readonly cabin = meshOf(cabin);
  /** Middle and direction of each coach on the rails. */
  private places: { p: Point; dir: Point }[] = [];
  private approaches = {
    near: NaN,
    seconds: new Map<number, number>(),
  };
  private bell = 0;
  private hush = 0;
  private hit = new Set<object>();

  constructor(scene: THREE.Scene, nav: Navigation) {
    this.coaches = ["#fff6d8", "#d8271c"].map((color) => {
      const group = new THREE.Group();
      group.add(
        meshOf(coach),
        meshOf((layers) => {
          const m = new Prop(layers, [0, 0], 0);
          for (const x of [-0.95, 0.95])
            m.box(x, 1.6, CAR / 2 - 0.16, 0.4, 0.2, 0.2, "#ffffff");
        }, new THREE.MeshBasicMaterial({ color })),
      );
      group.visible = false;
      scene.add(group);
      return group;
    });
    this.cabin.visible = false;
    this.coaches[0].add(this.cabin);
    const posts = gatePosts(nav);
    this.gates = CROSSINGS.map((c) => {
      const group = new THREE.Group();
      const lamps = [0, 1].map(
        () => new THREE.MeshBasicMaterial({ color: "#3a1f1d" }),
      );
      const arms: THREE.Object3D[] = [];
      const bars: [Point, Point][] = [];
      for (const { base, post, heading } of posts.filter(
        (g) => g.crossing === c,
      )) {
        const reach = c.road / 2 + 1.1;
        const stand = new THREE.Group(),
          arm = new THREE.Group();
        stand.position.set(base[0], elevation(base) + 1, base[1]);
        stand.rotation.y = heading;
        arm.add(
          meshOf((layers) => {
            const m = new Prop(layers, [0, 0], 0);
            for (let k = 0; k < 6; k++)
              m.bar(
                [(-k / 6) * reach, 0, 0.3],
                [(-(k + 1) / 6) * reach, 0, 0.3],
                0.07,
                0.07,
                k % 2 ? "#f3f1ea" : "#c4302b",
                6,
              );
            m.box(0.35, -0.16, 0.3, 0.9, 0.32, 0.14, "#6f7274");
          }),
        );
        stand.add(arm);
        arms.push(arm);
        const m = new Prop({} as Layers, base, heading);
        bars.push([m.spot(0, 0.3), m.spot(-reach, 0.3)]);
        const cross = new THREE.Group();
        cross.position.set(post[0], elevation(post), post[1]);
        cross.rotation.y = heading;
        lamps.forEach((material, i) =>
          cross.add(
            meshOf((layers) => {
              const x = i ? 0.2 : -0.2;
              new Prop(layers, [0, 0], 0).bar(
                [x, 1.9, 0.1],
                [x, 1.9, 0.15],
                0.12,
                0.12,
                "#ffffff",
                12,
              );
            }, material),
          ),
        );
        group.add(stand, cross);
      }
      scene.add(group);
      const line = this.lines[c.at[1] < MIDWAY ? 1 : 0];
      return {
        line,
        at: c.at,
        s: along(line.track, c.at),
        gated: c.gated,
        closed: false,
        since: 0,
        lowered: 0,
        arms,
        bars,
        lamps,
        group,
      };
    });
    this.pose();
  }

  get run() {
    return this.service.run;
  }
  get speed() {
    return this.run?.speed ?? 0;
  }
  /** Middle of the train, if one is about. */
  get position(): Point | null {
    const { run } = this;
    return run && this.spot(run.s - (run.dir * LENGTH) / 2).p;
  }
  private spot(s: number): { p: Point; y: number } {
    const { course } = this.line;
    let [lo, hi] = [0, course.length - 1];
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (course[mid].s <= s) lo = mid;
      else hi = mid;
    }
    const [a, b] = [course[lo], course[hi]];
    // Beyond the ends the track goes straight on.
    const k = (s - a.s) / (b.s - a.s);
    return {
      p: [a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k],
      y: a.y + (b.y - a.y) * k,
    };
  }
  /** Shows the first coach from within, or from outside. */
  set within(on: boolean) {
    for (const part of this.coaches[0].children)
      part.visible = (part === this.cabin) === on;
  }
  /** Where the eyes are of who sits by the windows on one side. */
  seat(side: number): THREE.Vector3 {
    const [coach] = this.coaches;
    coach.updateMatrixWorld();
    return coach.localToWorld(new THREE.Vector3(side * 0.6, EYES, 1.35));
  }
  /** Which way it goes, as the heading of a vehicle. */
  get heading(): number | null {
    const { run, places } = this;
    return run && places.length
      ? Math.atan2(places[0].dir[0], places[0].dir[1])
      : null;
  }
  /** Where one steps down, beside the doors of both coaches. */
  doors(): Point[] {
    return this.places.flatMap(({ p, dir }) =>
      [1, -1].flatMap((side) =>
        [0, 5, -5].map((f): Point => {
          const off = side * (HALF_WIDTH + 2.4);
          return [
            p[0] + dir[0] * f - dir[1] * off,
            p[1] + dir[1] * f + dir[0] * off,
          ];
        }),
      ),
    );
  }
  /** From p to the side of the train; negative inside it. */
  distance(p: Point): number {
    let best = Infinity;
    for (const { p: c, dir } of this.places) {
      const [x, z] = [p[0] - c[0], p[1] - c[1]];
      const f = Math.abs(x * dir[0] + z * dir[1]) - (CAR + COUPLING) / 2,
        r = Math.abs(x * dir[1] - z * dir[0]) - HALF_WIDTH;
      best = Math.min(
        best,
        Math.hypot(Math.max(0, f), Math.max(0, r)) +
          Math.min(0, Math.max(f, r)),
      );
    }
    return best;
  }
  /** Which way whoever is hit at p flies, and a spot clear of the train. */
  aside(p: Point): { out: Point; clear: Point; along: Point } {
    const { p: c, dir } = this.places.reduce((a, b) =>
      span(b.p, p) < span(a.p, p) ? b : a,
    );
    const [x, z] = [p[0] - c[0], p[1] - c[1]];
    const u = x * -dir[1] + z * dir[0],
      f = x * dir[0] + z * dir[1];
    const side = u < 0 ? -1 : 1;
    const out: Point = [-dir[1] * side, dir[0] * side];
    const off = HALF_WIDTH + 0.7;
    return {
      out,
      along: dir,
      clear: [
        c[0] + dir[0] * f + out[0] * off,
        c[1] + dir[1] * f + out[1] * off,
      ],
    };
  }
  /** Whether a lowered barrier is within reach of p. */
  barred(p: Point, reach: number): boolean {
    return this.gates.some(
      (g) =>
        g.lowered > 0.7 &&
        span(g.at, p) < 20 &&
        g.bars.some((bar) => nearestOnLine(p, bar).distance < reach),
    );
  }
  /** Whether this is the first time the present train hits it. */
  strikes(body: object): boolean {
    if (this.hit.has(body)) return false;
    this.hit.add(body);
    return true;
  }

  /**
   * `inTheWay` tells whether anybody is on the rails at a point; `now` is the
   * time of the timetable, in milliseconds.
   */
  update(dt: number, player: Point, inTheWay: (p: Point) => boolean, now = 0) {
    const line = this.lines[player[1] < MIDWAY ? 1 : 0];
    if (line !== this.line) {
      this.line = line;
      this.service = { run: null, pause: 12, next: 1 };
      this.approaches.near = NaN;
    }
    const near = along(line.track, player);
    const before = this.run;
    this.advance(this.service, dt, near, this.away(near, player), now);
    const { run } = this;
    if (run && run !== before) this.hit.clear();
    if (run) this.whistle(run, dt, inTheWay);
    this.close(dt);
    this.pose();
    for (const g of this.gates) g.group.visible = span(g.at, player) < 700;
  }
  /** The station where the train stands, if it does. */
  get calling() {
    const { run } = this;
    return run && standing(run) ? this.line.stations[run.next] : undefined;
  }
  /** The next train to stop at the closest station if the player stays there. */
  forecast(player: Point, now = 0): { seconds: number; run: Run } | null {
    const service = { ...this.service, run: this.run && { ...this.run } };
    const near = along(this.line.track, player),
      away = this.away(near, player);
    const home = this.line.closest(near);
    const dt = 0.1;
    for (let t = 0; t < 420; t += dt) {
      if (service.run && standing(service.run) && service.run.next === home)
        return { seconds: t, run: service.run };
      this.advance(service, dt, near, away, now + t * 1000);
    }
    return null;
  }
  private away(near: number, player: Point) {
    return span(this.spot(near).p, player);
  }
  private advance(
    service: Service,
    dt: number,
    near: number,
    away: number,
    now: number,
  ) {
    const { run } = service;
    if (!run) {
      service.pause -= dt;
      if (away < NEAR) this.dispatch(service, near, now);
      return;
    }
    const moving = !standing(run);
    step(run, dt);
    if (moving && standing(run)) this.hold(run, now);
    const tail = run.s - run.dir * LENGTH;
    if (
      tail < -LENGTH ||
      tail > this.line.total ||
      (run.s - near) * run.dir > LOST ||
      (near - run.s) * run.dir > START + LOST ||
      away > NEAR + LOST
    ) {
      service.run = null;
      service.pause = PAUSE;
    }
  }
  /** At each station a train of the timetable waits for its time. */
  private hold(run: Run, now: number) {
    const trip = run.departure?.trip;
    const stop = this.line.stations[run.next]?.stop;
    const call =
      trip &&
      this.timetable.find(
        (d) =>
          d.trip === trip &&
          d.stop === stop &&
          Math.abs(d.at - run.departure!.at) < 3_600_000,
      );
    if (!call) return;
    run.departure = call;
    run.wait = Math.min(HELD, Math.max(DWELL, (call.at - now) / 1000));
  }
  /** Departures from one of the stations. */
  private callsAt(station: number): Departure[] {
    const { stop } = this.line.stations[station];
    if (this.local.of !== this.timetable || this.local.stop !== stop)
      this.local = {
        of: this.timetable,
        stop,
        calls: this.timetable.filter((d) => d.stop === stop),
      };
    return this.local.calls;
  }
  /** Where a train sets off, or null too near the end of the track. */
  private start(near: number, dir: 1 | -1): number | null {
    const s = Math.min(this.line.total, Math.max(0, near - dir * START));
    return Math.abs(s - near) < START / 2 ? null : s;
  }
  private dispatch(service: Service, near: number, now: number) {
    const depart = (s: number, dir: 1 | -1, departure?: Departure) => {
      service.next = -dir as 1 | -1;
      service.run = setOff(this.line, s, dir, departure);
    };
    let clear = true;
    for (const d of this.callsAt(this.line.closest(near))) {
      const left = (d.at - now) / 1000 - DWELL;
      if (left < 0 || left > 600) continue;
      const s = this.start(near, d.dir);
      if (s === null) continue;
      const due = left - this.approach(near, s, d.dir);
      if (due <= 0 && due > -5) return depart(s, d.dir, d);
      if (due > 0 && due < CLEAR) clear = false;
    }
    if (!clear || service.pause > 0) return;
    const dir = service.next;
    const s = this.start(near, dir);
    if (s !== null) depart(s, dir);
    // Near the end of the track they come from the other side.
    else depart(this.start(near, -dir as 1 | -1) ?? 0, -dir as 1 | -1);
  }
  /** Seconds from where a train sets off to its stop at the closest station. */
  private approach(near: number, s: number, dir: 1 | -1): number {
    const known = this.approaches;
    if (known.near !== near) {
      known.near = near;
      known.seconds.clear();
    }
    let t = known.seconds.get(dir);
    if (t === undefined) {
      const run = setOff(this.line, s, dir);
      const home = this.line.closest(near);
      const there = () => standing(run) && run.next === home;
      for (t = 0; !there() && t < 200; t += 0.1) step(run, 0.1);
      if (!there()) t = Infinity;
      known.seconds.set(dir, t);
    }
    return t;
  }
  private whistle(run: Run, dt: number, inTheWay: (p: Point) => boolean) {
    this.hush -= dt;
    if (this.hush > 0 || run.speed < 5) return;
    const ahead = (g: Gate) => (g.s - run.s) * run.dir;
    let sound = this.gates.some(
      (g) =>
        g.line === this.line && !g.gated && ahead(g) > 150 && ahead(g) < 200,
    );
    for (let d = 10; d < 200 && !sound; d += 4)
      sound = inTheWay(this.spot(run.s + run.dir * d).p);
    if (!sound) return;
    this.hush = 3;
    this.onHorn(this.spot(run.s).p);
  }
  /** Shuts the crossings the train is about to reach, or is still on. */
  private close(dt: number) {
    const { run } = this;
    let front = 0;
    if (run) {
      const later = { ...run };
      for (let t = 0; t < WARNING; t += 0.5) step(later, 0.5);
      front = later.s;
    }
    this.bell -= dt;
    let ring = false;
    for (const g of this.gates) {
      g.closed =
        !!run &&
        g.line === this.line &&
        (front - g.s) * run.dir > 0 &&
        (g.s - run.s) * run.dir + LENGTH + 6 > 0;
      g.since = g.closed ? g.since + dt : 0;
      const move = g.closed ? (g.since > LAMPS_FIRST ? 1 : 0) : -1;
      g.lowered = Math.min(1, Math.max(0, g.lowered + (move * dt) / LOWERING));
      if (!g.gated) continue;
      // The bell stops once the barriers are down.
      if (g.closed && g.lowered < 1 && this.bell < 0) {
        ring = true;
        this.onBell(g.at);
      }
      const angle = -(1 - g.lowered) * 1.42;
      for (const arm of g.arms) arm.rotation.z = angle;
      g.lamps.forEach((lamp, i) =>
        lamp.color.set(
          (g.closed || g.lowered > 0) && Math.floor(g.since * 2) % 2 === i
            ? "#ff2a1c"
            : "#3a1f1d",
        ),
      );
    }
    if (ring) this.bell = 0.36;
  }
  private pose() {
    const { run } = this;
    this.places = [];
    this.coaches.forEach((group, i) => {
      if (!run) return void (group.visible = false);
      const middle = run.s - run.dir * (CAR / 2 + i * (CAR + COUPLING));
      const [a, b] = [-7.4, 7.4].map((d) => this.spot(middle + run.dir * d));
      const l = span(a.p, b.p);
      const dir: Point = [(b.p[0] - a.p[0]) / l, (b.p[1] - a.p[1]) / l];
      const p: Point = [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2];
      this.places.push({ p, dir });
      group.visible = true;
      group.position.set(p[0], (a.y + b.y) / 2, p[1]);
      // The second coach has its cab at the back.
      const back = i ? -1 : 1;
      group.rotation.set(
        -Math.atan2(b.y - a.y, l) * back,
        Math.atan2(dir[0] * back, dir[1] * back),
        0,
        "YXZ",
      );
    });
  }
}
