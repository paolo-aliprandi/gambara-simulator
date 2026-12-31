import { FRONT_STYLES } from "./bank-styles";
import type { Style } from "./buildings";
import type { Point } from "./geo";
import { clearTracks } from "./railway";
import type { WorldData } from "./types";

const NAMES: Record<string, string> = {
  "Comune di Remedello": "Municipio di Remedello",
  "chiesa di San Lorenzo Martire": "Chiesa di San Lorenzo Martire, Remedello",
  Ip: "IP di Remedello",
  "Scuole elementari": "Scuole elementari di Remedello",
  "Comunale della Piazza": "Farmacia Comunale della Piazza",
};
const TYPES: Record<string, string> = {
  post_office: "post",
  cafe: "bar",
  pub: "bar",
  ice_cream: "bar",
};
/** The stations are listed with the villages' names on the map. */
const DROPPED = new Set(["Piazzale Scuole", "Remedello"]);
export const PLACES: [string, number, number, string][] = [
  ["Municipio di Remedello", 6168.5, -2627.5, "townhall"],
  ["Piazza Bonsignori, Remedello", 6158, -2640, "monument"],
  ["Museo Civico di Remedello", 6114.5, -2636.5, "monument"],
  ["Monumento ai Caduti di Remedello", 6119, -2625.5, "monument"],
  ["Stazione di Remedello Sopra", 6698.5, -2583, "monument"],
  ["Stazione di Remedello Sotto", 7422.5, -243.5, "monument"],
  ["Torre Civica di Remedello Sotto", 6913.5, -573, "monument"],
  ["Chiesa dei Morti del Gandino", 7421.5, -3024.8, "place_of_worship"],
  ["Intesa Sanpaolo di Remedello", 5900.4, -2639, "bank"],
  ["Poste Italiane di Remedello", 6135, -2630.5, "post"],
  ["Teatro di Remedello", 6234, -2813, "theatre"],
  ["Cimitero di Remedello", 6688, -3054, "cemetery"],
  ["Biblioteca di Remedello Sotto", 7119, -565, "library"],
  ["Scuola dell'infanzia di Remedello Sotto", 7112, -526, "school"],
];
const bare = (wall: string, more: Partial<Style> = {}): Style => ({
  wall,
  brick: false,
  windows: "none",
  ...more,
});
const HIDDEN: Style = { wall: "#ffffff", skip: true };
const OCHRE = "#e5b562",
  LORENZO = "#ecc67c",
  DONATO = "#a87b52",
  GANDINO = "#d6cfc2",
  TILES = "#a9654a";
/** Dressed by hand in remedello-square.ts and remedello-sites.ts. */
export const HANDMADE: Record<string, Style> = {
  ...FRONT_STYLES.remedello,
  "re-v775": bare("#dd5a36", { roof: "#8a6250" }),
  "re-v2039": bare("#efe9da", { roof: "#b07a5c" }),
  "re-v2672": bare("#f4f1e8", { flat: true, roof: "#d9d4c6" }),
  "re-v2671": HIDDEN,
  "re-v2670": bare("#efe9da", { roof: "#b07a5c" }),
  "re-v559": bare("#ecc75c", { flat: true, roof: "#b9afa2" }),
  "re-v1887": bare(OCHRE, { flat: true, roof: TILES }),
  "re-v388": bare("#eee8d8", { flat: true, roof: "#7d5a4a" }),
  "re-v571": bare(LORENZO, { roof: TILES }),
  "re-v570": bare(LORENZO),
  "re-v1995": bare(LORENZO),
  "re-v572": bare(LORENZO, { roof: TILES }),
  "re-v568": bare("#efd195"),
  "re-v569": bare("#d8bd88"),
  "re-v1196": bare(DONATO, { roof: "#8d6a57" }),
  "re-v1197": bare(DONATO, { roof: "#8d6a57" }),
  "re-v1198": bare(DONATO, { roof: "#8d6a57" }),
  "re-v1199": bare("#97704e"),
  "re-v665": bare("#ecdcb4", { roof: "#a5745b" }),
  "re-v932": bare("#a98d72", { roof: "#8f6d59" }),
  "re-v1566": bare(GANDINO, { roof: "#a5745b" }),
  "re-v1567": bare(GANDINO, { roof: "#a5745b" }),
  "re-v1568": bare(GANDINO, { roof: "#a5745b" }),
  "re-v1569": bare("#cfc6b6"),
};
/** Eaves, where photographs give another height than the survey. */
const HEIGHTS: Record<string, string> = {
  "re-v2672": "6",
  "re-v571": "13",
  "re-v665": "7.4",
  "re-v1568": "8.6",
  "re-v1620": "8.8",
};
/** Pebbles in front of the museum, up to the street. */
export const FORECOURT: Point[] = [
  [6107.8, -2638.5],
  [6117, -2641.6],
  [6119.2, -2634],
  [6120.6, -2628],
  [6119.4, -2622.8],
  [6113.6, -2618.2],
  [6110.4, -2626.5],
  [6107.4, -2635.5],
  [6107.8, -2638.5],
];
const SURFACES: [string, string, string | undefined, Point[]][] = [
  ["re-forecourt", "pavement", "#cfc6b1", FORECOURT],
];

/** Edges of the platforms of Remedello Sopra, surveyed as walls. */
const EDGES = new Set(["re-f921", "re-f2635", "re-f2636"]);

export function retouchRemedello(town: WorldData) {
  town.features = town.features.filter((f) => !EDGES.has(f.id));
  clearTracks(town);
  if (!town.features.some((f) => f.id === "re-forecourt"))
    for (const [id, surface, tint, ring] of SURFACES)
      town.features.push({
        id,
        kind: "surface",
        tags: { surface, ...(tint && { tint }) },
        polygons: [[ring]],
      });
  for (const f of town.features) f.tags.height = HEIGHTS[f.id] ?? f.tags.height;
  town.places = town.places
    .filter((p) => !DROPPED.has(p.name))
    .map((p) => ({
      ...p,
      name: NAMES[p.name] ?? p.name,
      type: TYPES[p.type] ?? p.type,
    }));
}
