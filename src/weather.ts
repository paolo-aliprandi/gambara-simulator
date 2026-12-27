import type { Point } from "./geo";

export type Weather = {
  name: string;
  /** Degrees Celsius. */
  temperature: number;
  /** Shares of the sky, or of the heaviest there is, from 0 to 1. */
  clouds: number;
  rain: number;
  snow: number;
  fog: boolean;
  storm: boolean;
  /** Metres. */
  visibility: number;
  /** Where the wind blows to, in metres per second. */
  wind: Point;
};

const LATITUDE = 45.25,
  LONGITUDE = 10.29;
const RAD = Math.PI / 180;

/** Height of the sun over Gambara and its bearing from north, in radians. */
export function sunAt(date: Date): { altitude: number; azimuth: number } {
  const days = date.getTime() / 864e5 - 10957.5;
  const g = (357.529 + 0.98560028 * days) * RAD;
  const l =
    (280.459 +
      0.98564736 * days +
      1.915 * Math.sin(g) +
      0.02 * Math.sin(2 * g)) *
    RAD;
  const tilt = 23.439 * RAD;
  const declination = Math.asin(Math.sin(tilt) * Math.sin(l));
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l));
  const hour = (280.4606 + 360.98564737 * days + LONGITUDE) * RAD - ascension;
  const phi = LATITUDE * RAD;
  return {
    altitude: Math.asin(
      Math.sin(phi) * Math.sin(declination) +
        Math.cos(phi) * Math.cos(declination) * Math.cos(hour),
    ),
    azimuth:
      Math.PI +
      Math.atan2(
        Math.sin(hour),
        Math.cos(hour) * Math.sin(phi) - Math.tan(declination) * Math.cos(phi),
      ),
  };
}

/** WMO codes: name, rain, snow. */
const CODES: Record<number, [string, number?, number?]> = {
  0: ["Sereno"],
  1: ["Quasi sereno"],
  2: ["Poco nuvoloso"],
  3: ["Coperto"],
  45: ["Nebbia"],
  48: ["Nebbia gelata"],
  51: ["Pioviggine", 0.15],
  53: ["Pioviggine", 0.25],
  55: ["Pioviggine", 0.35],
  56: ["Pioviggine gelata", 0.2],
  57: ["Pioviggine gelata", 0.35],
  61: ["Pioggia debole", 0.35],
  63: ["Pioggia", 0.6],
  65: ["Pioggia forte", 1],
  66: ["Pioggia gelata", 0.35],
  67: ["Pioggia gelata", 0.8],
  71: ["Neve debole", 0, 0.35],
  73: ["Neve", 0, 0.65],
  75: ["Neve forte", 0, 1],
  77: ["Nevischio", 0, 0.3],
  80: ["Rovesci", 0.45],
  81: ["Rovesci", 0.7],
  82: ["Rovesci forti", 1],
  85: ["Rovesci di neve", 0, 0.5],
  86: ["Rovesci di neve", 0, 1],
  95: ["Temporale", 0.8],
  96: ["Temporale con grandine", 0.9],
  99: ["Temporale con grandine", 1],
};

export type Report = {
  temperature_2m: number;
  weather_code: number;
  cloud_cover: number;
  visibility: number | null;
  wind_speed_10m: number;
  wind_direction_10m: number;
};
export function readReport(r: Report): Weather {
  const [name, rain = 0, snow = 0] = CODES[r.weather_code] ?? ["Variabile"];
  // Winds are named after where they come from.
  const to = (r.wind_direction_10m + 180) * RAD;
  return {
    name,
    temperature: r.temperature_2m,
    clouds: Math.max(r.cloud_cover / 100, rain || snow ? 0.85 : 0),
    rain,
    snow,
    fog: r.weather_code === 45 || r.weather_code === 48,
    storm: r.weather_code >= 95,
    visibility: r.visibility ?? 20000,
    wind: [Math.sin(to) * r.wind_speed_10m, -Math.cos(to) * r.wind_speed_10m],
  };
}

/** Weather in Gambara now, by Open-Meteo. */
export async function fetchWeather(): Promise<Weather> {
  const query = new URLSearchParams({
    latitude: String(LATITUDE),
    longitude: String(LONGITUDE),
    current:
      "temperature_2m,weather_code,cloud_cover,visibility,wind_speed_10m,wind_direction_10m",
    wind_speed_unit: "ms",
  });
  const response = await fetch(
    `https://api.open-meteo.com/v1/forecast?${query}`,
    { signal: AbortSignal.timeout(10000) },
  );
  if (!response.ok) throw new Error(`Open-Meteo: ${response.status}`);
  const { current } = (await response.json()) as { current?: Report };
  if (typeof current?.weather_code !== "number")
    throw new Error("Open-Meteo: risposta non valida");
  return readReport(current);
}
