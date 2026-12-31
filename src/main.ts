import { loadJson } from "./load";
import * as THREE from "three";
import "./style.css";
import { DepartureBoard } from "./board";
import {
  createBicycle,
  createPerson,
  hostelLook,
  say,
  tumble,
  type Fall,
} from "./actors";
import { Sound } from "./audio";
import { ARCI, VITTORIA } from "./bars";
import { chosen, natural, type Light } from "./sky";
import { feast, gameClock, isMassTime } from "./calendar";
import { Checkpoints, garrison } from "./ghedi-airbase-guard";
import { AirPatrol } from "./ghedi-air-patrol";
import { Crowd, spotsAround, type Gathering } from "./crowd";
import { angleDelta, bodyPoints, direction, drive } from "./driving";
import { Damage, Effects } from "./damage";
import { addDitches, SHALLOW } from "./ditches";
import { assemble, GROUPS } from "./towns";
import { fileOf, TOWN_LIST } from "./town-list";
import { burnt, burntFlying, quote, tankOf } from "./fuel";
import type { Craft, Stick } from "./craft";
import { HANGAR, onAirfield, onRunway } from "./ghedi-airbase";
import { LANES } from "./ghedi-airbase-ground";
import { inBase } from "./ghedi-airbase-plan";
import { Armoury, weaponMesh, WEAPONS, type Weapon } from "./arms";
import { Suspicion } from "./suspicion";
import { fly, Helicopter } from "./helicopter";
import {
  flyJet,
  FLAPS_STALL,
  HARD,
  MODELS,
  Plane,
  ROTATE,
  STALL,
  AFTERBURNER,
  TAXI,
} from "./plane";
import { TyreMarks } from "./tyre-marks";
import { createParachute, descend, eject, type Drop } from "./parachute";
import { Dashboard } from "./hud";
import { CANNONS, Shots } from "./cannon";
import { createMarkets, SQUARE } from "./market";
import { inBoundary, nearestOnLine, type Point } from "./geo";
import { MapPainter, type View } from "./map";
import { Navigation } from "./navigation";
import { clearShot, Gunfire } from "./gunfire";
import { Missiles } from "./mortars";
import { Police } from "./police";
import { pathLength, RoadGraph } from "./roads";
import {
  bed,
  elevation,
  kerbAt,
  loadPavements,
  loadTerrain,
  onPavement,
  WATERLINE,
} from "./terrain";
import { PARKED } from "./town";
import { arrival, stopNear } from "./bus";
import { Traffic } from "./traffic";
import { groupOf, START } from "./places";
import { Vehicle } from "./vehicles";
import { fetchWeather, sunAt, type Weather } from "./weather";
import { createWorld } from "./world";
import { deckAt, railHeight, UNDER } from "./earthworks";
import { loadTimetable, type Departure } from "./timetable";
import { Railway, stationNear, STATIONS } from "./train";

function element<T extends HTMLElement>(id: string): T {
  const result = document.getElementById(id);
  if (!result) throw new Error(`Missing UI element: ${id}`);
  return result as T;
}
function context(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Mappa non disponibile.");
  return ctx;
}
const canvas = element<HTMLCanvasElement>("world");
const toast = element("toast");
let toastTimer: ReturnType<typeof setTimeout>;
function notify(text: string) {
  toast.textContent = text;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2800);
}
const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const metres = (m: number) =>
  m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`;
/** Share of the tank at which the reserve light comes on. */
const RESERVE = 0.15;
/** Metres per second of a car with an empty tank, pushed by hand. */
const PUSHED = 1.6;
type Prompt = {
  /** What to press on a keyboard, and the action behind it. */
  key?: string;
  code?: string;
  label: string;
};
const EARN: Prompt = {
  key: "T",
  code: "KeyT",
  label: "Fai una consegna e guadagna",
};
const SIMPLE = "gambara-simple";
// Storage throws where the browser keeps nothing for the page.
const recall = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const remember = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The choice lasts until the page is closed.
  }
};
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

/** Where people meet around mass: x, z, reach in metres, how many. */
const CHURCHYARDS: [number, number, number, number][] = [
  [454, 20, 9, 24],
  [518, 20, 10, 16],
  [262, 9, 8, 10],
  [2796, -1813, 9, 10],
  [2740, -1834, 9, 10],
  [2430, -1912, 9, 8],
];
const BAR_LINES = [
  "Un pirlo, grassie!",
  "Chi fa la quarta a briscola?",
  "Pota, offro io!",
  "Do caffè e 'l giurnàl.",
];
const MASS_LINES = [
  "Bune feste!",
  "Se vedom dopo mesa",
  "L'è lunga la predica incö",
  "Aluro, ndom al bar?",
  "Töcc a mesa, incö!",
];
const HOSTEL: Point = [2776, -1840];
const HOSTEL_LINES = [
  "Buongiorno!",
  "Ciao, tutto bene?",
  "Bella giornata, vero?",
  "Si va a Gambara in bici?",
];
const MARKET_LINES = [
  "Quant el völ al chilo?",
  "Töta roba buna, siori!",
  "L'è massa car!",
  "Aluro? El ciapa o no?",
  "Du euro, ön afare!",
  "Va a fat binidi!",
];

type Place = { name: string; point: Point; group?: string };
type Delivery = { reward: number; bonus: number; timeLeft: number };
type Goal = Place & { delivery: Delivery | null };

async function boot() {
  const extracts = await Promise.all(
    [...TOWN_LIST.map((t) => fileOf(t.id)), "scenery", "ditches"].map((name) =>
      loadJson(`${import.meta.env.BASE_URL}data/${name}.json`),
    ),
  );
  const ditches = extracts.pop(),
    scenery = extracts.pop();
  const data = assemble(extracts, scenery);
  addDitches(data, ditches);
  loadTerrain(data.terrain);
  loadPavements(data.features);
  if (
    data.metadata.relation !== 44490 ||
    !data.boundary.length ||
    !data.features.length
  )
    throw new Error("Estratto comunale non valido.");

  const coarse = matchMedia("(pointer: coarse)").matches;
  /** Simple graphics, unless chosen otherwise, for phones and tablets. */
  const saved = recall(SIMPLE);
  let simple = saved ? saved === "1" : coarse;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !simple,
    stencil: true,
    powerPreference: "high-performance",
  });
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.25, 4500);
  const nav = new Navigation(data);
  const graph = new RoadGraph(data.features);
  const world = createWorld(data, scene, nav);
  const traffic = new Traffic(scene, graph, nav);
  const markets = createMarkets(scene, nav);
  const clock = gameClock(location.search);
  let mass = false;
  /** Time played, which the traffic light follows. */
  let clockTime = 0;
  const crowd = new Crowd(scene, nav, [
    ...markets.map((market): Gathering => ({
      centre: market.centre,
      spots: market.shoppers,
      size: market.size,
      fixed: market.vendors,
      open: () => market.open,
      lines: () => MARKET_LINES,
    })),
    ...CHURCHYARDS.map(([x, z, radius, size]): Gathering => ({
      centre: [x, z],
      spots: spotsAround(nav, [x, z], radius),
      size,
      open: () => mass,
      lines: () => MASS_LINES,
    })),
    ...[ARCI, VITTORIA].map((centre): Gathering => ({
      centre,
      spots: spotsAround(nav, centre, 5),
      size: 6,
      open: () => true,
      lines: () => BAR_LINES,
    })),
    {
      centre: HOSTEL,
      spots: spotsAround(nav, HOSTEL, 6),
      size: 6,
      looks: hostelLook,
      open: () => true,
      lines: () => HOSTEL_LINES,
    },
    ...garrison(nav),
  ]);
  const checkpoints = new Checkpoints(scene, nav);
  const patrol = new AirPatrol(scene);
  const heli = new Helicopter(
    { position: SQUARE.pad, heading: Math.PI / 2 },
    elevation(SQUARE.pad),
  );
  const planes = HANGAR.map(
    ({ model, position, heading }) =>
      new Plane(MODELS[model], { position, heading }, elevation(position)),
  );
  const crafts: Craft[] = [heli, ...planes];
  scene.add(...crafts.map((c) => c.group));
  /** The one being flown, or the last one that was. */
  let craft: Craft = heli;
  const painter = new MapPainter(data);
  const sound = new Sound();

  const places: Place[] = data.places
    .filter((p) => !["telephone", "atm"].includes(p.type))
    .flatMap((p) => {
      const point = nav.safeDestination(p.point);
      return point
        ? [{ name: p.name, point, group: p.group ?? groupOf(p.type) }]
        : [];
    });
  // Player state. While driving, position mirrors the vehicle.
  /** Height of the ground, or of the bridge, the player is on. */
  let footing = Infinity;
  let position: Point = nav.isFree(START.point)
    ? [...START.point]
    : (nav.safeDestination(START.point) ?? places[0].point);
  let heading = START.heading;
  let pace = 0;
  let height = 0;
  let lift = 0;
  let car: Vehicle | null = null;
  let flying = false;
  let cycling = false;
  /** Riding on the train. */
  let aboard = false;
  /** Seen from a seat of the coach, rather than from behind the train. */
  let seated = true;
  /** While the player lies on the ground after an explosion. */
  let stunned: Fall | null = null;
  /** While the player hangs from a parachute. */
  let drop: Drop | null = null;
  let camYaw = START.heading;
  let camPitch = 0.17;
  let camDistance = 4;
  let lookIdle = 9;
  let started = false;
  let paused = true;
  let pixel = false;
  let light: Light = "day";
  let fog = false;
  /** Real time and weather, in place of the light chosen. */
  let real = false;
  let weather: Weather | null = null;
  let weatherDue = 0;
  let skyClock = 0;
  let thunderClock = 10;
  let muted = false;
  let money = 0;
  let delivered = 0;
  let distance = 0;
  let frames = 0;
  let crashes = 0;
  /** Stars of the carabinieri at the last frame. */
  let wanted = 0;
  let special = false;
  /** The air base was after the player in the last frame. */
  let raised = false;
  let goal: Goal | null = null;
  let route: Point[] = [];

  const avatar = createPerson({
    shirt: "#c4533c",
    trousers: "#3f5068",
    skin: "#eec39a",
    hair: "#4a3424",
    hat: "#3f5a45",
  });
  const bicycle = createBicycle();
  bicycle.group.visible = false;
  avatar.group.add(bicycle.group);
  const canopy = createParachute();
  avatar.group.add(canopy);
  scene.add(avatar.group);

  function parkNear(p: Point): Vehicle | null {
    const edges = graph.edges
      .filter((e) => e.traffic && e.length > 5)
      .map((e) => ({ e, near: nearestOnLine(p, [e.a, e.b]) }))
      .filter(({ near }) => near.distance < 60)
      .sort((a, b) => a.near.distance - b.near.distance);
    for (const { e, near } of edges)
      for (const along of [6, -6, 10, -10, 15, -15, 20]) {
        const o = e.width / 2 - 0.2;
        const spot: Point = [
          near.point[0] + e.dir[0] * along - e.dir[1] * o,
          near.point[1] + e.dir[1] * along + e.dir[0] * o,
        ];
        // In plain sight, with the road rather than a wall ahead.
        const open = [4, 8, 12, 16, 20, 24].every((d) => {
          const q: Point = [spot[0] + e.dir[0] * d, spot[1] + e.dir[1] * d];
          return nav.isFree(q, 1) && nav.roadClearance(q) < 0.5;
        });
        const seen = [0.2, 0.4, 0.6, 0.8].every((k) =>
          nav.isFree(
            [p[0] + (spot[0] - p[0]) * k, p[1] + (spot[1] - p[1]) * k],
            0.3,
          ),
        );
        if (!open || !seen) continue;
        const vehicle = traffic.park(
          "utilitaria",
          "#c0392b",
          spot,
          Math.atan2(e.dir[0], e.dir[1]),
        );
        if (vehicle) return vehicle;
      }
    return null;
  }
  for (const spot of PARKED) traffic.park(...spot);
  let mine = parkNear(position);
  if (mine) mine.fuel = 0.75;
  const cannons = CANNONS.map(({ point, heading, color }) => ({
    point,
    heading,
    vehicle: traffic.park("cannone", color, point, heading),
  }));
  let reload = 0;
  let smokeClock = 0;
  /** Between one crash and the next. */
  let dazed = 0;
  const effects = new Effects(scene);
  const tyreMarks = new TyreMarks(scene, elevation);
  /** Seconds the wheels of a jet still slip after touching down. */
  let slipping = 0;
  const damage = new Damage(scene, nav, effects);
  const police = new Police(traffic, graph, nav, (high, volume) =>
    sound.siren(high, volume),
  );
  /** In charge inside the fence of the air base, where no carabiniere goes. */
  const army = new Police(
    traffic,
    graph,
    nav,
    (high, volume) => sound.siren(high, volume),
    true,
  );
  const forces = [police, army];
  const chasing = () => (army.stars ? army : police);
  /** Reported to whoever is in charge where the player is. */
  function crime(weight: number) {
    if (inBase(position)) army.crime(weight * 2);
    else police.crime(weight);
  }
  const suspicion = new Suspicion();
  const armoury = new Armoury(scene, nav);
  crowd.onDisarm = (p) => armoury.drop(p);
  army.onHit = police.onHit = (velocity) => {
    if (car || flying || drop || stunned || swimming) return;
    sound.thud();
    knockDown(velocity, "Investito! Sei stordito");
  };
  army.onRam = police.onRam = (p, speed) => {
    if (!car) return;
    sound.thud();
    wound(p, speed / 190);
  };
  /** Energy left to whoever is on foot, from 1 to 0. */
  let health = 1;
  let unhurt = 9;
  function wound(p: Point, amount: number) {
    if (!car) return;
    const { wrecked } = car;
    car.hurt(p, amount);
    if (car.wrecked && !wrecked)
      notify("Macchina distrutta: scendi, sta per esplodere!");
  }
  /** What the carabinieri shoot at: rider, car or helicopter. */
  function mark(): THREE.Vector3 | null {
    if (aboard || drop || stunned || inWater()) return null;
    if (flying)
      return craft.failed
        ? null
        : craft.group.position.clone().setY(craft.flight.y + 1.2);
    const { position: at } =
      car && car.kind !== "cannone" ? car.group : avatar.group;
    return at.clone().setY(at.y + 0.95);
  }
  function struck(at: THREE.Vector3): boolean {
    const aim = mark();
    if (!aim) return false;
    if (flying) return at.distanceTo(aim) < 1.9;
    if (Math.abs(at.y - aim.y) > 0.95) return false;
    return car && car.kind !== "cannone"
      ? car.distance([at.x, at.z]) < 0.1
      : Math.hypot(at.x - aim.x, at.z - aim.z) < 0.42;
  }
  const gunfire = new Gunfire(scene, nav, (at, way, hit) => {
    if (!hit) return effects.smoke(at, 1, 0.16, ["#cbbd9d"]);
    effects.smoke(at, 2, 0.16, ["#ffd76b", "#c9c5bb"]);
    flash();
    if (flying) {
      craft.damage = Math.min(1, craft.damage + 0.025);
      if (craft.failed) notify(`${craft.name} abbattuto!`);
    } else if (car && car.kind !== "cannone") {
      wound([at.x, at.z], 0.022);
    } else if (!stunned) {
      unhurt = 0;
      health -= 0.1;
      if (health > 0.01) return;
      if (car) leaveCar(car);
      knockDown([way.x * 5, way.z * 5], "Ti hanno steso!");
    }
  });
  army.onShot = police.onShot = (from, way) => {
    gunfire.shoot(from, way);
    effects.smoke(from, 1, 0.14, ["#ffe08a"]);
    sound.shot(0.5 * loudness([from.x, from.z], 140));
  };
  army.onRocket = police.onRocket = (from, way) => missiles.rocket(from, way);
  // Each imported boundary also includes the towns imported before it.
  police.airspace = (p) =>
    data.homes?.find((h) => inBoundary(p, h.boundary))?.name === "Asola";
  function flash() {
    const veil = element("hurt");
    if (reducedMotion.matches) return;
    veil.classList.remove("on");
    void veil.offsetWidth;
    veil.classList.add("on");
  }
  const railway = new Railway(scene, nav);
  traffic.gates = railway.gates;
  const departures = new DepartureBoard(scene, nav);
  let trains: Departure[] | null = null,
    timetableDay = "",
    timetableDue = 0,
    boardDue = 0;
  async function readTimetable(day: Date) {
    timetableDue = Date.now() + 60_000;
    try {
      trains = await loadTimetable(
        day,
        STATIONS.map((s) => s.stop),
      );
      timetableDay = day.toDateString();
      railway.timetable = trains;
    } catch {
      // The board says so, and it is asked for again in a minute.
    }
  }
  function updateBoard(dt: number) {
    const station = stationNear(position);
    if (gap(position, station.at) > 1500) return;
    const now = clock();
    if (now.toDateString() !== timetableDay && Date.now() > timetableDue)
      void readTimetable(now);
    boardDue -= dt;
    if (boardDue > 0 || !departures.inSight(position)) return;
    boardDue = 0.25;
    const next = railway.forecast(position, now.getTime());
    const to = next?.run.departure?.to;
    departures.show(
      station.name,
      now,
      next && {
        to: to ?? (next.run.dir > 0 ? "Parma" : "Brescia"),
        seconds: next.seconds,
      },
      trains?.filter((d) => d.stop === station.stop) ?? null,
    );
  }
  /** How loud something is from where the player stands. */
  const loudness = (p: Point, reach: number) =>
    Math.max(0, 1 - gap(p, position) / reach) ** 2;
  railway.onBell = (p) => {
    const volume = loudness(p, 160);
    if (volume > 0.01) sound.bell(volume);
  };
  railway.onHorn = (p) => {
    const volume = loudness(p, 500);
    if (volume > 0.01) sound.trainHorn(volume);
  };
  /** Whatever the train meets on the rails is thrown aside. */
  function updateRailway(dt: number) {
    railway.update(
      dt,
      position,
      (p) => {
        if (!flying && !aboard && gap(p, position) < 2.2) return true;
        return traffic.vehicles.some((v) => gap(v.position, p) < 2.5);
      },
      clock().getTime(),
    );
    const at = railway.position;
    const { speed } = railway;
    if (aboard) {
      if (at && inBoundary(at, data.boundary)) position = [...at];
      else {
        const { name, at: platform } = stationNear(position);
        teleport(nav.safeDestination(platform) ?? START.point);
        notify(`Qui finisce la mappa: sei alla stazione di ${name}`);
      }
    }
    sound.setTrain(at ? loudness(at, 260) * (0.15 + speed / 33) : 0);
    if (!at || speed < 2) return;
    for (const v of [...traffic.vehicles]) {
      if (gap(v.position, at) > 40) continue;
      const touched = bodyPoints(
        v.position,
        v.motion.heading,
        v.spec.length,
      ).some((q) => railway.distance(q) < v.spec.width / 2);
      if (!touched || !railway.strikes(v)) continue;
      const { out, along } = railway.aside(v.position);
      traffic.strike(
        v,
        v.position,
        [
          out[0] * 32 + along[0] * speed * 0.6,
          out[1] * 32 + along[1] * speed * 0.6,
        ],
        speed / 24,
      );
      sound.boom(0.7 * loudness(v.position, 200));
      if (v === car) notify("Il treno! Scendi, sta per esplodere!");
    }
    if (car || flying || aboard || drop || stunned) return;
    if (railway.distance(position) > 0.32) return;
    const { out, clear, along } = railway.aside(position);
    if (nav.isFree(clear, 0.32)) position = clear;
    sound.thud();
    knockDown(
      [out[0] * 6 + along[0] * 3, out[1] * 6 + along[1] * 3],
      "Ocio al treno! Sei stordito",
    );
  }
  const missiles = new Missiles(
    scene,
    nav,
    effects,
    (at, guided) => {
      sound.boom(Math.max(0.08, 0.5 - gap([at.x, at.z], position) / 900));
      if (missiles.count === 1)
        notify(
          guided
            ? "Missile dalla caserma! Vira!"
            : `Bazooka dei ${army.stars ? "militari" : "GIS"}! Scarta!`,
        );
    },
    (at, hit) => {
      const away = gap([at.x, at.z], position);
      effects.smoke(at, 14, 1.4, ["#f2b84b", "#e2703a", "#8b8880", "#c9c5bb"]);
      sound.boom(Math.max(0.05, 0.9 - away / 200));
      if (!hit) return stun([at.x, at.z], away);
      craft.jolt();
      notify(`${craft.name} ${craft.failed ? "abbattuto" : "colpito"}!`);
    },
  );
  traffic.onKnock = crowd.onKnock = () => crime(2);
  const shots = new Shots(
    scene,
    nav,
    effects,
    (p) => traffic.vehicles.some((v) => v !== car && v.distance(p) < 0.1),
    (at, travel) => {
      const p: Point = [at.x, at.z];
      effects.smoke(at, 14, 1.3, ["#f2b84b", "#e2703a", "#8b8880", "#c9c5bb"]);
      sound.boom(Math.max(0.1, 0.9 - gap(p, position) / 160));
      const broken = damage.strike(at, 1.8, travel);
      if (at.y - elevation(p, at.y) < 2.4) {
        nav.breach(p, 1.5, at.y);
        damage.burn(p);
        traffic.blast(p, car);
        crowd.blast(p);
        for (const force of forces) force.blast(p);
      }
      crime(broken ? 1.2 : 0.5);
    },
  );
  traffic.onExplode = (vehicle) => {
    const p = vehicle.position;
    if (vehicle === car) {
      leaveCar(vehicle);
      notify("Boom!");
    }
    if (vehicle === mine) mine = null;
    const away = gap(p, position);
    stun(p, away);
    if (away > 300) return;
    const at = vehicle.group.position.clone();
    at.y += 0.6;
    effects.smoke(at, 18, 1.5, ["#f2b84b", "#e2703a", "#3a3836", "#8b8880"]);
    effects.shatter(at, new THREE.Vector3(0, 1, 0), 14, "#3a3836");
    sound.boom(Math.max(0.05, 0.9 - away / 160));
    damage.burn(p);
    traffic.blast(p, car, 0.4);
    crowd.blast(p);
    for (const force of forces) force.blast(p);
  };
  function splash(p: Point, size = 1) {
    const at = new THREE.Vector3(p[0], bed(p) - WATERLINE + 0.2, p[1]);
    effects.smoke(at, 6 + 10 * size, 0.15 + 0.3 * size, [
      "#e9f3f1",
      "#bcd8d4",
      "#8fb8b3",
    ]);
    if (gap(p, position) < 120) sound.splash();
  }
  traffic.onSplash = (vehicle) => {
    splash(vehicle.position);
    if (vehicle === car) notify("Stai affondando: esci e nuota!");
  };
  traffic.onSunk = (vehicle) => {
    if (vehicle === mine) mine = null;
    if (cannons.some((c) => c.vehicle === vehicle)) resetCannons(vehicle);
    else traffic.discard(vehicle);
  };
  /** Back to their places; only one of them if given. */
  function resetCannons(only?: Vehicle) {
    for (const { point, heading, vehicle } of cannons) {
      if (!vehicle || (only && vehicle !== only)) continue;
      Object.assign(vehicle.motion, {
        position: [...point],
        heading,
        travel: heading,
        speed: 0,
      });
      vehicle.push = [0, 0];
      vehicle.sinking = null;
      vehicle.sync(0);
    }
  }
  /** Seconds one can last in the water. */
  const BREATH = 15;
  let breath = BREATH;
  let swimming = false;
  /** How far below the bank the player's feet are. */
  let dip = 0;
  const inWater = () => (car ? car.sinking !== null : swimming && !flying);
  function drown() {
    setGoal(null);
    const ashore = nav.safeDestination(position) ?? START.point;
    teleport(ashore);
    knockDown([0, 0], "Sei annegato! Ti hanno ripescato");
  }
  /** Thrown to the ground by an explosion at p. */
  function stun(p: Point, away: number) {
    if (car || flying || aboard || drop || swimming || stunned || away > 7)
      return;
    const [dx, dz] =
      away > 0.1
        ? [(position[0] - p[0]) / away, (position[1] - p[1]) / away]
        : direction(heading);
    const force = 9 * (1 - away / 10);
    knockDown([dx * force, dz * force], "Che bòta! Sei stordito");
  }
  function knockDown(velocity: Point, text: string) {
    if (cycling) toggleBike();
    land();
    stunned = { age: 0, velocity };
    health = 1;
    position = [...position];
    pace = height = lift = 0;
    say(avatar.group, "★ ✶ ★", 4500);
    notify(text);
  }
  function fire() {
    if (car?.kind !== "cannone" || reload > 0) return;
    reload = 0.8;
    car.recoil = 0.35;
    // Looking up shoots further.
    const aim = THREE.MathUtils.clamp(0.34 - camPitch, 0.03, 0.6);
    shots.fire(car.muzzle(), car.motion.heading, aim);
    sound.boom();
  }

  // Weapons stolen from the military
  /** The mouse button: held down, and pressed since the last frame. */
  let holding = false,
    pulled = false;
  let pause = 0;
  /** Since the last shot: whoever shoots faces where they aim. */
  let steady = 9;
  const guns: Record<Weapon, THREE.Object3D> = {
    fucile: weaponMesh("fucile"),
    bazooka: weaponMesh("bazooka"),
  };
  guns.fucile.position.set(-0.04, 1.32, 0.55);
  guns.bazooka.position.set(-0.33, 1.52, 0.1);
  guns.fucile.visible = guns.bazooka.visible = false;
  avatar.body.add(guns.fucile, guns.bazooka);
  const wielded = () =>
    !car && !flying && !aboard && !drop && !cycling && !swimming && !stunned
      ? armoury.held
      : null;
  function lootNear() {
    if (car || flying || aboard || drop || stunned || swimming) return null;
    const loot = armoury.near(position);
    const others = Math.min(
      reachable()?.distance(position) ?? REACH,
      craftGap(position),
    );
    return loot && gap(loot.p, position) < others ? loot : null;
  }
  const nameOf = (weapon: Weapon) =>
    weapon === "fucile" ? "il fucile" : "il bazooka";
  /** Whoever stands closest to where the player looks, and in sight. */
  function target(from: THREE.Vector3): THREE.Vector3 | null {
    const found: { at: THREE.Vector3; off: number }[] = [];
    const add = ([x, z]: Point, y: number) => {
      const away = Math.hypot(x - from.x, z - from.z);
      if (away > 75 || away < 0.5) return;
      const off = Math.abs(
        angleDelta(camYaw, Math.atan2(x - from.x, z - from.z)),
      );
      if (off < 0.05 + 0.6 / away)
        found.push({ at: new THREE.Vector3(x, y, z), off });
    };
    for (const p of crowd.sentries) add(p, elevation(p) + 0.85);
    for (const force of forces) {
      for (const t of force.squad.troopers)
        if (!t.fall) add(t.position, t.person.group.position.y + 0.85);
      for (const { vehicle: v } of force.units)
        add(v.position, v.group.position.y + 0.7);
    }
    return (
      found
        .sort((a, b) => a.off - b.off)
        .find(({ at }) => clearShot(nav, from, at))?.at ?? null
    );
  }
  /** Where the middle of the screen points at. */
  function sighted(): THREE.Vector3 {
    const way = camera.getWorldDirection(new THREE.Vector3());
    const at = camera.position.clone().addScaledVector(way, camDistance + 1);
    for (let k = 0; k < 80; k++) {
      const p: Point = [at.x, at.z];
      if (at.y < elevation(p, at.y) + nav.heightAt(p)) break;
      at.add(way);
    }
    return at;
  }
  const volley = new Gunfire(
    scene,
    nav,
    (at, _, hit) =>
      effects.smoke(at, hit ? 2 : 1, 0.16, hit ? ["#ffd76b"] : ["#cbbd9d"]),
    130,
  );
  /** Whatever a bullet of the player's gets. */
  function pierced(at: THREE.Vector3, way: THREE.Vector3): boolean {
    for (const force of forces) {
      const trooper = force.squad.shoot(at, way);
      if (!trooper) continue;
      armoury.drop(trooper.position);
      crime(1);
      return true;
    }
    if (crowd.shoot(at, way) || traffic.shoot(at, way)) return true;
    const p: Point = [at.x, at.z];
    const v = traffic.vehicles.find(
      (v) =>
        v !== car &&
        Math.abs(at.y - v.group.position.y - 0.6) < 0.7 &&
        v.distance(p) < 0.05,
    );
    if (!v) return false;
    traffic.strike(v, p, [0, 0], 0.045);
    crime(0.3);
    return true;
  }
  const reticle = element("reticle");
  function updateWeapon(dt: number) {
    pause -= dt;
    steady += dt;
    armoury.update(dt, position);
    volley.update(dt, pierced);
    const held = wielded();
    for (const [name, mesh] of Object.entries(guns))
      mesh.visible = held?.weapon === name;
    document.body.classList.toggle("weapon", !!held);
    reticle.hidden = !held;
    const trigger = holding || pulled || !!down("KeyX");
    pulled = false;
    if (!held) return;
    avatar.aim();
    const [dx, dz] = direction(camYaw);
    const muzzle = new THREE.Vector3(
      position[0] + dx * 0.75,
      avatar.group.position.y + 0.9,
      position[1] + dz * 0.75,
    );
    const aimed = target(muzzle);
    const spot = aimed?.clone().project(camera);
    reticle.classList.toggle("on", !!aimed);
    reticle.style.translate = spot
      ? `${(spot.x * innerWidth) / 2}px ${(-spot.y * innerHeight) / 2}px`
      : "0px 0px";
    if (steady < 0.6) heading = avatar.group.rotation.y = camYaw;
    if (!trigger || pause > 0) return;
    const { weapon } = held;
    pause = WEAPONS[weapon].pause;
    steady = 0;
    lookIdle = 0;
    const way = (aimed ?? sighted()).sub(muzzle);
    const flat = Math.hypot(way.x, way.z);
    const yaw = Math.atan2(way.x, way.z);
    if (weapon === "bazooka") {
      // High enough for the shell to come down where it is wanted.
      const climb =
        Math.atan2(way.y, flat) +
        0.5 * Math.asin(Math.min(1, (13 * flat) / 42 ** 2));
      shots.fire([muzzle.x, muzzle.y + 0.15, muzzle.z], yaw, climb);
      sound.boom(0.6);
    } else {
      way.normalize();
      way.x += (Math.random() - 0.5) * 0.015;
      way.z += (Math.random() - 0.5) * 0.015;
      volley.shoot(muzzle, way.normalize());
      effects.smoke(muzzle, 1, 0.12, ["#ffe08a"]);
      sound.shot(0.4);
    }
    // One shot is enough inside the base; in town it takes a few.
    if (inBase(position)) army.crime(army.stars ? 0.1 : 3);
    else crime(0.25);
    if (--held.rounds > 0) return;
    armoury.held = null;
    notify("Munizioni finite");
  }
  /** Soldiers wonder about whoever stays in their base for long. */
  function updateSuspicion(dt: number) {
    const inside = inBase(position) && !flying && !aboard && !drop;
    const news = suspicion.update(army.stars ? 0 : dt, {
      inside,
      seen: inside && crowd.people.some((p) => gap(p, position) < 40),
      armed: !!wielded(),
    });
    if (news === "warning") {
      crowd.challenge(position, "Ehi, lei! Cosa ci fa qui?");
      notify("I militari si insospettiscono: esci dalla base");
    } else if (news === "alarm") army.crime(3);
  }

  const beacon = new THREE.Group();
  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(3, 3, 5, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color: "#f3c53c",
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  column.position.y = 2.5;
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.1),
    new THREE.MeshBasicMaterial({ color: "#f3c53c" }),
  );
  beacon.add(column, gem);
  beacon.visible = false;
  scene.add(beacon);

  function setGoal(next: Goal | null, path?: Point[]) {
    goal = next;
    route = next ? (path ?? graph.route(position, next.point)) : [];
    beacon.visible = !!next;
    if (next)
      beacon.position.set(next.point[0], elevation(next.point), next.point[1]);
    element<HTMLButtonElement>("travel").disabled = !next || !!next.delivery;
    element<HTMLButtonElement>("clear").disabled = !next;
    updateHud();
  }
  function toggleDelivery() {
    if (goal?.delivery) {
      setGoal(null);
      notify("Consegna annullata");
      return;
    }
    const options = places.filter((p) => gap(p.point, position) > 250);
    const place = options[Math.floor(Math.random() * options.length)];
    if (!place) return;
    const path = graph.route(position, place.point);
    const length = pathLength(path);
    const reward = Math.round(10 + length * 0.02);
    setGoal(
      {
        ...place,
        delivery: {
          reward,
          bonus: Math.round(reward / 2),
          timeLeft: Math.round(25 + length / 9),
        },
      },
      path,
    );
    notify("Nuova consegna!");
  }
  function updateRoute() {
    if (!goal) return;
    let best = Infinity;
    let index = 0;
    for (let i = 1; i < route.length; i++) {
      const d = nearestOnLine(position, [route[i - 1], route[i]]).distance;
      if (d < best) {
        best = d;
        index = i;
      }
    }
    route =
      best > 30
        ? graph.route(position, goal.point)
        : [position, ...route.slice(index)];
  }
  function reachGoal() {
    if (
      !goal ||
      ((flying || drop) && height > 1) ||
      (aboard && railway.speed > 5) ||
      gap(position, goal.point) > 7 ||
      Math.abs(car?.motion.speed ?? 0) > 5
    )
      return;
    if (goal.delivery) {
      const { reward, bonus, timeLeft } = goal.delivery;
      const pay = reward + (timeLeft > 0 ? bonus : 0);
      money += pay;
      delivered++;
      sound.success();
      notify(`Consegnato! +€ ${pay}`);
    } else notify(goal.name);
    setGoal(null);
  }

  function freeFor(vehicle: Vehicle) {
    // Vehicles already overlapping are ignored so that nobody gets locked in.
    const m = vehicle.motion;
    const { length, width } = vehicle.spec;
    const others = traffic.vehicles.filter(
      (v) =>
        v !== vehicle &&
        v.beside(vehicle.ground) &&
        gap(v.position, m.position) < 14 &&
        !v.hits(m.position, m.heading, length),
    );
    const besideCraft = bodyPoints(m.position, m.heading, length).some(
      (q) => craftGap(q) <= width / 2,
    );
    const held = bodyPoints(m.position, m.heading, length).some(
      (q) => railway.distance(q) <= width / 2 || railway.barred(q, width / 2),
    );
    return (p: Point, h: number) =>
      bodyPoints(p, h, length).every(
        (q) =>
          (held ||
            (railway.distance(q) > width / 2 &&
              !railway.barred(q, width / 2))) &&
          nav.isFree(q, width / 2, true, vehicle.ground) &&
          // Once in the water it does not climb out.
          (vehicle.sinking === null || nav.wet(p)) &&
          (besideCraft || craftGap(q) > width / 2),
      ) && !others.some((v) => v.hits(p, h, length));
  }
  const REACH = 2.2;
  function reachable(): Vehicle | null {
    let best: Vehicle | null = null;
    let limit = REACH;
    for (const v of traffic.vehicles) {
      if (v.wrecked || v.sinking !== null || !v.beside(footing)) continue;
      const d = v.distance(position);
      if (d < limit) {
        limit = d;
        best = v;
      }
    }
    return best;
  }
  const craftGap = (p: Point) => Math.min(...crafts.map((c) => c.distance(p)));
  /** What could be flown from here, unless a car is closer. */
  function craftNear(): Craft | null {
    const away = craftGap(position);
    return away < Math.min(REACH, reachable()?.distance(position) ?? REACH)
      ? crafts.find((c) => c.distance(position) === away)!
      : null;
  }
  /** What the skids can rest on: ground, roofs, or the top of an obstacle. */
  function landing(p: Point): number {
    if (!inBoundary(p, data.boundary)) return Infinity;
    const ground = elevation(p);
    if (railway.distance(p) < 1.2) return railHeight(p) + 4.4;
    const around: Point[] = [
      p,
      [p[0] + 1.5, p[1]],
      [p[0] - 1.5, p[1]],
      [p[0], p[1] + 1.5],
      [p[0], p[1] - 1.5],
    ];
    const roof = Math.max(...around.map((q) => nav.heightAt(q)));
    if (roof) return ground + roof;
    if (nav.wet(p)) return bed(p) - WATERLINE;
    const busy =
      !nav.isFree(p, 1) ||
      traffic.vehicles.some((v) => gap(v.position, p) < 6 && v.distance(p) < 1);
    return busy ? ground + 2.4 : ground;
  }
  /** What the wheels of a jet roll on; they span the ditches. */
  function tarmac(p: Point, dx: number, dz: number): number {
    const roof = nav.heightAt(p);
    if (roof) return elevation(p) + roof;
    if (railway.distance(p) < 1.2) return railHeight(p) + 4.4;
    const ends = [4, -4]
      .map((d): Point => [p[0] + dx * d, p[1] + dz * d])
      .filter((q) => !nav.wet(q));
    if (nav.wet(p) && ends.length < 2) return bed(p) - WATERLINE;
    return ends.length
      ? ends.reduce((sum, q) => sum + elevation(q), 0) / ends.length
      : elevation(p);
  }
  /** Trees, fences and cars give way to a jet that rolls into them. */
  function plough(jet: Plane) {
    const { flight } = jet;
    const [dx, dz] = direction(flight.heading);
    const nose: Point = [position[0] + dx * 4, position[1] + dz * 4];
    const hit = traffic.vehicles.find((v) => v.distance(nose) < 0.8);
    if (hit) {
      const push = Math.min(15, flight.speed);
      traffic.strike(hit, nose, [dx * push, dz * push], 0.4);
    }
    const opened = !nav.heightAt(nose) && nav.breach(nose, 1.5);
    if (opened)
      damage.strike(
        new THREE.Vector3(nose[0], elevation(nose) + 0.7, nose[1]),
        1.6,
        new THREE.Vector3(dx, 0, dz),
      );
    if (!hit && !opened) return;
    flight.speed *= 0.85;
    sound.thud();
  }
  /** Same for a jet: in flight its wing tips must clear the houses too. */
  function runway(p: Point): number {
    const { heading, speed } = craft.flight;
    const [dx, dz] = direction(heading);
    const inside = inBoundary(p, data.boundary);
    // It may stray over the border while it turns back.
    if (!inside && height < 0.5) return Infinity;
    let top = inside ? tarmac(p, dx, dz) : elevation(p);
    // Slow enough to land, it fits between the houses.
    if (height < 0.5 || speed < 75) return top;
    for (const side of [-4, 4]) {
      const q: Point = [p[0] + dz * side, p[1] - dx * side];
      const roof = nav.heightAt(q);
      if (roof) top = Math.max(top, elevation(q) + roof);
    }
    return top;
  }
  function setFlying(on: boolean) {
    tyreMarks.lift();
    flying = on;
    document.body.classList.toggle("flying", on);
    camPitch = on ? 0.24 : 0.17;
    pace = lift = 0;
    lookIdle = 9;
  }
  function board(into: Craft) {
    if (cycling) toggleBike();
    craft = into;
    setFlying(true);
    position = [...craft.flight.position];
    notify(
      craft instanceof Plane
        ? coarse
          ? "Accelera in pista, poi Su per decollare"
          : "W accelera · in pista, a 220 km/h, Spazio decolla"
        : coarse
          ? "Su e Giù per volare"
          : "Spazio sali · Shift scendi",
    );
  }
  function alight() {
    const { flight } = craft;
    if (flight.y > landing(flight.position) + 0.1)
      return notify("Atterra per scendere");
    if (Math.abs(flight.speed) > 3) return notify("Frena per scendere");
    flight.speed = 0;
    const [dx, dz] = direction(flight.heading);
    const spot = [
      ...(craft === heli
        ? []
        : [
            [1.6, 4],
            [-1.6, 4],
            [0, 6.2],
          ]),
      [1.3, 0.6],
      [-1.3, 0.6],
      [1.3, -1],
      [-1.3, -1],
      [0, 2.2],
    ]
      .map(([side, ahead]): Point => [
        flight.position[0] + dz * side + dx * ahead,
        flight.position[1] - dx * side + dz * ahead,
      ])
      .find(
        (p) =>
          Math.abs(elevation(p) - flight.y) < 0.6 &&
          nav.isFree(p) &&
          traffic.vehicles.every((v) => v.distance(p) > 0.4),
      );
    const stuck = !spot && craft.fuel > 0;
    if (stuck && craft === heli) return notify("Qui non si può scendere");
    setFlying(false);
    height = 0;
    heading = flight.heading;
    if (spot) position = spot;
    else {
      // Stuck on a roof, or out of bounds, with an empty tank.
      position = refuge(flight.position);
      if (!stuck) goHome(craft);
      notify(`${stuck ? "" : "Rimasto a secco: "}ti aiutano a scendere`);
    }
  }
  const goHome = (c: Craft) => c.reset(elevation(c.home.position));
  /** Free ground close to a point, or next to where the craft is kept. */
  const refuge = (p: Point) =>
    nav.safeDestination(p) ?? nav.safeDestination(craft.home.position) ?? p;
  const tank = () => (flying ? craft.tank : car && tankOf(car.kind));
  /** What the pump next to the vehicle offers, if it can take any. */
  const BASE = 900;
  function offer(): (ReturnType<typeof quote> & { free?: boolean }) | null {
    const now = tank();
    if (!now || inWater() || car?.wrecked || craft.failed) return null;
    // The Air Force fills up its own jets.
    if (flying && craft instanceof Plane)
      return height < 0.2 &&
        Math.abs(craft.flight.speed) < 1 &&
        craft.fuel < 0.98 &&
        gap(position, craft.home.position) < BASE
        ? { cost: 0, full: true, share: 1, free: true }
        : null;
    const beside = flying
      ? height < 0.2 && world.fuel.nearest((p) => gap(p, position)) < 12
      : Math.abs(car!.motion.speed) < 0.5 &&
        world.fuel.nearest((p) => car!.distance(p)) < 3.5;
    return beside
      ? quote(now.litres, flying ? craft.fuel : car!.fuel, money)
      : null;
  }
  function refuel() {
    const deal = offer();
    if (!deal) return;
    if (!deal.cost && !deal.free)
      return notify("Non hai soldi: fai una consegna");
    money -= deal.cost;
    (flying ? craft : car!).fuel = deal.share;
    sound.pump();
    notify(
      deal.free
        ? "Pieno! Offre l'Aeronautica"
        : `${deal.full ? "Pieno" : "Rifornito"}! −€ ${deal.cost}`,
    );
    updateHud();
  }
  /** Burns some of the tank, saying so when it runs low or out. */
  function burn(of: { fuel: number }, share: number) {
    const was = of.fuel;
    of.fuel = Math.max(0, was - share);
    if (was > 0 && !of.fuel)
      notify(flying ? "Carburante finito: scendi!" : "Sei a secco!");
    else if (was > RESERVE && of.fuel <= RESERVE && of instanceof Plane)
      notify("In riserva: torna alla base");
    else if (was > RESERVE && of.fuel <= RESERVE) {
      const far = world.fuel.nearest((p) => gap(p, position));
      notify(
        far < Infinity
          ? `In riserva: distributore a ${metres(far)}`
          : "In riserva",
      );
    }
  }
  function leaveCar(vehicle: Vehicle) {
    vehicle.motion.speed = 0;
    vehicle.motion.steer = 0;
    vehicle.sync(0);
    heading = vehicle.motion.heading;
    mine = vehicle;
    car = null;
    document.body.classList.remove("armed");
    pace = 0;
    camPitch = 0.17;
  }
  /** Post offices are joined at the back: in by one door, out by any other. */
  const offices = world.posts.map(({ place, a, b, p }) => {
    const l = gap(a, b);
    const out: Point = [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
    return {
      town:
        Object.entries(GROUPS).find(([, g]) => g === place.group)?.[0] ??
        "Gambara",
      door: p,
      step: [p[0] + out[0], p[1] + out[1]] as Point,
      heading: Math.atan2(out[0], out[1]),
    };
  });
  type Office = (typeof offices)[number];
  let inside: Office | null = null;
  function officeNear(): Office | null {
    if (car || flying || aboard || drop || stunned) return null;
    const near = Math.min(
      REACH,
      reachable()?.distance(position) ?? REACH,
      craftGap(position),
    );
    return offices.find((o) => gap(o.door, position) < near) ?? null;
  }
  function enterOffice(office: Office) {
    if (cycling) toggleBike();
    inside = office;
    halt();
    releasePointer();
    element("post-title").textContent = `Poste di ${office.town}`;
    postDialog.showModal();
    // The way to another town is the one people come in for.
    [...postDialog.querySelectorAll("button")]
      .find((button) => button.dataset.town !== office.town)
      ?.focus();
  }
  function leaveOffice(town: string) {
    const office = offices.find((o) => o.town === town);
    if (!inside || !office) return;
    if (office !== inside) {
      teleport(office.step);
      notify(`Benvenuto a ${town}`);
    }
    position = [...office.step];
    heading = camYaw = office.heading;
    inside = null;
    postDialog.close();
    void lockPointer();
  }
  const trainNear = () =>
    !!railway.run && railway.speed === 0 && railway.distance(position) < 4;
  function sit(on: boolean) {
    seated = on;
    heading = railway.heading ?? heading;
    // Towards the window, and a little ahead.
    camYaw = heading + (on ? 1.15 : 0);
    camPitch = on ? 0.03 : 0.2;
    updateCamera(0, true);
  }
  function boardTrain() {
    if (cycling) toggleBike();
    aboard = true;
    position = [...railway.position!];
    pace = height = lift = 0;
    sit(true);
    const { dir, departure } = railway.run!;
    notify(`Treno per ${departure?.to ?? (dir > 0 ? "Parma" : "Brescia")}`);
  }
  /** Down on whichever side has room; from a moving train one rolls. */
  function leaveTrain() {
    const { speed } = railway;
    const spots = railway
      .doors()
      .filter((p) => nav.isFree(p, 0.32) && !nav.wet(p));
    const spot = spots.find((p) => onPavement(p)) ?? spots[0];
    if (!spot) return notify("Qui non si può scendere");
    const { out, along } = railway.aside(spot);
    aboard = false;
    position = spot;
    heading = Math.atan2(out[0], out[1]);
    camPitch = 0.17;
    if (speed < 3) return;
    sound.thud();
    knockDown(
      [out[0] * 5 + along[0] * 4, out[1] * 5 + along[1] * 4],
      "Sceso al volo! Sei stordito",
    );
  }
  function enterOrExit() {
    if (stunned || drop) return;
    if (aboard || (!car && !flying && trainNear())) {
      if (aboard) leaveTrain();
      else boardTrain();
      lookIdle = 9;
      return updateHud();
    }
    const office = officeNear();
    if (office) return enterOffice(office);
    const loot = lootNear();
    if (loot) {
      armoury.take(loot);
      if (cycling) toggleBike();
      notify(
        `Hai preso ${nameOf(loot.weapon)}${coarse ? "" : " · Clic o X per sparare"}`,
      );
      return updateHud();
    }
    const near = !car && !flying && craftNear();
    if (flying) alight();
    else if (near) board(near);
    else if (car) {
      const vehicle = car;
      const afloat = vehicle.sinking !== null;
      if (Math.abs(vehicle.motion.speed) > 5 && !afloat)
        return notify("Rallenta per scendere");
      const side = vehicle.spec.width / 2 + 0.6;
      const end = vehicle.spec.length / 2 + 0.7;
      const spots: Point[] = [
        [-side, 0],
        [side, 0],
        [-side, -1],
        [side, -1],
        [0, -end],
        [0, end],
      ];
      const spot =
        spots
          .map(([r, f]) => vehicle.world(r, f))
          .find(
            (p) =>
              nav.isFree(p, 0.45, afloat, vehicle.ground) &&
              traffic.vehicles.every(
                (v) => v === vehicle || v.distance(p) > 0.4,
              ),
          ) ?? (afloat ? vehicle.position : null);
      if (!spot) return notify("Qui non c'è spazio per scendere");
      leaveCar(vehicle);
      position = spot;
    } else {
      const vehicle = reachable();
      if (!vehicle) return notify("Nessun veicolo vicino");
      if (cycling) toggleBike();
      if (vehicle.crewed) crime(4);
      for (const force of forces) force.lose(vehicle);
      traffic.claim(vehicle);
      vehicle.push = [0, 0];
      vehicle.motion.travel = vehicle.motion.heading;
      car = vehicle;
      position = [...vehicle.position];
      height = lift = 0;
      camPitch = 0.2;
      const armed = vehicle.kind === "cannone";
      document.body.classList.toggle("armed", armed);
      notify(armed && !coarse ? "Spazio · Fuoco!" : vehicle.name);
    }
    lookIdle = 9;
    updateHud();
  }
  function toggleBike() {
    if (car || flying || aboard || drop || stunned || swimming) return;
    cycling = !cycling;
    bicycle.group.visible = cycling;
  }
  function teleport(p: Point) {
    // The car waits where it was; arriving on foot always fits.
    if (car) leaveCar(car);
    if (flying) {
      setFlying(false);
      goHome(craft);
    }
    aboard = false;
    land();
    stunned = null;
    swimming = false;
    dip = 0;
    breath = BREATH;
    missiles.clear();
    gunfire.clear();
    health = 1;
    position = [...p];
    pace = height = lift = 0;
    footing = Infinity;
    traffic.reset();
    for (const force of forces) force.recall();
    updateHud();
  }

  // Input
  const keys = new Set<string>();
  const menu = element<HTMLDialogElement>("menu");
  const mapDialog = element<HTMLDialogElement>("map-dialog");
  const postDialog = element<HTMLDialogElement>("post");
  for (const town of new Set(offices.map((o) => o.town))) {
    const button = document.createElement("button");
    button.className = "primary";
    button.dataset.town = button.textContent = town;
    element("post-destinations").append(button);
  }
  const busy = () => menu.open || mapDialog.open || postDialog.open;
  const down = (...codes: string[]) => Number(codes.some((c) => keys.has(c)));
  /** Thumb stick, from -1 to 1 rightwards and forwards. */
  let stick: Point = [0, 0];
  async function fillScreen() {
    if (!coarse || document.fullscreenElement) return;
    try {
      await document.documentElement.requestFullscreen();
      // Not in the types: only phones have it.
      await (
        screen.orientation as ScreenOrientation & {
          lock(to: string): Promise<void>;
        }
      ).lock("landscape");
    } catch {
      // iPhones do neither: there one adds the page to the home screen.
    }
  }
  async function lockPointer() {
    if (coarse || document.pointerLockElement) return;
    try {
      await canvas.requestPointerLock();
    } catch {
      // Refused right after Esc or without a gesture: dragging still works.
    }
  }
  /** Set while the game itself gives the mouse back, which takes a moment. */
  let releasing = false;
  function releasePointer() {
    if (!document.pointerLockElement) return;
    releasing = true;
    document.exitPointerLock();
  }
  function halt() {
    paused = true;
    keys.clear();
    centreStick();
    sound.setEngine(null);
    sound.setHorn(null);
    sound.setBlades(0);
    sound.setTrain(0);
    sound.setRoar(0);
    sound.setJet(null);
    sound.setRain(0);
  }
  function resume() {
    if (busy()) return;
    paused = false;
    started = true;
    if (real) relight();
    canvas.focus({ preventScroll: true });
  }
  function openMenu() {
    if (busy()) return;
    halt();
    releasePointer();
    element("play").textContent = started ? "Riprendi" : "Gioca";
    menu.showModal();
  }
  element("play").onclick = () => {
    sound.start();
    menu.close();
    void lockPointer();
    void fillScreen();
  };
  menu.addEventListener("close", resume);
  mapDialog.addEventListener("close", resume);
  postDialog.addEventListener("close", resume);
  for (const button of postDialog.querySelectorAll("button"))
    button.onclick = () => leaveOffice(button.dataset.town!);
  /** A tap on the horn too short for a frame to see. */
  let honk = false;
  const actions: Record<string, () => void> = {
    KeyF: enterOrExit,
    KeyB: toggleBike,
    KeyT: toggleDelivery,
    KeyM: () => openMap(),
    Escape: openMenu,
    KeyR: refuel,
    KeyG: bail,
    KeyH: () => {
      honk = true;
    },
    KeyV: () => {
      if (aboard) sit(!seated);
    },
    Space: () => {
      fire();
      if (
        !car &&
        !flying &&
        !aboard &&
        !drop &&
        !cycling &&
        !stunned &&
        !swimming &&
        height === 0
      )
        lift = 3.8;
    },
  };
  const gameKeys = new Set([
    "KeyW",
    "KeyA",
    "KeyB",
    "KeyS",
    "KeyD",
    "KeyQ",
    "KeyE",
    "KeyH",
    "KeyX",
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "ShiftLeft",
    "ShiftRight",
    "Space",
  ]);
  window.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (
      mapDialog.open &&
      event.code === "KeyM" &&
      !(event.target instanceof HTMLSelectElement)
    ) {
      event.preventDefault();
      mapDialog.close();
      return;
    }
    if (paused) return;
    // Space must keep working on a keyboard-focused button.
    if (event.code === "Space" && event.target instanceof HTMLButtonElement)
      return;
    if (gameKeys.has(event.code) || actions[event.code]) event.preventDefault();
    if (gameKeys.has(event.code)) keys.add(event.code);
    if (!event.repeat) actions[event.code]?.();
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("blur", () => {
    keys.clear();
    holding = false;
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && started) openMenu();
  });
  document.addEventListener("pointerlockchange", () => {
    const locked = document.pointerLockElement === canvas;
    document.body.classList.toggle("locked", locked);
    // The browser consumes Esc to release the mouse, so treat it as pause.
    if (!locked && !paused && !releasing) openMenu();
    releasing = false;
  });
  function look(dx: number, dy: number) {
    if (paused) return;
    camYaw -= dx * 0.0026;
    camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.002, -0.3, 1.2);
    lookIdle = 0;
  }
  let dragging: { id: number; x: number; y: number } | null = null;
  canvas.addEventListener("pointerdown", (event) => {
    if (paused) return;
    canvas.focus({ preventScroll: true });
    if (document.pointerLockElement === canvas) {
      fire();
      holding = pulled = true;
      return;
    }
    canvas.setPointerCapture(event.pointerId);
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY };
    if (event.pointerType === "mouse") void lockPointer();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (document.pointerLockElement === canvas)
      return look(event.movementX, event.movementY);
    if (dragging?.id !== event.pointerId) return;
    look(
      (event.clientX - dragging.x) * 1.6,
      (event.clientY - dragging.y) * 1.6,
    );
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  for (const type of ["pointerup", "pointercancel"] as const)
    canvas.addEventListener(type, (event) => {
      holding = false;
      if (dragging?.id === event.pointerId) dragging = null;
    });
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    "[data-press]",
  )) {
    const press = () => {
      if (!paused) actions[button.dataset.press!]();
      if (!paused) canvas.focus({ preventScroll: true });
    };
    let touched = -Infinity;
    // A second finger, while the first one steers, makes no click.
    if (button.closest(".touch"))
      button.addEventListener("pointerdown", (event) => {
        if (event.pointerType === "mouse") return;
        touched = event.timeStamp;
        press();
      });
    button.onclick = (event) => {
      if (event.timeStamp - touched > 800) press();
    };
  }
  const pad = element("stick");
  let thumb: number | null = null;
  function centreStick() {
    thumb = null;
    stick = [0, 0];
    pad.style.removeProperty("--x");
    pad.style.removeProperty("--y");
  }
  function pushStick(event: PointerEvent) {
    const box = pad.getBoundingClientRect();
    const reach = box.width / 2;
    const x = (event.clientX - box.x) / reach - 1,
      y = (event.clientY - box.y) / reach - 1;
    const far = Math.max(1, Math.hypot(x, y));
    stick = [x / far, -y / far];
    pad.style.setProperty("--x", `${(x / far) * 38}px`);
    pad.style.setProperty("--y", `${(y / far) * 38}px`);
  }
  pad.addEventListener("pointerdown", (event) => {
    if (paused || thumb !== null) return;
    thumb = event.pointerId;
    pad.setPointerCapture(thumb);
    pushStick(event);
  });
  pad.addEventListener("pointermove", (event) => {
    if (thumb === event.pointerId) pushStick(event);
  });
  for (const type of [
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ] as const)
    pad.addEventListener(type, (event) => {
      if (thumb === event.pointerId) centreStick();
    });
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    "[data-hold]",
  )) {
    const code = button.dataset.hold!;
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      if (!paused) keys.add(code);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
      button.addEventListener(type, () => keys.delete(code));
    button.addEventListener("contextmenu", (event) => event.preventDefault());
  }

  // Settings
  function toggle(id: string, change: () => boolean) {
    const button = element(id);
    button.onclick = () =>
      button.setAttribute("aria-pressed", String(change()));
  }
  function relight() {
    const look = real ? natural(clock(), weather) : chosen(light, fog);
    world.setSky(look);
    Vehicle.setLamps(look.lamps);
    sound.setRain(paused ? 0 : look.rain);
    const press = (id: string, on: boolean) =>
      element(id).setAttribute("aria-pressed", String(on));
    press("natural", real);
    press("evening", light === "evening");
    press("night", light === "night");
    press("fog", fog);
    element("sky").setAttribute("href", `#i-${skyIcon()}`);
  }
  function skyIcon(): string {
    if (!real)
      return fog
        ? "fog"
        : { day: "sun", evening: "dusk", night: "moon" }[light];
    if (weather?.storm) return "storm";
    if (weather?.snow) return "snow";
    if (weather?.rain) return "rain";
    if (weather?.fog) return "fog";
    if (weather && weather.clouds > 0.8) return "cloud";
    const up = sunAt(clock()).altitude > 0;
    if (weather && weather.clouds > 0.3) return up ? "sun-cloud" : "moon-cloud";
    return up ? "sun" : "moon";
  }
  async function updateWeather() {
    const first = !weatherDue;
    weatherDue = Date.now() + 15 * 60e3;
    try {
      weather = await fetchWeather();
    } catch (error) {
      console.warn(error);
      weatherDue = Date.now() + 2 * 60e3;
      if (real && first) notify("Meteo non disponibile: seguo solo l'ora");
    }
    if (real) relight();
  }
  element("natural").onclick = () => {
    real = !real;
    light = "day";
    fog = false;
    relight();
  };
  for (const id of ["evening", "night"] as const)
    element(id).onclick = () => {
      real = false;
      light = light === id ? "day" : id;
      relight();
    };
  element("fog").onclick = () => {
    real = false;
    fog = !fog;
    relight();
  };
  toggle("pixel", () => {
    pixel = !pixel;
    canvas.classList.toggle("pixel", pixel);
    resize();
    return pixel;
  });
  function setSimple(on: boolean) {
    simple = on;
    world.setSimple(on);
    sharpness = 1;
    resize();
    element("simple").setAttribute("aria-pressed", String(on));
  }
  element("simple").onclick = () => {
    setSimple(!simple);
    remember(SIMPLE, simple ? "1" : "0");
  };
  toggle("mute", () => {
    muted = !muted;
    sound.setMuted(muted);
    return muted;
  });
  const { counts, fetchedAt } = data.metadata;
  const fetched = new Date(fetchedAt).toLocaleDateString("it-IT");
  element("data-info").textContent =
    `${data.areaKm2.toFixed(1)} km², ${counts.building} edifici, ${counts.road} elementi stradali, estratti il ${fetched}. I dati derivati e gli originali OpenStreetMap (ODbL) sono in data/world.json, data/map.osm.json e data/boundary.osm.json, e per Fiesse in data/fiesse.json, data/map-fiesse.osm.json e data/boundary-fiesse.osm.json; per gli altri paesi in ${TOWN_LIST.slice(
      2,
    )
      .map((t) => `data/${t.id}.json`)
      .join(", ")}.`;

  // Full map
  const mapCanvas = element<HTMLCanvasElement>("map");
  const mapContext = context(mapCanvas);
  const destinations = element<HTMLSelectElement>("destinations");
  for (const label of new Set(places.map((p) => p.group).sort())) {
    const group = document.createElement("optgroup");
    group.label = label ?? "Altro";
    places
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => p.group === label)
      .sort((a, b) => a.p.name.localeCompare(b.p.name, "it"))
      .forEach(({ p, i }) => group.append(new Option(p.name, String(i))));
    destinations.append(group);
  }
  const view: View = { center: [0, 0], scale: 0.1, rotation: 0 };
  const [minX, minZ, maxX, maxZ] = data.bounds;
  const fitScale = () =>
    Math.min(
      mapCanvas.width / (maxX - minX),
      mapCanvas.height / (maxZ - minZ),
    ) * 0.88;
  const facing = () =>
    flying ? craft.flight.heading : (car?.motion.heading ?? heading);
  type Danger = { point: Point; kind: "patrol" | "chopper" | "missile" };
  /** Whatever is after the player, as far as it is worth knowing about. */
  function dangers(): Danger[] {
    const found: Danger[] = [];
    for (const force of forces) {
      if (force.stars)
        for (const { vehicle } of force.units)
          found.push({ point: vehicle.position, kind: "patrol" });
      for (const { position: point } of force.squad.troopers)
        found.push({ point, kind: "patrol" });
    }
    if (police.chopper.active)
      found.push({
        point: police.chopper.heli.flight.position,
        kind: "chopper",
      });
    for (const { at, way } of missiles.tracks)
      // Not those that have already gone past.
      if ((position[0] - at.x) * way.x + (position[1] - at.z) * way.z > -4)
        found.push({ point: [at.x, at.z], kind: "missile" });
    return found.filter(({ point }) => gap(point, position) < 400);
  }
  const arrows: HTMLElement[] = [];
  /** Turns an arrow around the player towards each danger. */
  function pointAtDangers() {
    const all = started ? dangers() : [];
    while (arrows.length < all.length)
      arrows.push(element("dangers").appendChild(document.createElement("i")));
    const ring = Math.min(innerWidth, innerHeight) * 0.3;
    arrows.forEach((arrow, i) => {
      const danger = all[i];
      arrow.hidden = !danger;
      if (!danger) return;
      const { point, kind } = danger;
      const away = gap(point, position);
      const bearing = Math.atan2(
        point[0] - position[0],
        point[1] - position[1],
      );
      const size = 1.25 - Math.min(0.65, away / 250);
      const reach = ring - (kind === "missile" ? 36 : 0);
      arrow.className = kind;
      arrow.style.opacity =
        kind === "missile" ? "1" : `${1 - Math.min(0.65, away / 250)}`;
      arrow.style.transform = `rotate(${camYaw - bearing}rad) translateY(${-reach}px) scale(${size})`;
    });
  }
  const marks = () => ({
    player: position,
    heading: facing(),
    route,
    goal: goal?.point ?? null,
    parked: car ? null : (mine?.position ?? null),
    aircraft: crafts
      .filter((c) => !flying || c !== craft)
      .map((c) => c.flight.position),
    fuel: world.fuel.stations(),
    dangers: dangers().map(({ point, kind }) => ({
      point,
      color: kind === "missile" ? "#ff3b26" : "#3f7dff",
    })),
  });
  const drawMap = () => painter.draw(mapContext, view, marks(), true);
  function sizeMap() {
    const ratio = Math.min(devicePixelRatio, 2);
    mapCanvas.width = Math.round(mapCanvas.clientWidth * ratio);
    mapCanvas.height = Math.round(mapCanvas.clientHeight * ratio);
  }
  function openMap() {
    if (menu.open || mapDialog.open) return;
    halt();
    mapDialog.showModal();
    releasePointer();
    sizeMap();
    // The town around, or everything when there is somewhere to go.
    view.center = goal ? [(minX + maxX) / 2, (minZ + maxZ) / 2] : [...position];
    view.scale = fitScale() * (goal ? 1 : 2.5);
    destinations.value = "";
    drawMap();
  }
  const mapPoint = (x: number, y: number): Point => [
    view.center[0] + (x - mapCanvas.width / 2) / view.scale,
    view.center[1] + (y - mapCanvas.height / 2) / view.scale,
  ];
  function zoomMap(
    factor: number,
    x = mapCanvas.width / 2,
    y = mapCanvas.height / 2,
  ) {
    const before = mapPoint(x, y);
    view.scale = THREE.MathUtils.clamp(view.scale * factor, fitScale(), 4);
    const after = mapPoint(x, y);
    view.center = [
      view.center[0] + before[0] - after[0],
      view.center[1] + before[1] - after[1],
    ];
    drawMap();
  }
  const mapEvent = (event: MouseEvent): Point => {
    const rect = mapCanvas.getBoundingClientRect();
    return [
      ((event.clientX - rect.left) * mapCanvas.width) / rect.width,
      ((event.clientY - rect.top) * mapCanvas.height) / rect.height,
    ];
  };
  function choose(place: Place) {
    // The toast would be hidden behind the map, so a delivery is simply kept.
    if (goal?.delivery) return;
    setGoal({ ...place, delivery: null });
    drawMap();
  }
  let grab: { from: Point; moved: boolean } | null = null;
  mapCanvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary) return;
    mapCanvas.setPointerCapture(event.pointerId);
    grab = { from: mapEvent(event), moved: false };
  });
  mapCanvas.addEventListener("pointermove", (event) => {
    if (!grab || !event.isPrimary) return;
    const at = mapEvent(event);
    if (!grab.moved && gap(at, grab.from) < 8) return;
    view.center = [
      view.center[0] - (at[0] - grab.from[0]) / view.scale,
      view.center[1] - (at[1] - grab.from[1]) / view.scale,
    ];
    grab = { from: at, moved: true };
    drawMap();
  });
  mapCanvas.addEventListener("pointercancel", () => {
    grab = null;
  });
  mapCanvas.addEventListener("pointerup", (event) => {
    const click = grab && !grab.moved;
    grab = null;
    if (!click) return;
    const p = mapPoint(...mapEvent(event));
    const point = inBoundary(p, data.boundary) ? nav.safeDestination(p) : null;
    if (point) choose({ name: nav.street(point), point });
  });
  mapCanvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      zoomMap(Math.exp(-event.deltaY * 0.0015), ...mapEvent(event));
    },
    { passive: false },
  );
  destinations.onchange = () => {
    const place = places[Number(destinations.value)];
    if (destinations.value !== "" && place) choose(place);
  };
  element("zoom-in").onclick = () => zoomMap(1.6);
  element("zoom-out").onclick = () => zoomMap(1 / 1.6);
  element("clear").onclick = () => {
    setGoal(null);
    drawMap();
  };
  element("travel").onclick = () => {
    if (!goal || goal.delivery) return;
    const { point, name } = goal;
    setGoal(null);
    teleport(point);
    mapDialog.close();
    notify(name);
    void lockPointer();
  };
  element("map-close").onclick = () => {
    mapDialog.close();
    void lockPointer();
  };

  // HUD
  const radar = context(element<HTMLCanvasElement>("radar"));
  function setText(id: string, text: string) {
    const node = element(id);
    if (node.textContent !== text) node.textContent = text;
  }
  /** When the next bus comes, for those who read the sign of the stop. */
  function timetable(): string {
    const stop = flying || aboard ? null : stopNear(position);
    const bus = stop && traffic.nextBus(stop.p);
    return bus ? arrival(bus.to, bus.seconds) : "";
  }
  const use = element("use");
  /** Name of what the main action does here, or nothing. */
  function useName(): string {
    if (stunned || drop) return "";
    if (aboard) return "Scendi";
    if (!car && !flying && trainNear()) return "Sali";
    if (officeNear()) return "Entra";
    if (lootNear()) return "Prendi";
    if (flying)
      return height > 0.2 || Math.abs(craft.flight.speed) > 3 ? "" : "Scendi";
    if (car) return inWater() ? "Esci" : "Scendi";
    return craftNear() || reachable() ? "Sali" : "";
  }
  function prompts(): Prompt[] {
    const bus = timetable();
    return [...(bus ? [{ label: bus }] : []), ...doable()];
  }
  function doable(): Prompt[] {
    const main = (label: string): Prompt => ({ key: "F", code: "KeyF", label });
    if (inWater())
      return [
        { label: `Fiato: ${Math.max(0, Math.ceil(breath))} s` },
        car ? main("Esci") : { label: "Torna a riva!" },
      ];
    if (drop)
      return [
        coarse
          ? { label: "Guida il paracadute" }
          : { key: "Shift", label: "Scendi più in fretta" },
      ];
    // On a touch screen the brake has its own button.
    const brakes: Prompt[] = coarse
      ? []
      : [{ key: "B", label: "Freni e flap" }];
    const out: Prompt[] =
      flying && craft instanceof Plane && height > 0.2
        ? [...brakes, { key: "G", code: "KeyG", label: "Eiettati" }]
        : [];
    if (flying && missiles.count)
      return [{ label: "Missile in arrivo · Vira o scendi" }, ...out];
    if (aboard)
      return [
        main(railway.speed < 3 ? "Scendi" : "Scendi al volo"),
        {
          key: "V",
          code: "KeyV",
          label: seated ? "Guarda da fuori" : "Guarda dal vagone",
        },
      ];
    if (car?.kind === "cannone")
      return coarse
        ? [{ label: "Trascina lo schermo per mirare" }]
        : [
            { key: "Spazio", label: "Spara" },
            { key: "Mouse", label: "Mira" },
          ];
    const deal = offer();
    const pump: Prompt[] = !deal
      ? []
      : deal.free
        ? [{ key: "R", code: "KeyR", label: "Fai il pieno alla base" }]
        : deal.cost
          ? [
              {
                key: "R",
                code: "KeyR",
                label: `${deal.full ? "Fai il pieno" : "Fai rifornimento"} · € ${deal.cost}`,
              },
            ]
          : [{ label: "Distributore · Ti servono soldi" }];
    if (flying) {
      if (craft.fuel <= 0)
        return [
          { label: "Senza carburante" },
          ...pump,
          ...(height > 0.2 ? out : [main("Scendi")]),
        ];
      const { speed } = craft.flight;
      if (craft instanceof Plane) {
        if (height > 0.2)
          return speed < (craft.flight.flaps ? FLAPS_STALL : STALL)
            ? [{ label: "Stallo! Dai gas" }, ...out]
            : out;
        const ready = onRunway(position);
        if (speed > TAXI - 2 && !ready)
          return [{ label: "Fuori pista max 80 km/h · Si decolla in pista" }];
        if (speed >= ROTATE)
          return [
            { key: "Spazio", label: coarse ? "Su · Decolla" : "Decolla" },
          ];
        return speed > 3
          ? brakes
          : [
              ...pump,
              { key: "W", label: ready ? "Accelera" : "Vai in pista" },
              main("Scendi"),
            ];
      }
      return height > 0.2
        ? []
        : [
            ...pump,
            { key: "Spazio", label: coarse ? "Su · Decolla" : "Decolla" },
            main("Scendi"),
          ];
    }
    if (car) {
      if (pump.length) return [...pump, ...(money ? [] : [EARN])];
      if (dry(car)) return [{ label: "A secco · Spingi fino al distributore" }];
      return goal || delivered ? [] : [EARN];
    }
    if (trainNear()) return [main("Sali: Treno")];
    if (officeNear()) return [main("Entra: Poste Italiane")];
    const loot = lootNear();
    if (loot) return [main(`Prendi ${nameOf(loot.weapon)}`)];
    const ready = craftNear();
    if (ready) return [main(`Sali: ${ready.name}`)];
    const near = reachable();
    return near ? [main(`Sali: ${near.name}`)] : [];
  }
  let prompted = "";
  function updatePrompts() {
    const list = paused ? [] : prompts();
    const now = JSON.stringify(list);
    if (now === prompted) return;
    prompted = now;
    element("hint").replaceChildren(
      ...list.map(({ key, code, label }) => {
        const node = document.createElement(code ? "button" : "span");
        if (key) {
          const cap = document.createElement("kbd");
          cap.textContent = key;
          node.append(cap, " ");
        }
        node.append(label);
        if (code) node.onclick = () => !paused && actions[code]();
        return node;
      }),
    );
  }
  const dashboard = new Dashboard(element("dash"));
  function updateDashboard() {
    const now = tank();
    const share = flying ? craft.fuel : (car?.fuel ?? 0);
    const fuel = now && {
      share,
      litres: share * now.litres,
      left:
        "range" in now
          ? `${((share * now.range) / 1000).toFixed(share < 0.1 ? 1 : 0).replace(".", ",")} km`
          : `${Math.ceil((share * now.seconds) / 60)} min`,
    };
    if (flying && craft instanceof Plane)
      dashboard.fly({
        speed: Math.abs(craft.flight.speed) * 3.6,
        height,
        roll: (-craft.bank * 180) / Math.PI,
        pitch: (-craft.pitch * 360) / Math.PI,
        fuel: fuel!,
        fast: true,
      });
    else if (flying) {
      const { speed, turn } = craft.flight;
      dashboard.fly({
        speed: Math.abs(speed) * 3.6,
        height,
        roll: -turn * Math.min(1, Math.abs(speed) / 20) * 22,
        pitch: speed * 0.45,
        fuel: fuel!,
      });
    } else if (car)
      dashboard.drive(
        Math.abs(car.motion.speed) * 3.6,
        car.spec.maxSpeed * 3.6,
        fuel,
      );
    else if (aboard) dashboard.drive(railway.speed * 3.6, 140, null);
    else dashboard.hide();
  }
  const healthBar = element<HTMLProgressElement>("health");
  function updateHud() {
    document.body.dataset.mode = flying
      ? "fly"
      : aboard
        ? "train"
        : car
          ? car.kind === "cannone"
            ? "gun"
            : "car"
          : cycling
            ? "bike"
            : "foot";
    element("airbrake").hidden = !(craft instanceof Plane);
    const delivery = goal?.delivery;
    const left = Math.max(0, Math.ceil(delivery?.timeLeft ?? 0));
    const time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    setText("money", `€ ${money}`);
    setText("wanted", "★".repeat(chasing().stars));
    element("wanted").classList.toggle("army", !!army.stars);
    const { held } = armoury;
    setText(
      "ammo",
      held
        ? `${held.weapon === "fucile" ? "Fucile" : "Bazooka"} ${held.rounds}`
        : "",
    );
    element("wanted").classList.toggle("blue", police.blue);
    const energy = Math.round((stunned ? 0 : health) * 100);
    if (healthBar.value !== energy) healthBar.value = energy;
    setText("place", nav.street(position));
    if (real) {
      setText(
        "hour",
        clock().toLocaleTimeString("it-IT", {
          timeZone: "Europe/Rome",
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
      setText(
        "forecast",
        weather
          ? ` · ${Math.round(weather.temperature) || 0}° · ${weather.name}`
          : "",
      );
    } else {
      setText("hour", "");
      setText("forecast", "");
    }
    setText("clock", delivery ? (left ? time : "Fuori tempo") : "");
    updatePrompts();
    const name = useName();
    use.classList.toggle("idle", !name);
    setText("use", name || (flying ? "Scendi" : "Sali"));
    setText("deliver", delivery ? "Annulla" : "Consegna");
    const target = goal
      ? [
          delivery ? "Porta il pacco a " : "Vai a ",
          goal.name,
          ` · ${metres(pathLength(route))}` +
            (delivery
              ? ` · € ${delivery.reward}${left ? ` + ${delivery.bonus}` : ""}`
              : ""),
        ]
      : [];
    const objective = element("objective");
    if (objective.textContent === target.join("")) return;
    const bold = document.createElement("b");
    bold.textContent = target[1] ?? "";
    objective.replaceChildren(...(goal ? [target[0], bold, target[2]] : []));
  }
  /** Share of the resolution kept, to stay fluid on slow devices. */
  let sharpness = 1;
  let fpsClock = performance.now();
  let fpsFrames = 0;
  let watched = 0;
  let drawn = 0;
  let slow = 0;
  /** Makes the picture simpler when it has been slow for a while. */
  function keepPace(seconds: number) {
    // A pause of the whole page says nothing about the graphics.
    if (paused || seconds > 0.5) return void (watched = drawn = slow = 0);
    watched += seconds;
    drawn++;
    if (watched < 3) return;
    slow = drawn / watched < 24 ? slow + 1 : 0;
    watched = drawn = 0;
    if (slow < 2) return;
    slow = 0;
    if (simple && sharpness > 0.6) {
      sharpness -= 0.2;
      resize();
    } else if (!simple && !recall(SIMPLE)) {
      setSimple(true);
      notify("Grafica leggera attivata, per andare più fluido");
    }
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    const ratio = Math.min(devicePixelRatio, simple ? 1.25 : 1.5) * sharpness;
    renderer.setPixelRatio(pixel ? 0.28 : ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    if (mapDialog.open) {
      sizeMap();
      view.scale = Math.max(view.scale, fitScale());
      drawMap();
    }
  }

  // Simulation
  function moveOnFoot(dt: number) {
    if (stunned) {
      const up = tumble(avatar, stunned, position, dt, (p) =>
        nav.isFree(p, 0.32, false, footing),
      );
      if (up) stunned = null;
      return;
    }
    const pushed = Math.hypot(...stick);
    const [x, y] = pushed > 0.2 ? stick : [0, 0];
    const forward = y + down("KeyW", "ArrowUp") - down("KeyS", "ArrowDown");
    const right = x + down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft");
    const sprint = down("ShiftLeft", "ShiftRight") || pushed > 0.9;
    const moving = forward !== 0 || right !== 0;
    const top = swimming
      ? sprint
        ? 2.6
        : 1.8
      : cycling
        ? sprint
          ? 10
          : 6.5
        : sprint
          ? 6.5
          : 3.4;
    pace +=
      ((moving ? top : 0) - pace) * (1 - Math.exp(-(cycling ? 2.2 : 10) * dt));
    if (moving) {
      const wanted = camYaw + Math.atan2(-right, forward);
      heading +=
        angleDelta(heading, wanted) * (1 - Math.exp(-(cycling ? 4 : 12) * dt));
      if (lookIdle > 1.5) {
        const delta = angleDelta(camYaw, heading);
        camYaw += delta * dt * 1.4 * (0.5 + Math.cos(delta) / 2);
      }
    }
    const before = position;
    if (pace > 0.05) {
      const [dx, dz] = direction(heading);
      position = nav.move(
        position,
        dx * pace * dt,
        dz * pace * dt,
        0.32,
        true,
        footing,
      );
    }
    const beside = craftGap(position);
    if (beside < 0.3 && beside <= craftGap(before)) position = before;
    const train = railway.distance(position);
    if (train < 0.32 && train <= railway.distance(before)) position = before;
    for (const v of traffic.vehicles) {
      if (
        gap(v.position, position) > 5 ||
        !v.beside(footing) ||
        v.distance(position) >= 0.3
      )
        continue;
      const [r, f] = v.local(position);
      const w = v.spec.width / 2 + 0.31;
      const l = v.spec.length / 2 + 0.31;
      const out =
        w - Math.abs(r) < l - Math.abs(f)
          ? v.world(Math.sign(r || 1) * w, f)
          : v.world(r, Math.sign(f || 1) * l);
      position = nav.isFree(out, 0.32, true, footing) ? out : before;
    }
    footing = bed(position, footing);
    const step = gap(before, position);
    distance += step;
    lift -= 13 * dt;
    height = Math.max(0, height + lift * dt);
    if (height === 0) lift = 0;
    const wet = height === 0 && nav.wet(position);
    if (wet && !swimming) {
      if (cycling) toggleBike();
      splash(position, 0.3);
      pace *= 0.3;
    }
    swimming = wet;
    // Up to the shoulders, and lower when out of breath.
    const deep = WATERLINE + 0.78 + 0.1 * Math.max(0, 4 - breath);
    // Ditches only reach to the knees.
    const wading = !height && !cycling && nav.inDitch(position);
    const sunk = wet ? deep : wading ? SHALLOW + 0.15 : 0;
    dip += (sunk - dip) * (1 - Math.exp(-9 * dt));
    avatar.group.position.set(
      position[0],
      footing + kerbStep + height - dip,
      position[1],
    );
    avatar.group.rotation.y = heading;
    avatar.animate(dt, dt ? step / dt : 0, cycling);
  }
  /** Breaks what was hit, and the vehicle a little. */
  function crash(vehicle: Vehicle, was: number, impact: number) {
    const m = vehicle.motion;
    const sign = Math.sign(was);
    const [hx, hz] = direction(m.heading);
    const [dx, dz] = [hx * sign, hz * sign];
    const front = vehicle.world(0, sign * (vehicle.spec.length / 2 + 0.3));
    dazed = 0.3;
    crashes++;
    sound.thud();
    const pumps = world.fuel.strike(
      bodyPoints(m.position, m.heading, vehicle.spec.length),
      vehicle.spec.width,
      impact,
    );
    if (pumps.length) {
      for (const p of pumps) {
        const at = new THREE.Vector3(p[0], elevation(p) + 1, p[1]);
        effects.smoke(at, 24, 2, ["#ffd16a", "#e2703a", "#3a3836", "#8b8880"]);
        effects.shatter(at, new THREE.Vector3(0, 1, 0), 18, "#3a3836");
        damage.burn(p);
        traffic.blast(p, null);
        crowd.blast(p);
        for (const force of forces) force.blast(p);
        sound.boom(Math.max(0.1, 1 - gap(p, position) / 160));
      }
      crime(2);
      notify("Pompa di benzina esplosa! Allontanati!");
      return;
    }
    const other = traffic.vehicles.find(
      (v) =>
        v !== vehicle &&
        v.beside(vehicle.ground) &&
        v.hits(
          [m.position[0] + dx * 0.8, m.position[1] + dz * 0.8],
          m.heading,
          vehicle.spec.length,
        ),
    );
    let blow = (impact - 3) / 38;
    if (other) {
      traffic.strike(other, front, [dx * impact, dz * impact], impact / 24);
      crime(0.4 + impact / 12);
      m.speed = was * 0.3;
    } else if (impact > 7) {
      const at = new THREE.Vector3(
        front[0],
        elevation(front, vehicle.ground) + 0.7,
        front[1],
      );
      const travel = new THREE.Vector3(dx, 0, dz);
      const house = nav.heightAt([front[0] + dx * 0.5, front[1] + dz * 0.5]);
      const opened = !house && nav.breach(front, 1.25, vehicle.ground);
      if (damage.strike(at, house ? 0.95 : 1.6, travel) || opened) crime(1);
      if (opened) {
        m.speed = was * 0.6;
        blow *= 0.6;
      }
    }
    vehicle.hurt(front, blow);
    if (vehicle.wrecked)
      notify("Macchina distrutta: scendi, sta per esplodere!");
  }
  /** Barracks of the town where p is, or the closest. */
  function barracks(p: Point) {
    const town = data.homes?.find((h) => inBoundary(p, h.boundary));
    const all = places
      .filter((s) => /carabinieri/i.test(s.name))
      .sort((a, b) => gap(a.point, p) - gap(b.point, p));
    return (
      all.find((s) => town && inBoundary(s.point, town.boundary)) ?? all[0]
    );
  }
  /** Taken to the barracks, with a fine to pay. */
  function arrest() {
    const military = !!army.stars;
    const fine = Math.min(money, police.blue ? 200 : 20 * chasing().stars);
    money -= fine;
    for (const force of forces) force.forgive();
    armoury.held = null;
    suspicion.level = 0;
    setGoal(null);
    // The military only throw people out, by the one gate on the outer fence.
    const { at, heading: out } = LANES[3];
    const gate: Point = [
      at[0] + Math.sin(out) * 25,
      at[1] + Math.cos(out) * 25,
    ];
    const station = barracks(position);
    teleport(nav.safeDestination(military ? gate : station.point) ?? position);
    resetCannons();
    const text = military
      ? "Fermato dai militari e messo alla porta!"
      : `Arrestato! ${station.name}`;
    notify(fine ? `${text} Multa di € ${fine}` : text);
  }
  function followTrain(dt: number) {
    const turned = angleDelta(heading, railway.heading ?? heading);
    heading += turned;
    if (seated) camYaw += turned;
    else if (lookIdle > 1.5) camYaw += angleDelta(camYaw, heading) * dt * 1.4;
  }
  const dry = (vehicle: Vehicle) => vehicle.fuel <= 0 && !!tankOf(vehicle.kind);
  function moveCar(vehicle: Vehicle, dt: number) {
    const m = vehicle.motion;
    const before = m.position;
    const was = m.speed;
    if (vehicle.wrecked) m.speed = 0;
    const afloat = vehicle.sinking !== null;
    const empty = dry(vehicle);
    let throttle =
      vehicle.wrecked || vehicle.airborne || afloat
        ? 0
        : down("KeyW", "ArrowUp") - down("KeyS", "ArrowDown");
    const fast = Math.abs(m.speed) > PUSHED;
    if (empty && fast && throttle * m.speed > 0) throttle = 0;
    if (afloat) m.speed *= Math.exp(-1.4 * dt);
    const impact = drive(
      m,
      {
        ...vehicle.spec,
        maxSpeed:
          empty && !fast
            ? PUSHED + 0.2
            : vehicle.spec.maxSpeed * (1 - vehicle.damage * 0.45),
      },
      {
        throttle,
        steer:
          vehicle.airborne || afloat
            ? 0
            : down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft"),
        handbrake:
          !vehicle.airborne && vehicle.kind !== "cannone" && !!down("Space"),
      },
      nav.paved(m.position),
      dt,
      freeFor(vehicle),
    );
    dazed -= dt;
    if (impact > 3 && dazed < 0 && !afloat) crash(vehicle, was, impact);
    position = [...m.position];
    distance += gap(before, position);
    const fuel = tankOf(vehicle.kind);
    if (fuel && vehicle.fuel > 0 && !vehicle.wrecked && !afloat)
      burn(vehicle, burnt(fuel, gap(before, position), throttle !== 0, dt));
    vehicle.sync(dt);
    height = vehicle.air;
    footing = vehicle.ground;
    const bump = vehicle.landing();
    if (bump > 2) {
      sound.thud();
      effects.smoke(vehicle.group.position, 5, 0.5, ["#cbbd9d", "#b8b2a4"]);
    }
    if (vehicle.kind === "cannone") {
      // The gunner stands between the trails.
      const p = vehicle.world(0, -0.85);
      avatar.group.position.set(p[0], elevation(p, footing), p[1]);
      avatar.group.rotation.y = m.heading;
      avatar.animate(dt, Math.abs(m.speed));
    }
    if (lookIdle > 1.2 && Math.abs(m.speed) > 1)
      camYaw += angleDelta(camYaw, m.heading) * (1 - Math.exp(-2.8 * dt));
  }
  /** Jets that come to the edge of the map turn back by themselves. */
  let returning = false;
  function turnBack(jet: Plane, stick: Stick) {
    const { flight } = jet;
    const [dx, dz] = direction(flight.heading);
    const inside = (seconds: number) =>
      inBoundary(
        [
          position[0] + dx * flight.speed * seconds,
          position[1] + dz * flight.speed * seconds,
        ],
        data.boundary,
      );
    const [x, z] = jet.home.position;
    const delta = angleDelta(
      flight.heading,
      Math.atan2(x - position[0], z - position[1]),
    );
    // Once turning, it goes on until it really points into the map.
    const safe = returning
      ? inside(0) && (Math.abs(delta) < 0.2 || [3, 6, 10].every(inside))
      : [0, 2, 4].every(inside);
    const out = height > 0.5 && !safe;
    if (out && !returning) notify("Fine della mappa: si torna indietro");
    returning = out;
    if (!out) return;
    stick.steer = Math.max(-1, Math.min(1, -delta * 3));
    if (height < 60) stick.lift = 0.6;
  }
  /** Wheels on the ground: a chirp, smoke and marks. */
  function roll(
    jet: Plane,
    grounded: boolean,
    landed: boolean,
    braking: boolean,
    dt: number,
  ) {
    const { speed, heading } = jet.flight;
    if (!grounded || speed < 4) {
      slipping = 0;
      return tyreMarks.lift();
    }
    const paved = onAirfield(position) || nav.paved(position);
    if (landed) {
      slipping = 0.5;
      sound.touchdown(paved);
    }
    // Soft ground brakes, and gives, until it slows down.
    const strength =
      slipping > 0 ? 1 : !paved && speed > TAXI ? 0.8 : braking ? 0.5 : 0;
    if (!strength) return tyreMarks.lift();
    tyreMarks.drag(jet.wheels, heading, strength, paved);
    if (slipping <= 0) return;
    const colors = paved ? ["#e9e8e4", "#cfcfcc"] : ["#a8926c", "#8f7b59"];
    for (const p of jet.wheels)
      if (landed || Math.random() < dt * 14)
        effects.smoke(
          new THREE.Vector3(p[0], elevation(p) + 0.15, p[1]),
          landed ? 6 : 1,
          0.45,
          colors,
        );
    slipping -= dt;
  }
  function pilot(dt: number) {
    const { flight } = craft;
    const jet = craft instanceof Plane ? craft : null;
    const before = flight.position;
    const aloft = !!flight.free;
    const throttle = down("KeyW", "ArrowUp") - down("KeyS", "ArrowDown");
    let lift = down("Space") - down("ShiftLeft", "ShiftRight");
    const dry = craft.fuel <= 0;
    // Without fuel the blades still turn, enough for a soft landing.
    if (dry && !jet) lift = Math.min(lift, -0.6);
    const stick: Stick = craft.failed
      ? { throttle: 0, steer: 2.8, lift: 0, falling: true }
      : {
          throttle,
          steer: down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft"),
          lift,
          brake: !!jet && !!down("KeyB"),
          dry,
        };
    if (jet && !craft.failed) turnBack(jet, stick);
    const impact = jet
      ? flyJet(flight, stick, dt, runway, jet.model, onRunway)
      : fly(flight, stick, dt, landing);
    if (jet)
      jet.burning = throttle > 0 && !stick.brake && !dry && !craft.failed;
    if (impact > 3) {
      crashes++;
      sound.thud();
    }
    position = [...flight.position];
    footing = Infinity;
    height = flight.y - elevation(position);
    distance += gap(before, position);
    const rest = jet
      ? runway(position)
      : inBoundary(position, data.boundary)
        ? landing(position)
        : elevation(position);
    if (craft.fuel > 0 && !craft.failed)
      burn(
        craft,
        burntFlying(
          craft.tank,
          flight.y > rest + 0.1,
          Math.abs(throttle) * 0.6 + Math.max(0, lift) * 0.4,
          dt,
        ),
      );
    if ((craft.failed && flight.y <= rest + 0.1) || (jet && impact > HARD - 1))
      return wreckCraft();
    if (nav.wet(position) && flight.y <= rest + 0.05) return ditch();
    if (jet && flight.y <= rest + 0.05 && flight.speed > 2) plough(jet);
    if (jet)
      roll(
        jet,
        flight.y <= rest + 0.05,
        aloft && !flight.free,
        !!stick.brake,
        dt,
      );
    if (lookIdle > 1.2)
      camYaw +=
        angleDelta(camYaw, flight.heading) *
        (1 - Math.exp(-(jet ? 4 : 2.8) * dt));
  }
  /** Down in the water: it sinks, and the player has to swim. */
  function ditch() {
    splash(position);
    heading = craft.flight.heading;
    setFlying(false);
    craft.sinking = true;
    missiles.clear();
    height = 0;
    swimming = true;
    dip = WATERLINE;
    notify(`${craft.name} a fondo: nuota!`);
  }
  /** Out of the jet, by the seat, at any height and speed. */
  function bail() {
    if (!flying || !(craft instanceof Plane)) return;
    const { flight } = craft;
    const [dx, dz] = direction(flight.heading);
    setFlying(false);
    craft.adrift = true;
    missiles.clear();
    heading = flight.heading;
    drop = eject(flight.y, [dx * flight.speed, dz * flight.speed]);
    effects.smoke(craft.group.position.clone().setY(flight.y + 2), 8, 0.7, [
      "#f2b84b",
      "#d9d5cb",
    ]);
    sound.boom(0.4);
    notify(
      coarse ? "Eiettato! Guida il paracadute" : "Eiettato! WASD per guidare",
    );
  }
  /** Down with the parachute, or never up with it. */
  function land() {
    drop = null;
    canopy.visible = false;
  }
  function glide(d: Drop, dt: number) {
    const pushed = Math.hypot(...stick) > 0.2;
    const forward =
      (pushed ? stick[1] : 0) +
      down("KeyW", "ArrowUp") -
      down("KeyS", "ArrowDown");
    const right =
      (pushed ? stick[0] : 0) +
      down("KeyD", "ArrowRight") -
      down("KeyA", "ArrowLeft");
    const pull = Math.min(1, Math.hypot(forward, right));
    if (pull) {
      const wanted = camYaw + Math.atan2(-right, forward);
      heading += angleDelta(heading, wanted) * (1 - Math.exp(-3 * dt));
    }
    const [dx, dz] = direction(heading);
    descend(d, [dx * pull, dz * pull], !!down("ShiftLeft", "ShiftRight"), dt);
    const next: Point = [
      position[0] + d.velocity[0] * dt,
      position[1] + d.velocity[1] * dt,
    ];
    const wall = nav.heightAt(next);
    if (
      (inBoundary(next, data.boundary) ||
        !inBoundary(position, data.boundary)) &&
      (!wall || d.y > elevation(next) + wall - 0.3)
    )
      position = next;
    else d.velocity = [0, 0];
    footing = Infinity;
    const roof = nav.heightAt(position);
    const floor = roof ? elevation(position) + roof : bed(position);
    d.y = Math.max(floor, d.y);
    height = d.y - bed(position);
    canopy.visible = d.open > 0;
    canopy.scale.set(d.open, 0.4 + 0.6 * d.open, d.open);
    avatar.group.position.set(position[0], d.y, position[1]);
    avatar.group.rotation.y = heading;
    avatar.animate(dt, 0);
    if (d.y > floor || d.climb > 0) return;
    land();
    height = lift = pace = 0;
    if (nav.isFree(position, 0.32, true)) return;
    position = refuge(position);
    if (roof) notify("Atterrato sul tetto: ti aiutano a scendere");
  }
  /** A jet without its pilot, on its way down. */
  function plunge(jet: Plane, dt: number) {
    const { flight } = jet;
    const [dx, dz] = direction(flight.heading);
    const impact = flyJet(
      flight,
      { throttle: 0, steer: 0.3, lift: 0, falling: true },
      dt,
      (p) => tarmac(p, dx, dz),
      jet.model,
      onRunway,
    );
    if (impact > 3) {
      explode(jet);
      goHome(jet);
    } else if (nav.wet(flight.position) && !flight.climb) {
      splash(flight.position);
      jet.adrift = false;
      jet.sinking = true;
    } else if (!flight.climb && Math.abs(flight.speed) < 0.5)
      jet.adrift = false;
  }
  function explode(craft: Craft) {
    const at = craft.group.position.clone();
    const p = craft.flight.position;
    effects.smoke(at, 18, 1.8, ["#f2b84b", "#e2703a", "#3a3836", "#8b8880"]);
    effects.shatter(
      at,
      new THREE.Vector3(0, 1, 0),
      14,
      craft === heli ? "#b8322a" : "#7d8386",
    );
    sound.boom(Math.max(0.1, 1 - gap(p, position) / 600));
    damage.burn(p);
  }
  /** Shot down or crashed: the player gets out, another one waits at base. */
  function wreckCraft() {
    const p = position;
    const shot = craft.failed;
    explode(craft);
    setFlying(false);
    goHome(craft);
    missiles.clear();
    height = 0;
    position = refuge(p);
    knockDown(
      [0, 0],
      `${craft.name} ${shot ? "abbattuto" : "distrutto"}!${craft === heli ? "" : " Eiettato in tempo"}`,
    );
  }
  /** Opens the market and the churches on the days and at the hours due. */
  function updateCalendar() {
    const now = clock();
    const news: string[] = [];
    for (const market of markets) {
      if (market.open === market.isDay(now)) continue;
      market.open = !market.open;
      if (market.open) news.push(`oggi c'è il mercato in ${market.name}`);
      if (
        !car &&
        !flying &&
        !aboard &&
        !drop &&
        !nav.isFree(position, 0.32, true)
      )
        position = nav.safeDestination(position) ?? position;
    }
    if (mass !== isMassTime(now)) {
      mass = !mass;
      if (mass) news.push("gente in chiesa per la messa");
    }
    if (news.length) {
      const text = [feast(now), ...news].filter(Boolean).join(" · ");
      notify(text[0].toUpperCase() + text.slice(1));
    }
  }
  const pivot = new THREE.Vector3();
  let kerbStep = 0;
  let seat = 1;
  function updateCamera(dt: number, instant = false) {
    railway.within = aboard && seated;
    if (aboard && seated) {
      avatar.group.visible = false;
      // The seat is on the side one looks at.
      const side = Math.sin(camYaw - heading) < 0 ? -1 : 1;
      seat += (side - seat) * (instant ? 1 : 1 - Math.exp(-5 * dt));
      camera.position.copy(railway.seat(seat));
      const [dx, dz] = direction(camYaw);
      const flat = Math.cos(camPitch);
      camera.lookAt(
        camera.position.x + dx * flat,
        camera.position.y - Math.sin(camPitch),
        camera.position.z + dz * flat,
      );
      if (camera.fov !== 60) {
        camera.fov = 60;
        camera.updateProjectionMatrix();
      }
      return;
    }
    const speed = Math.abs(
      flying ? craft.flight.speed : (car?.motion.speed ?? 0),
    );
    const wanted = aboard
      ? 17
      : drop
        ? 9
        : flying
          ? craft === heli
            ? 9.5 + speed * 0.05
            : 13 + speed * 0.02
          : car
            ? car.spec.length + 1.9 + speed * 0.03
            : cycling
              ? 3.3
              : 2.75;
    // Kerbs are climbed smoothly, by the player and by the camera.
    kerbStep +=
      (kerbAt(position, footing) - kerbStep) *
      (instant ? 1 : 1 - Math.exp(-18 * dt));
    pivot.set(
      position[0],
      aboard
        ? railHeight(position) + 3
        : bed(position, footing) +
            kerbStep +
            (flying
              ? 1.8 + height
              : drop
                ? 2.2 + height
                : (car ? 1.2 : 1.15) + height * 0.6) -
            (car || flying || drop ? 0 : dip * 0.5),
      position[1],
    );
    const [dx, dz] = direction(camYaw);
    if (wielded()) {
      // Over the shoulder, to see what is being aimed at.
      const p: Point = [pivot.x - dz * 0.5, pivot.z + dx * 0.5];
      if (!nav.heightAt(p)) pivot.set(p[0], pivot.y + 0.2, p[1]);
    }
    const flat = Math.cos(camPitch);
    const rise = Math.sin(camPitch);
    // Pull in when a building, or the ground, is in the way.
    let clear = wanted;
    for (let d = 0.4; d <= wanted + 0.4; d += 0.2) {
      const y = pivot.y + rise * d;
      const q: Point = [pivot.x - dx * flat * d, pivot.z - dz * flat * d];
      const ground = elevation(q, pivot.y);
      const deck = deckAt(q);
      const under = deck !== null && deck - UNDER;
      const roof = nav.heightAt(q) && nav.heightAt(q) + ground;
      if (
        y < ground + 0.25 ||
        (roof && roof + 0.6 > y) ||
        (under && pivot.y < under && y > under)
      ) {
        clear = Math.max(0.5, d - 0.5);
        break;
      }
    }
    camDistance =
      instant || clear < camDistance
        ? clear
        : camDistance + (clear - camDistance) * (1 - Math.exp(-4 * dt));
    camera.position.set(
      pivot.x - dx * flat * camDistance,
      pivot.y + rise * camDistance,
      pivot.z - dz * flat * camDistance,
    );
    camera.lookAt(pivot);
    avatar.group.visible =
      (!car || car.kind === "cannone") &&
      !flying &&
      !aboard &&
      camDistance > 0.65;
    const fov = 60 + (reducedMotion.matches ? 0 : Math.min(16, speed * 0.45));
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  let previous = performance.now();
  let hudClock = 0;
  let radarClock = 0;
  let routeClock = 0;
  function frame(now: number) {
    const dt = Math.max(0, Math.min((now - previous) / 1000, 0.05));
    keepPace((now - previous) / 1000);
    previous = now;
    if (!paused) {
      lookIdle += dt;
      const turn = down("KeyQ") - down("KeyE");
      if (turn) {
        camYaw += turn * dt * 2;
        lookIdle = 0;
      }
      if (flying) pilot(dt);
      else if (car) moveCar(car, dt);
      else if (aboard) followTrain(dt);
      else if (drop) glide(drop, dt);
      else moveOnFoot(dt);
      breath = inWater() ? breath - dt : Math.min(BREATH, breath + 4 * dt);
      if (breath < 0) drown();
      for (const c of crafts) {
        const { flight } = c;
        const flown = flying && c === craft;
        if (c.sinking) {
          flight.y -= 0.55 * dt;
          flight.speed = 0;
          if (flight.y < bed(flight.position) - WATERLINE - 2.8) goHome(c);
        }
        if (!flown) {
          flight.rotor = Math.max(0, flight.rotor - dt / 4);
          c.damage = Math.max(0, c.damage - dt / 60);
          // Left behind with an empty tank, it goes back where it is kept.
          if (!c.sinking && c.fuel <= 0 && gap(flight.position, position) > 150)
            goHome(c);
        }
        if (c instanceof Plane) {
          if (!flown) c.burning = false;
          if (c.adrift) plunge(c, dt);
          c.settle(
            flown || c.adrift ? c.flight.y - elevation(c.flight.position) : 0,
            position,
            dt,
          );
        }
        if (c.group.visible) c.sync(dt);
      }
      const low = crafts
        .map((c) => c.flight)
        .filter((f) => f.y < elevation(f.position) + 2)
        .map((f) => f.position);
      traffic.obstacle = low.length
        ? low.reduce((a, b) => (gap(a, position) <= gap(b, position) ? a : b))
        : null;
      clockTime += dt;
      reload -= dt;
      shots.update(dt);
      effects.update(dt);
      smokeClock -= dt;
      if (smokeClock < 0) {
        smokeClock = 0.25;
        for (const c of crafts)
          if (c.damage > 0.3)
            effects.smoke(
              c.group.position.clone().setY(c.flight.y + 2),
              1,
              0.6,
              [c.failed ? "#3a3836" : "#a9a7a1"],
            );
        for (const v of traffic.vehicles)
          if (v.damage > 0.5 && gap(v.position, position) < 90)
            effects.smoke(
              v.group.position.clone().setY(v.group.position.y + 0.9),
              1,
              0.35,
              [v.wrecked ? "#3a3836" : "#a9a7a1"],
            );
      }
      updateRailway(dt);
      updateBoard(dt);
      traffic.seconds = clockTime;
      const threat = {
        vehicle: car,
        position,
        footing,
        speed: car?.motion.speed ?? pace,
        airborne: flying || aboard || !!drop,
        down: !!stunned,
        aim: mark(),
      };
      traffic.update(dt, threat, camYaw);
      patrol.update(dt, position, !flying && !drop, camera.position.y);
      sound.setRoar(patrol.roar, patrol.above);
      checkpoints.update(
        dt,
        {
          position,
          speed: car?.motion.speed ?? pace,
          grounded: !flying && !aboard && !drop,
          wanted: chasing().stars > 0,
        },
        traffic.vehicles
          .filter((v) => v !== car && Math.abs(v.motion.speed) > 0.5)
          .map((v) => v.position),
      );
      crowd.alarm = army.stars
        ? (gun, [x, z]) =>
            army.fire(
              gun,
              new THREE.Vector3(x, elevation([x, z]) + 0.9, z),
              dt,
              threat,
              false,
            )
        : null;
      crowd.update(
        dt,
        position,
        !car && !flying && !aboard && !drop,
        traffic.vehicles,
        car,
      );
      const stars = wanted,
        blue = special,
        hunted = police.chopper.active;
      unhurt += dt;
      if (unhurt > 5) health = Math.min(1, health + dt * 0.12);
      updateWeapon(dt);
      updateSuspicion(dt);
      // Whoever is on the other side of the fence takes over.
      const inside = inBase(position);
      if (inside && police.stars) army.inherit(police);
      else if (!inside && army.stars) police.inherit(army);
      const caught = forces.map((f) => f.update(dt, threat)).some(Boolean);
      if (caught) arrest();
      else if (army.stars && !raised)
        notify("Allarme alla base: arrivano i militari!");
      else if (raised && police.stars)
        notify("Fuori dalla base: ora ti cercano i carabinieri");
      else if ((stars || raised) && !chasing().stars)
        notify("Ti hanno perso di vista");
      else if (police.blue && !blue) notify("Stella blu: arrivano i GIS!");
      else if (police.chopper.active && !hunted)
        notify("Arriva l'elicottero dei carabinieri!");
      else if (stars && !wanted) notify("Arrivano i carabinieri!");
      else if (blue && !police.blue && !army.stars) notify("I GIS si ritirano");
      else if (police.stars > 1 && wanted === 1) notify("Ora sparano!");
      wanted = police.stars;
      raised = army.stars > 0;
      special = police.blue;
      gunfire.update(dt, struck);
      const { chopper } = police;
      sound.setBlades(
        chopper.active ? loudness(chopper.heli.flight.position, 220) : 0,
      );
      missiles.update(
        dt,
        flying && height > 4 && !craft.failed
          ? craft.group.position.clone().setY(craft.flight.y + 1.2)
          : null,
        police.stars,
      );
      const jet = flying && craft instanceof Plane ? craft : null;
      sound.setJet(
        jet && jet.flight.rotor,
        jet?.lit,
        !!jet && jet.flight.speed < AFTERBURNER,
      );
      if (flying) sound.setRotor(jet ? null : craft.flight.rotor);
      else sound.setEngine(car && !dry(car) ? car.motion.speed : null);
      sound.setHorn(
        car && car.kind !== "cannone" && (honk || down("KeyH"))
          ? car.kind
          : null,
      );
      honk = false;
      if (goal?.delivery) goal.delivery.timeLeft -= dt;
      reachGoal();
      routeClock += dt;
      if (routeClock > 0.5) {
        routeClock = 0;
        updateRoute();
      }
    } else if (!started && !reducedMotion.matches) camYaw += dt * 0.06;
    gem.rotation.y += dt * 2;
    gem.position.y = 7 + Math.sin(now * 0.002) * 0.4;
    updateCamera(dt);
    updateDashboard();
    pointAtDangers();
    world.update(position, clockTime, camera);
    world.fall(paused ? 0 : dt, camera.position);
    if (real) {
      if (Date.now() > weatherDue) void updateWeather();
      if (now - skyClock > 20000) {
        skyClock = now;
        relight();
      }
      if (weather?.storm && !paused && (thunderClock -= dt) < 0) {
        thunderClock = 8 + Math.random() * 20;
        sound.boom(0.15 + Math.random() * 0.3);
      }
    }
    if (now - hudClock > 150) {
      hudClock = now;
      if (!paused) updateCalendar();
      updateHud();
    }
    if (now - radarClock > 60) {
      radarClock = now;
      const speed = Math.abs(car?.motion.speed ?? 0);
      const scale = flying
        ? craft === heli
          ? 0.9 - Math.min(0.55, height * 0.006)
          : 0.6 - Math.min(0.4, Math.abs(craft.flight.speed) * 0.003)
        : 1.5 - Math.min(0.7, speed * 0.022);
      painter.draw(
        radar,
        { center: position, scale, rotation: camYaw - Math.PI },
        marks(),
      );
    }
    renderer.render(scene, camera);
    frames++;
    if (now - fpsClock >= 500) {
      const rate = ((frames - fpsFrames) * 1000) / (now - fpsClock);
      element("fps").textContent = `${Math.round(rate)} fps`;
      fpsClock = now;
      fpsFrames = frames;
    }
    requestAnimationFrame(frame);
  }
  window.addEventListener("resize", resize);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    halt();
    notify("Grafica interrotta. Ricarica la pagina per ripartire.");
  });
  if (simple) setSimple(true);
  resize();
  avatar.group.position.set(position[0], elevation(position), position[1]);
  avatar.group.rotation.y = heading;
  updateCamera(0, true);
  traffic.update(0, { vehicle: null, position, speed: 0 }, camYaw);
  updateHud();
  updateCalendar();
  element("loading").hidden = true;
  openMenu();

  // Read-only telemetry for browser acceptance checks.
  Object.defineProperty(window, "__gambara", {
    get: () => ({
      position: [...position],
      heading: facing(),
      camYaw,
      camDistance,
      height,
      vehicle: car?.kind ?? null,
      speed: car?.motion.speed ?? pace,
      flying,
      aboard,
      seated: aboard && seated,
      helicopter: [...heli.flight.position],
      market: markets.some((m) => m.open),
      mass,
      crowd: crowd.people,
      cycling,
      stunned: !!stunned,
      drop: drop && { ...drop },
      paused,
      pixel,
      simple,
      ratio: renderer.getPixelRatio(),
      light,
      fog,
      real,
      weather,
      distance,
      frames,
      money,
      delivered,
      crashes,
      holes: damage.holes,
      wanted: chasing().stars,
      army: army.stars,
      suspicion: suspicion.level,
      weapon: armoury.held,
      blue: police.blue,
      health,
      craft: flying ? craft.name : null,
      planes: planes.map((p) => [...p.flight.position]),
      fuel: flying ? craft.fuel : (car?.fuel ?? null),
      bullets: { fired: gunfire.fired, hits: gunfire.hits },
      troopers: forces
        .flatMap((f) => f.squad.troopers)
        .map((t) => [...t.position]),
      chopper: police.chopper.active
        ? [...police.chopper.heli.flight.position, police.chopper.heli.flight.y]
        : null,
      patrols: forces
        .flatMap((f) => f.units)
        .map((u) => [...u.vehicle.position]),
      damage: car?.damage ?? 0,
      missiles: { fired: missiles.fired, hits: missiles.hits },
      helicopterDamage: heli.damage,
      helicopterSinking: heli.sinking,
      swimming: inWater(),
      breath,
      fallen: traffic.walkers.filter((w) => w.fall).length,
      shots: { fired: shots.fired, landed: shots.landed },
      goal: goal && {
        name: goal.name,
        point: goal.point,
        delivery: !!goal.delivery,
      },
      routeLength: pathLength(route),
      cars: traffic.drivers.map((d) => ({
        position: [...d.vehicle.position],
        speed: d.speed,
      })),
      people: traffic.walkers.map((w) => [...w.position]),
      train: railway.position && {
        position: railway.position,
        speed: railway.speed,
      },
      board: departures.lines,
      crossings: railway.gates
        .filter((g) => g.gated)
        .map((g) => ({ closed: g.closed, lowered: g.lowered })),
      parked: traffic.vehicles.length - traffic.drivers.length,
      trees: world.treeCount,
      mine: mine && {
        position: [...mine.position],
        heading: mine.motion.heading,
      },
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      insideBoundary: inBoundary(position, data.boundary),
      elevation: elevation(position, footing),
      clearOfBuildings: nav.heightAt(position) === 0,
    }),
  });
  if (import.meta.env.DEV)
    Object.assign(window, {
      __gambaraDev: {
        traffic,
        police,
        army,
        armoury,
        suspicion,
        crowd,
        volley,
        heli,
        planes,
        railway,
        scene,
        offices,
        fuel: world.fuel,
        stock(euros: number, share: number) {
          money = euros;
          (flying ? craft : (car ?? heli)).fuel = share;
        },
        fronts: world.fronts,
        signs: world.signs,
        roadside: world.roadside,
        arrest,
        barracks,
        places,
        place(p: Point, h: number) {
          if (car)
            Object.assign(car.motion, {
              position: [...p],
              heading: h,
              travel: h,
              speed: 0,
            });
          position = [...p];
          heading = camYaw = h;
          traffic.reset();
        },
        /** Pose in the right-hand lane of the drivable road closest to p. */
        lane(p: Point, highway?: string) {
          const near = (e: (typeof graph.edges)[number]) =>
            nearestOnLine(p, [e.a, e.b]);
          const e = graph.edges
            .filter(
              (e) =>
                e.traffic &&
                e.length > 25 &&
                (!highway || e.highway === highway),
            )
            .sort((a, b) => near(a).distance - near(b).distance)[0];
          const o = e.width / 4;
          return {
            point: [
              e.a[0] + e.dir[0] * 4 - e.dir[1] * o,
              e.a[1] + e.dir[1] * 4 + e.dir[0] * o,
            ],
            heading: Math.atan2(e.dir[0], e.dir[1]),
          };
        },
        look(yaw: number, pitch: number) {
          camYaw = yaw;
          camPitch = pitch;
          lookIdle = -1e9;
        },
      },
    });
  requestAnimationFrame(frame);
}

boot().catch((error: unknown) => {
  console.error(error);
  element("loading-text").textContent =
    error instanceof Error
      ? `${error.message} Se il browser non supporta WebGL, prova Edge o Chrome con accelerazione grafica.`
      : "Impossibile avviare il mondo.";
  element("loading").querySelector("h2")!.textContent =
    "Il paese non si è caricato.";
});
