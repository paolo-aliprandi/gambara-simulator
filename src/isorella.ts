import type { Style } from "./buildings";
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
/** What OpenStreetMap lacks: name, x, z of a point outdoors, type. */
export const PLACES: [string, number, number, string][] = [
  ["Municipio di Isorella", 2175, -5945.5, "townhall"],
  ["Biblioteca Comunale di Isorella", 2170.5, -5941.5, "library"],
  ["Vecchio municipio, Piazza Roma", 2246, -5970, "townhall"],
  ["Chiesa di San Giovanni Bosco", 2419, -5643, "place_of_worship"],
  ["Santa Maria in Valbona", 1963, -6163.5, "place_of_worship"],
  ["Poste Italiane di Isorella", 2391, -6137, "post"],
  ["Farmacia di Isorella", 2496, -6095, "pharmacy"],
  ["Scuola primaria Vittorino Chizzolini", 2572.3, -6400, "school"],
  ["Scuola media Vittorio Bachelet", 2514, -6300, "school"],
  ["Scuola dell'infanzia Annetta Zanaboni", 2267.5, -6065, "school"],
  ["Palestra comunale di Isorella", 2230, -5911, "sports_centre"],
  ["Centro Sportivo Don Battista Colosio", 2774, -6482, "sports_centre"],
  ["Monumento agli Alpini di Isorella", 2613, -5964, "monument"],
  ["Monumento all'A.V.I.S. di Isorella", 2545, -6078, "monument"],
  ["Monumento all'Artigliere e Santa Barbara", 2609, -6081, "monument"],
  ["Monumento all'Autiere", 2253, -5987, "monument"],
  ["Croce di Sant'Anastasio", 2870, -3994, "monument"],
  ["Cimitero di Isorella", 2056, -5549, "cemetery"],
];
const bare = (wall: string, more: Partial<Style> = {}): Style => ({
  wall,
  brick: false,
  windows: "none",
  ...more,
});
const PLASTER = "#e3d3b8",
  OCHRE = "#dfbd86",
  TILES = "#a9705a",
  WHITE = "#f1efe8",
  METAL = "#b9bdbc",
  CONCRETE = "#cfcdc6";
/** Buildings dressed by hand in isorella-sites.ts. */
export const HANDMADE: Record<string, Style> = {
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
/** Eaves, where photographs give another height than the survey. */
const HEIGHTS: Record<string, string> = {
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
};
/** Surveyed as porches, but with rooms at street level. */
const CLOSED = new Set(["is-v1376", "is-v19", "is-v1028"]);
/** The step in front of Santa Maria in Valbona, surveyed as a wall. */
const STEP = "is-f12";

export function retouchIsorella(town: WorldData) {
  clearTracks(town);
  town.features = town.features.filter((f) => f.id !== STEP);
  // Oleanders beside the same chapel, lower than a tree.
  town.trees = town.trees.filter(
    (p) => Math.hypot(p[0] - 1960.5, p[1] + 6158.6) > 7,
  );
  for (const f of town.features) {
    f.tags.height = HEIGHTS[f.id] ?? f.tags.height;
    if (CLOSED.has(f.id)) delete f.tags.open;
  }
  town.places = town.places
    .filter((p) => !DROPPED.has(p.name))
    .map((p) => {
      const name = NAMES[p.name] ?? p.name;
      return { ...p, name, type: TYPES[p.type] ?? p.type };
    });
}
