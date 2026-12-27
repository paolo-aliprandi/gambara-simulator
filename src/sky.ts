import * as THREE from "three";
import { sunAt, type Weather } from "./weather";

export type Light = "day" | "evening" | "night";
type Colours = "low" | "high" | "range" | "above" | "below" | "sun";
export type Look = Record<Colours, THREE.Color> & {
  ambient: number;
  power: number;
  /** Towards the sun, or the moon. */
  from: THREE.Vector3;
  haze: [near: number, far: number];
  /** Whether the mountains show. */
  mountains: boolean;
  /** Share of the clouds, and how dark they are. */
  clouds: number;
  gloom: number;
  stars: boolean;
  /** Street lights: glow of the bulbs and of the ground below. */
  bulbs: number;
  pools: THREE.Color | null;
  /** Lights of the cars. */
  lamps: boolean;
  rain: number;
  snow: number;
  wind: [number, number];
};

type Preset = Record<Colours | "fog" | "overcast", string> & {
  ambient: number;
  power: number;
  from: [number, number, number];
};
const LIGHTS: Record<Light, Preset> = {
  day: {
    low: "#dce7e6",
    high: "#5e9fd0",
    fog: "#cdd1d1",
    overcast: "#b4bcc1",
    range: "#ffffff",
    above: "#eaf3ff",
    below: "#b5aa8c",
    ambient: 2.5,
    sun: "#fff0d2",
    power: 2.3,
    from: [-0.5, 0.74, 0.45],
  },
  evening: {
    low: "#eeb489",
    high: "#58668f",
    fog: "#a89a98",
    overcast: "#85838c",
    range: "#c9a0a0",
    above: "#c9b3c4",
    below: "#6b5f55",
    ambient: 1.5,
    sun: "#ff9d5c",
    power: 1.9,
    from: [-0.86, 0.36, 0.36],
  },
  /** By moonlight. */
  night: {
    low: "#1d2740",
    high: "#070b1a",
    fog: "#2b3039",
    overcast: "#191d27",
    range: "#2c3654",
    above: "#7f95cc",
    below: "#2b2c38",
    ambient: 1.5,
    sun: "#a9bdf0",
    power: 0.9,
    from: [0.55, 0.5, -0.67],
  },
};
export const MOON = new THREE.Vector3(...LIGHTS.night.from).normalize();
const POOLS = { evening: "#8a6a30", night: "#b98a40" };
const CLEAR: [number, number] = [260, 2300];
const { lerp, smoothstep, clamp } = THREE.MathUtils;

/** Light as chosen in the menu, with thick fog as in winter on the plain. */
export function chosen(light: Light, fog: boolean): Look {
  const l = LIGHTS[light];
  const c = (hex: string) => new THREE.Color(hex);
  const low = fog ? l.fog : l.low;
  return {
    low: c(low),
    high: c(fog ? low : l.high),
    range: c(l.range),
    above: c(fog ? low : l.above),
    below: c(l.below),
    sun: c(l.sun),
    ambient: l.ambient * (fog ? (light === "night" ? 4 : 1.15) : 1),
    power: fog ? Math.min(0.2, l.power) : l.power,
    from: new THREE.Vector3(...l.from).normalize(),
    haze: fog ? [2, 45] : CLEAR,
    mountains: !fog,
    clouds: fog ? 0 : 1,
    gloom: 0,
    stars: light === "night" && !fog,
    bulbs: light === "night" ? 2 : light === "evening" || fog ? 1.4 : 0,
    pools: light === "day" ? null : c(POOLS[light]),
    lamps: light !== "day" || fog,
    rain: 0,
    snow: 0,
    wind: [0, 0],
  };
}

const DEGREE = Math.PI / 180;
/** Light at the given moment under the given weather; none is a fair day. */
export function natural(date: Date, weather: Weather | null): Look {
  const { altitude, azimuth } = sunAt(date);
  const height = altitude / DEGREE;
  // Night, sunset and day melt into one another as the sun climbs.
  const dusk = smoothstep(height, -9, 0);
  const day = smoothstep(height, 1, 14);
  const { night, evening, day: noon } = LIGHTS;
  const mix = (key: keyof typeof night & (Colours | "fog" | "overcast")) =>
    new THREE.Color(night[key])
      .lerp(new THREE.Color(evening[key]), dusk)
      .lerp(new THREE.Color(noon[key]), day);
  const blend = (key: "ambient" | "power") =>
    lerp(lerp(night[key], evening[key], dusk), noon[key], day);

  const clouds = weather?.clouds ?? 0.4;
  const fog = weather?.fog ?? false;
  const { rain = 0, snow = 0, visibility = 20000 } = weather ?? {};
  // A few clouds hardly dim the sun, a covered sky does away with it.
  const cover = smoothstep(clouds, 0.45, 1);
  const grey = mix(fog ? "fog" : "overcast");
  const veil = fog ? 1 : cover;
  const low = mix("low").lerp(grey, veil);
  const high = mix("high").lerp(
    fog ? grey : grey.clone().multiplyScalar(0.82),
    veil,
  );
  // The moon takes over once the sun is well down: neither shines in between.
  const byDay = height > -3;
  const strength = byDay
    ? smoothstep(height, -3, 3)
    : smoothstep(-height, 3, 9);
  const up = Math.max(altitude, 5 * DEGREE);
  const far = fog
    ? clamp(visibility, 60, 250)
    : clamp(visibility / 4, 150, lerp(CLEAR[1], 700, Math.max(rain, snow)));
  return {
    low,
    high,
    range: mix("range").lerp(low, veil * 0.6),
    above: mix("above").lerp(grey, veil * 0.5),
    below: mix("below"),
    sun: mix("sun"),
    ambient:
      blend("ambient") * lerp(1, fog ? lerp(2.5, 1.15, dusk) : 1.1, veil),
    power: blend("power") * strength * lerp(1, 0.08, veil),
    from: byDay
      ? new THREE.Vector3(
          Math.sin(azimuth) * Math.cos(up),
          Math.sin(up),
          -Math.cos(azimuth) * Math.cos(up),
        )
      : MOON.clone(),
    haze: [Math.min(CLEAR[0], far * 0.12), far],
    mountains: !fog && !rain && !snow && visibility > 10000,
    clouds: fog ? 0 : Math.min(1, clouds * 1.3),
    gloom: cover,
    stars: height < -6 && !fog && clouds < 0.7,
    bulbs: height < 0 ? lerp(2, 1.4, dusk) : 0,
    pools:
      height < 0
        ? new THREE.Color(POOLS.night).lerp(
            new THREE.Color(POOLS.evening),
            dusk,
          )
        : null,
    lamps: height < 4 || fog || rain > 0 || snow > 0,
    rain,
    snow,
    wind: weather?.wind ?? [0, 0],
  };
}
