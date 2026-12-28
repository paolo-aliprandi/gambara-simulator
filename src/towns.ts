import { PLACES as ASOLA, retouchAsola } from "./asola";
import { PLACES as FIESSE, retouchFiesse } from "./fiesse";
import type { Point } from "./geo";
import { withPlaces, type Place } from "./places";
import { retouch } from "./services";
import type { WorldData } from "./types";

type Listed = [name: string, x: number, z: number, type: string];
/** Places are listed by town, apart from those of Gambara. */
export const GROUPS = { Fiesse: "Fiesse e Cadimarco", Asola: "Asola" };

function placesOf(
  town: WorldData,
  name: keyof typeof GROUPS,
  listed: Listed[],
) {
  const known = new Set(listed.map(([place]) => place));
  return [
    ...town.places
      .filter((p) => !known.has(p.name))
      .map((p) =>
        p.name === "Punto Acqua" ? { ...p, name: `${p.name} di ${name}` } : p,
      ),
    ...listed.map(([name, x, z, type]) => ({
      name,
      point: [x, z] as Point,
      type,
    })),
  ].map((p): Place => ({ ...p, group: GROUPS[name] }));
}

/**
 * Gambara with its corrections, and its neighbours beside it. Each town was
 * imported with the border and the ground of those before it.
 */
export function assemble(
  gambara: WorldData,
  fiesse: WorldData,
  asola: WorldData,
): WorldData {
  gambara.places = withPlaces(gambara.places);
  retouch(gambara);
  retouchFiesse(fiesse);
  retouchAsola(asola);
  const towns = [gambara, fiesse, asola];
  const all = <K extends "features" | "trees" | "lamps" | "pylons">(key: K) =>
    towns.flatMap((t) => t[key] as unknown[]) as WorldData[K];
  const counts: Record<string, number> = {};
  for (const town of towns)
    for (const [kind, n] of Object.entries(town.metadata.counts))
      counts[kind] = (counts[kind] ?? 0) + n;
  return {
    boundary: asola.boundary,
    homes: [
      { name: "Gambara", boundary: gambara.boundary },
      { name: "Fiesse", boundary: fiesse.boundary },
      { name: "Asola", boundary: asola.boundary },
    ],
    bounds: asola.bounds,
    areaKm2: towns.reduce((sum, t) => sum + t.areaKm2, 0),
    terrain: asola.terrain,
    features: all("features"),
    trees: all("trees"),
    lamps: all("lamps"),
    pylons: all("pylons"),
    places: [
      ...gambara.places,
      ...placesOf(fiesse, "Fiesse", FIESSE),
      ...placesOf(asola, "Asola", ASOLA),
    ],
    metadata: { ...gambara.metadata, counts },
  };
}
