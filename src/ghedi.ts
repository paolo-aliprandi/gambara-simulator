import { FRONT_STYLES } from "./bank-styles";
import type { Style } from "./buildings";
import { retouchGhediServices, SERVICE_STYLES } from "./ghedi-services";
import { AIRBASE_STYLES, retouchGhediAirbase } from "./ghedi-airbase";
import { CAPIROLA_STYLES } from "./ghedi-capirola";
import { retouchGhediCemetery } from "./ghedi-cemetery";
import { LIDL, LIDL_ANNEX, retouchLidl } from "./ghedi-lidl";
import { RETAIL_PARK } from "./ghedi-mcdonalds";
import { DECKS, RAMPS } from "./earthworks";
import { nearestOnLine, type Point } from "./geo";
import { addGhediTracks } from "./railway";
import { FAMILA_ARCADE, FAMILA_HALL } from "./supermarkets";
import type { WorldData } from "./types";

/** Names on OpenStreetMap that other towns have too, or that say too little. */
const NAMES: Record<string, string> = {
  Italmark: "Italmark di Ghedi",
  "McDonald's": "McDonald's di Ghedi",
  "Poste Italiane": "Poste Italiane di Ghedi",
  Unicredit: "Unicredit di Ghedi",
  Carabinieri: "Carabinieri di Ghedi",
  // The brand changed since the survey.
  INDIPENDENT: "Sia Fuel di Ghedi",
  "Cinema teatro Gabbiano": "Cinema teatro Il Gabbiano",
  "Punto acqua": "Punto acqua di Ghedi",
  "Chiesa di San Giovanni Battista (o della Campagnola)":
    "Chiesa di San Giovanni Battista della Campagnola",
};
const TYPES: Record<string, string> = {
  post_office: "post",
  cafe: "bar",
  pub: "bar",
  ice_cream: "bar",
};
/** Places of the map to leave out. */
const DROPPED = new Set([
  "Saloon",
  "Distributore sigarette",
  "Municipio di Ghedi",
]);
/** Where to stand, for places whose point is far from any road. */
const POINTS: Record<string, Point> = {
  "Fienil Nuovo": [-3135, -22100],
  Lidl: [-1401, -17112],
  "Carabinieri di Ghedi": [-1440.5, -16393],
};
/** What OpenStreetMap lacks: name, x, z of a point outdoors, type. */
export const PLACES: [string, number, number, string][] = [
  ["Municipio di Ghedi", -1279.8, -16273.5, "townhall"],
  ["Loggetta delle Grida", -1316, -16256.5, "monument"],
  ["Villa Mondella", -1383, -16383, "monument"],
  ["Cimitero di Ghedi", -852, -16888, "cemetery"],
  ["Stazione di Ghedi", -1024, -17144, "monument"],
  ["Fermata bus Piazza Roma, Ghedi", -1234.6, -16268.9, "monument"],
  ["Mercato di Ghedi, Piazza Roma", -1220, -16353, "monument"],
  ["Torre dell'acquedotto di Ghedi", -1357.5, -16958, "monument"],
  ["Istituto Vincenzo Capirola", -1269, -15864, "school"],
  ["Asilo comunale di Ghedi", -1241, -15921, "school"],
  ["Esso di Ghedi", -2191, -17940, "fuel"],
  ["IP Via Garibaldi, Ghedi", -1688, -16156, "fuel"],
  ["Retitalia di Ghedi", -2546, -18290, "fuel"],
  ["IP Tangenziale di Ghedi", -3130, -16575, "fuel"],
  ["Piscina comunale di Ghedi", -2119, -15998, "service"],
  ["Monumento ai Caduti di Ghedi", -1202.7, -16371.5, "monument"],
  ["Monumento all'Aeronautica, Ghedi", -1481.6, -16196.6, "monument"],
  ["Fontana di Piazza Roma, Ghedi", -1211, -16277.5, "monument"],
  ["Aeroporto di Ghedi", -1812, -20012, "monument"],
  ["Base di Ghedi: ingresso", -856, -20296, "monument"],
  ["Base di Ghedi: hangar", -1450, -20318, "monument"],
  ["Base di Ghedi: caserme", -1150, -19600, "monument"],
  ["Base di Ghedi: deposito munizioni", -1505, -21262, "monument"],
];
/** Buildings dressed by hand in ghedi-sites.ts. */
const bare = (wall: string, more: Partial<Style> = {}): Style => ({
  wall,
  brick: false,
  windows: "none",
  ...more,
});
const TILES = "#a9705a",
  BRICK = "#b98a6c",
  CREAM = "#eadfba",
  WHITE = "#ebe6d9",
  YELLOW = "#e6c477";
export const HANDMADE: Record<string, Style> = {
  ...FRONT_STYLES.ghedi,
  ...AIRBASE_STYLES,
  ...Object.fromEntries(
    SERVICE_STYLES.map(([id, wall, roof]) => [
      id,
      bare(wall, { flat: true, roof, brick: roof === "#97938b" }),
    ]),
  ),
  [FAMILA_HALL]: bare("#cc9468", { flat: true, roof: "#8d9791" }),
  [FAMILA_ARCADE]: bare("#cc9468", { flat: true, roof: "#a9a497" }),
  [LIDL]: bare("#ecedea", { flat: true, roof: "#dcdbd3" }),
  [LIDL_ANNEX]: bare("#ecedea", { flat: true, roof: "#9b9d9a" }),
  "gh-v8042": bare(BRICK, { brick: true, flat: true, roof: TILES }),
  "gh-v2864": bare(BRICK, { brick: true, roof: TILES }),
  "gh-v4257": bare(BRICK, { brick: true, roof: TILES }),
  "gh-v4621": bare(BRICK, { brick: true, roof: TILES }),
  "gh-v8476": bare(BRICK, { brick: true, roof: TILES }),
  "gh-v5377": bare(BRICK, { brick: true, roof: TILES }),
  "gh-v3109": bare(BRICK, { brick: true, roof: TILES }),
  "gh-v7238": bare(CREAM, { flat: true, roof: TILES }),
  "gh-v8601": bare(CREAM, { roof: TILES }),
  "gh-v223": bare(CREAM, { roof: TILES }),
  "gh-v2086": bare(CREAM, { roof: TILES }),
  "gh-v6428": bare(CREAM, { roof: TILES }),
  "gh-v6810": bare(CREAM, { roof: TILES }),
  "gh-v6819": bare("#b3a08a", { flat: true, roof: "#a8937c" }),
  "gh-v5065": bare(WHITE, { roof: TILES }),
  "gh-v7557": bare(WHITE, { roof: TILES }),
  "gh-v5905": bare("#b5603f", { brick: true, flat: true, roof: "#8c8b87" }),
  "gh-v2277": bare("#b5603f", { brick: true, flat: true, roof: "#8c8b87" }),
  "gh-v3392": bare(YELLOW, { roof: TILES }),
  "gh-v8713": bare(YELLOW, { roof: TILES }),
  "gh-v8553": bare(YELLOW, { roof: TILES }),
  "gh-v8156": bare(YELLOW, { roof: TILES }),
  "gh-v1356": bare("#ecd38e", { roof: "#8a6350" }),
  "gh-v9147": bare("#cf9d78", { flat: true, roof: "#b98d78" }),
  "gh-v5776": bare("#cf9d78", { flat: true, roof: "#b98d78" }),
  "gh-v8957": bare("#dfab3f", { flat: true, roof: "#c6c5bf" }),
  "gh-v7703": bare("#e3bd72", { roof: "#96614a" }),
  "gh-v3369": bare(WHITE, { roof: "#96614a" }),
  "gh-v4060": bare("#8d9464", { flat: true, roof: "#a5a49d" }),
  "gh-mcdonalds": bare("#dcdad3", { flat: true, roof: "#e9e9e4" }),
  "gh-retail": bare("#43484c", { flat: true, roof: "#e6e7e2" }),
  ...Object.fromEntries(
    Object.entries(CAPIROLA_STYLES).map(([id, { wall, roof }]) => [
      id,
      bare(wall, { flat: true, roof }),
    ]),
  ),
};
/** Eaves, where photographs give another height than the survey. */
const HEIGHTS: Record<string, string> = {
  "gh-v8042": "19.6",
  "gh-v7238": "9",
  "gh-v5065": "7.6",
  "gh-v5905": "7.6",
  "gh-v3392": "7.5",
  "gh-v1356": "7.5",
  "gh-v9147": "8.2",
  "gh-v8957": "7",
  "gh-v8645": "7",
};

/** Before the Madonna del Caravaggio there are only low stones on Street View. */
const CHURCHYARD_FENCE = "gh-f27510";

/** Surfaces surveyed on the flyovers, which are drawn with their pavements. */
const ON_FLYOVERS = new Set(
  "d313 d412 d1817 d716 d1855 d1206 d1756 d1908 w492 w4769 w29 w222"
    .split(" ")
    .map((id) => `gh-${id}`),
);
/** Ramps at the doors of the Capirola, surveyed as crossings. */
const SCHOOL_RAMPS = new Set(["gh-w5877", "gh-w4658"]);
/** Trees in the way of a flyover or of the banks up to it. */
const cleared = (p: Point) =>
  DECKS.slice(4).some(
    ({ a, b }) =>
      nearestOnLine(p, [
        [a[0], a[1]],
        [b[0], b[1]],
      ]).distance < 8,
  ) ||
  RAMPS.slice(-6).some(
    (line) =>
      nearestOnLine(
        p,
        line.map(([x, z]): Point => [x, z]),
      ).distance < 6,
  );

export function retouchGhedi(town: WorldData) {
  addGhediTracks(town);
  retouchGhediCemetery(town);
  retouchGhediAirbase(town);
  retouchLidl(town);
  retouchGhediServices(town);
  town.features = town.features.filter(
    (f) => f.id !== CHURCHYARD_FENCE && !ON_FLYOVERS.has(f.id),
  );
  town.features.push(...RETAIL_PARK);
  for (const f of town.features)
    if (SCHOOL_RAMPS.has(f.id)) f.tags = { surface: "path" };
  town.trees = town.trees.filter((p) => !cleared(p));
  for (const f of town.features) f.tags.height = HEIGHTS[f.id] ?? f.tags.height;
  town.places = town.places
    .filter((p) => !DROPPED.has(p.name))
    .map((p) => {
      const name = NAMES[p.name] ?? p.name;
      // A courier, not one of the post offices one can travel between.
      const type = name === "Mail Boxes Etc." ? "shop" : TYPES[p.type];
      return {
        ...p,
        name,
        type: type ?? p.type,
        point: POINTS[name] ?? p.point,
      };
    });
}
