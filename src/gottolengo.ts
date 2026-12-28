import type { WorldData } from "./types";

const NAMES: Record<string, string> = {
  "Cassa Padana": "Cassa Padana di Gottolengo",
  "Poste Italiane": "Poste Italiane di Gottolengo",
};
const TYPES: Record<string, string> = {
  post_office: "post",
  cafe: "bar",
  pub: "bar",
  ice_cream: "bar",
};

/** Keep the surveyed places distinct and use the game's service types. */
export function retouchGottolengo(town: WorldData) {
  town.places = town.places.map((p) => ({
    ...p,
    name: NAMES[p.name] ?? p.name,
    type: TYPES[p.type] ?? p.type,
  }));
}
