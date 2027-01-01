import { FRONT_STYLES, paveForecourts } from "./bank-styles";
import type { Style } from "./buildings";
import { pointInRing, type Point } from "./geo";
import { retouchIsorellaCemetery } from "./isorella-cemetery";
import { clearTracks } from "./railway";
import type { WorldData } from "./types";

/** Names on OpenStreetMap that other towns have too, or that say too little. */
const NAMES: Record<string, string> = {
  "Chiesa di San Rocco": "Chiesa di San Rocco, Isorella",
  Italmark: "Italmark Isorella",
  trattore: "Trattore di Isorella",
  Polimabulatori: "Poliambulatori di Isorella",
  "Punto Acqua": "Punto Acqua di Isorella",
  "Comando Stazione Carabinieri di Isorella": "Carabinieri di Isorella",
};
const TYPES: Record<string, string> = {
  post_office: "post",
  cafe: "bar",
  pub: "bar",
  ice_cream: "bar",
  attraction: "monument",
};
/** The town hall and the library moved to Via Garibaldi: placed by hand. */
const DROPPED = new Set([
  "Municipio",
  "Municipio di Isorella",
  "Biblioteca Comunale di Isorella",
]);
/** Where to stand, for places whose point is indoors or on something. */
const POINTS: Record<string, Point> = {
  "Italmark Isorella": [2066, -6543.2],
  "Punto Acqua di Isorella": [2606.2, -5889.6],
};
/** What OpenStreetMap lacks: name, x, z of a point outdoors, type. */
export const PLACES: [string, number, number, string][] = [
  ["Municipio di Isorella", 2175, -5945.5, "townhall"],
  ["Biblioteca Comunale di Isorella", 2170.5, -5941.5, "library"],
  ["Vecchio municipio, Piazza Roma", 2246, -5970, "townhall"],
  ["Chiesa di San Giovanni Bosco", 2419, -5643, "place_of_worship"],
  ["Santa Maria in Valbona", 1963, -6163.5, "place_of_worship"],
  ["Poste Italiane di Isorella", 2383, -6137, "post"],
  ["Banca Cremasca e Mantovana di Isorella", 2631.6, -6072, "bank"],
  ["Intesa Sanpaolo di Isorella", 2309.8, -6012.4, "bank"],
  ["Cassa Padana di Isorella", 2206, -5980.5, "bank"],
  ["Costantin di Isorella", 2362, -5609.5, "fuel"],
  ["IP di Isorella", 2938, -6717, "fuel"],
  ["Farmacia Losio di Isorella", 2337.9, -5678.8, "pharmacy"],
  ["Scuola primaria Vittorino Chizzolini", 2572.3, -6400, "school"],
  ["Scuola media Vittorio Bachelet", 2514, -6300, "school"],
  ["Scuola dell'infanzia Annetta Zanaboni", 2267.5, -6065, "school"],
  ["Palestra comunale di Isorella", 2230, -5911, "sports_centre"],
  ["Centro Sportivo Don Battista Colosio", 2774, -6482, "sports_centre"],
  ["Monumento agli Alpini di Isorella", 2613, -5964, "monument"],
  ["Monumento all'A.V.I.S. di Isorella", 2545, -6078, "monument"],
  ["Monumento all'Artigliere e Santa Barbara", 2609, -6081, "monument"],
  ["Monumento all'Autiere", 2253, -5987, "monument"],
  ["Bar Grandi", 2295, -5985, "bar"],
  ["Parco Alpini", 2592.6, -5899.9, "monument"],
  ["Croce di Sant'Anastasio", 2870, -3994, "monument"],
  ["Cimitero di Isorella", 2050, -5556, "cemetery"],
];
/** Flats over the post office. */
const SAND = "#cabfad";
const bare = (wall: string, more: Partial<Style> = {}): Style => ({
  wall,
  brick: false,
  windows: "none",
  ...more,
});
const PLASTER = "#e3d3b8",
  OCHRE = "#dfbd86",
  SKY = "#86b7e6",
  YELLOW = "#dcae52",
  TILES = "#a9705a",
  WHITE = "#f1efe8",
  METAL = "#b9bdbc",
  CONCRETE = "#cfcdc6";
/** Buildings dressed by hand in isorella-sites.ts. */
export const HANDMADE: Record<string, Style> = {
  ...FRONT_STYLES.isorella,
  "is-italmark": bare("#e9eae7", { flat: true, roof: "#dcded9" }),
  "is-italmark-front": bare("#8f9599", { flat: true, roof: "#d3d5d1" }),
  "is-v1488": bare("#4a4b4e", { roof: "#77736a" }),
  "is-v1086": bare("#4a4b4e", { roof: "#77736a" }),
  "is-v204": bare("#dc9d68", { roof: "#77736a" }),
  "is-v888": bare(SKY, { roof: TILES }),
  "is-v755": bare(SKY, { roof: TILES }),
  "is-v2917": bare(YELLOW, { roof: "#7a5240" }),
  "is-v1783": bare(YELLOW, { roof: "#7a5240" }),
  "is-v393": bare(YELLOW, { roof: "#7a5240" }),
  "is-v2840": bare(SAND),
  "is-v2346": bare(SAND),
  "is-v2258": bare(SAND),
  "is-v2528": bare(SAND),
  "is-v2107": bare(PLASTER, { roof: TILES }),
  "is-v120": bare(PLASTER, { roof: TILES }),
  "is-v517": bare(PLASTER, { roof: TILES }),
  "is-v521": bare(PLASTER, { roof: TILES }),
  "is-v1912": bare(PLASTER, { roof: TILES }),
  "is-v2274": bare(PLASTER, { roof: TILES }),
  "is-v2523": bare(PLASTER, { flat: true, roof: TILES }),
  "is-v994": bare("#d3c8b4", { flat: true, roof: "#c9c0ad" }),
  "is-v1902": bare(OCHRE, { flat: true, roof: TILES }),
  "is-v671": bare(OCHRE, { flat: true, roof: TILES }),
  "is-v3159": bare(WHITE, { roof: TILES }),
  "is-v1028": bare(WHITE, { roof: TILES }),
  "is-v68": bare("#cbb092", { roof: TILES }),
  "is-v2039": bare(WHITE, { flat: true, roof: METAL }),
  "is-v19": bare(WHITE, { flat: true, roof: METAL }),
  "is-v1376": bare("#47494d", { flat: true, roof: METAL }),
  "is-v33": bare("#cf9670", { brick: true, roof: "#b87f62" }),
  "is-v1239": bare("#cf9670", { brick: true, roof: "#a88a76" }),
  "is-v1373": bare("#eceae4", { roof: "#a5806a" }),
  "is-v2735": bare("#eeece5", { flat: true, roof: METAL }),
  "is-v1764": bare(CONCRETE, { flat: true, roof: METAL }),
  "is-v513": bare(CONCRETE, { flat: true, roof: METAL }),
  "is-v610": bare(CONCRETE, { flat: true, roof: METAL }),
  "is-v974": bare(CONCRETE, { flat: true, roof: METAL }),
  "is-v992": bare(CONCRETE, { flat: true, roof: METAL }),
  "is-v1114": bare("#eeece5", { flat: true, roof: METAL }),
  "is-v2017": bare("#ddd6a8", { flat: true, roof: METAL }),
};
export const ITALMARK: Point[] = [
  [2013.5, -6555.5],
  [2049.5, -6565],
  [2064.5, -6514.5],
  [2028, -6503.5],
];
/** Glazed front of the same shop, under the sign. */
export const ITALMARK_FRONT: Point[] = [
  [2051.7, -6558.4],
  [2057, -6560],
  [2066.6, -6529.1],
  [2060.8, -6527.4],
];
const ITALMARK_YARD: Point[] = [
  [2001, -6561],
  [2030, -6574],
  [2022, -6592],
  [2045, -6597],
  [2060, -6594],
  [2068, -6575],
  [2080, -6541],
  [2086.5, -6518],
  [2083, -6508],
  [2073, -6500],
  [2077, -6486],
  [2077, -6474],
  [2068.5, -6472],
  [2068.5, -6496],
  [2055, -6494.5],
  [2012, -6499.5],
  [2004, -6530],
];

export type Span = {
  rail: "steel" | "guardrail" | "wood";
  /** Both sides, from bank to bank. */
  sides: [[Point, Point], [Point, Point]];
  /** What to walk on, where the survey has only water. */
  deck?: "asphalt" | "path";
};
/** Bridges over the Naviglio and the ditches; sides from the survey. */
export const SPANS: Span[] = [
  // Via Dante
  {
    rail: "steel",
    sides: [
      [
        [2236.0, -6191.7],
        [2242.1, -6193.5],
      ],
      [
        [2237.1, -6185.7],
        [2243.1, -6187.4],
      ],
    ],
  },
  // Via Corte Ugone
  {
    rail: "guardrail",
    sides: [
      [
        [2122.4, -6574.5],
        [2128.1, -6576.6],
      ],
      [
        [2124.3, -6568.4],
        [2130.1, -6570.5],
      ],
    ],
  },
  // Ponte dei Marine
  {
    rail: "steel",
    sides: [
      [
        [2335.3, -5764.6],
        [2345.8, -5767.2],
      ],
      [
        [2340.1, -5744.3],
        [2351.9, -5747.3],
      ],
    ],
  },
  // Ponte Grande
  {
    rail: "steel",
    sides: [
      [
        [2259.1, -6019.1],
        [2270.5, -6025.7],
      ],
      [
        [2263.6, -6005.8],
        [2274.1, -6011.8],
      ],
    ],
  },
  // Ponte della Chiesa
  {
    rail: "steel",
    sides: [
      [
        [2298.0, -5895.4],
        [2308.1, -5894.5],
      ],
      [
        [2300.2, -5889.8],
        [2310.3, -5888.8],
      ],
    ],
  },
  // Via Prati
  {
    rail: "guardrail",
    sides: [
      [
        [2519.4, -5570.1],
        [2513.1, -5567.3],
      ],
      [
        [2517.5, -5574.4],
        [2511.6, -5571.8],
      ],
    ],
  },
  // Via Prati
  {
    rail: "guardrail",
    sides: [
      [
        [2623.7, -5263.0],
        [2616.6, -5261.6],
      ],
      [
        [2623.3, -5271.4],
        [2616.3, -5270.0],
      ],
    ],
  },
  {
    rail: "guardrail",
    sides: [
      [
        [2822.3, -4215.8],
        [2829.4, -4218.1],
      ],
      [
        [2825.8, -4211.7],
        [2832.8, -4213.9],
      ],
    ],
    deck: "asphalt",
  },
  {
    rail: "guardrail",
    sides: [
      [
        [2694.1, -4924.4],
        [2701.9, -4922.2],
      ],
      [
        [2695.6, -4920.3],
        [2703.2, -4918.2],
      ],
    ],
  },
  // Via Corte Ugone
  {
    rail: "guardrail",
    sides: [
      [
        [2110.3, -6608.5],
        [2116.4, -6613.1],
      ],
      [
        [2112.9, -6603.8],
        [2118.8, -6608.3],
      ],
    ],
  },
  // Via Collani
  {
    rail: "steel",
    sides: [
      [
        [2234.3, -6223.7],
        [2228.3, -6221.6],
      ],
      [
        [2233.0, -6228.5],
        [2226.9, -6226.4],
      ],
    ],
    deck: "asphalt",
  },
  // Cycle path
  {
    rail: "wood",
    sides: [
      [
        [2406.4, -5509.8],
        [2418.1, -5513.2],
      ],
      [
        [2407.1, -5507.3],
        [2418.8, -5510.6],
      ],
    ],
  },
  {
    rail: "steel",
    sides: [
      [
        [2208.7, -6308.9],
        [2202.8, -6307.0],
      ],
      [
        [2206.2, -6317.2],
        [2200.8, -6315.4],
      ],
    ],
  },
  // Via Salvo D'Acquisto
  {
    rail: "steel",
    sides: [
      [
        [2189.2, -6370.0],
        [2183.6, -6368.3],
      ],
      [
        [2186.1, -6378.5],
        [2180.5, -6376.7],
      ],
    ],
  },
  // Footbridge over both canals
  {
    rail: "steel",
    sides: [
      [
        [2142.5, -6418],
        [2155.9, -6421.9],
      ],
      [
        [2142.9, -6415.4],
        [2156.8, -6419.4],
      ],
    ],
    deck: "path",
  },
  {
    rail: "steel",
    sides: [
      [
        [2164.9, -6424.6],
        [2170.5, -6426.4],
      ],
      [
        [2165.7, -6422.1],
        [2171.3, -6424.0],
      ],
    ],
    deck: "path",
  },
  // Vicolo Belvedere
  {
    rail: "steel",
    sides: [
      [
        [2462.5, -5820.3],
        [2468.5, -5820.3],
      ],
      [
        [2464.5, -5811.7],
        [2470, -5812.7],
      ],
    ],
  },
];

/** Eaves, where photographs give another height than the survey. */
const HEIGHTS: Record<string, string> = {
  "is-v755": "12",
  "is-v2917": "3.4",
  "is-v1783": "2.9",
  "is-v2523": "13",
  "is-v2107": "11",
  "is-v994": "20",
  "is-v1902": "16",
  "is-v671": "18.4",
  "is-v1028": "9.3",
  "is-v2039": "9.6",
  "is-v19": "9.6",
  "is-v33": "4.8",
  "is-v1239": "3.6",
  "is-v1373": "3.3",
  "is-v968": "7",
  "is-v82": "7",
  "is-v2353": "7.6",
  "is-v2436": "7.6",
};
/** Surveyed as porches, but with rooms at street level. */
const CLOSED = new Set(["is-v1376", "is-v19", "is-v1028"]);
const GUN_BED: Point[] = [
  [2240.6, -5991.3],
  [2248.3, -5992.4],
  [2251.2, -5990],
  [2253, -5986.4],
  [2251.6, -5984.8],
  [2244.6, -5985.4],
];
/** The step in front of Santa Maria in Valbona, surveyed as a wall. */
const STEP = "is-f12";

export function retouchIsorella(town: WorldData) {
  clearTracks(town);
  paveForecourts("isorella", town);
  retouchIsorellaCemetery(town);
  town.features = town.features.filter((f) => f.id !== STEP);
  // Oleanders beside the same chapel, lower than a tree.
  town.trees = town.trees.filter(
    (p) =>
      Math.hypot(p[0] - 1960.5, p[1] + 6158.6) > 7 &&
      !pointInRing(p, ITALMARK_YARD),
  );
  town.trees.push([2052.3, -6563.4], [2064.8, -6523.3]);
  // Built after the regional survey, traced on the orthophoto.
  const shop = (id: string, ring: Point[], height: string) =>
    town.features.push({
      id,
      kind: "building",
      tags: { building: "retail", height },
      polygons: [[[...ring, ring[0]]]],
    });
  const paved = (id: string, ring: Point[], surface: string) =>
    town.features.push({
      id,
      kind: "surface",
      tags: { surface },
      polygons: [[[...ring, ring[0]]]],
    });
  shop("is-italmark", ITALMARK, "7.2");
  shop("is-italmark-front", ITALMARK_FRONT, "8.4");
  paved("is-italmark-yard", ITALMARK_YARD, "parking");
  paved("is-piazza-roma-bed", GUN_BED, "gravel");
  for (const [i, { deck, sides }] of SPANS.entries())
    if (deck)
      paved(`is-deck-${i}`, [...sides[0], ...[...sides[1]].reverse()], deck);
  for (const f of town.features) {
    f.tags.height = HEIGHTS[f.id] ?? f.tags.height;
    if (CLOSED.has(f.id)) delete f.tags.open;
  }
  town.places = town.places
    .filter((p) => !DROPPED.has(p.name))
    .map((p) => {
      const name = NAMES[p.name] ?? p.name;
      const point = POINTS[name] ?? p.point;
      return { ...p, name, point, type: TYPES[p.type] ?? p.type };
    });
}
