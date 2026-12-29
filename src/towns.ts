import { PLACES as ASOLA, retouchAsola } from "./asola";
import { PLACES as FIESSE, retouchFiesse } from "./fiesse";
import { PLACES as GOTTOLENGO, retouchGottolengo } from "./gottolengo";
import { PLACES as REMEDELLO, retouchRemedello } from "./remedello";
import type { Point } from "./geo";
import { withPlaces, type Place } from "./places";
import { retouch } from "./services";
import type { WorldData } from "./types";

type Listed = [name: string, x: number, z: number, type: string];
/** Places are listed by town, apart from those of Gambara. */
export const GROUPS = {
  Fiesse: "Fiesse e Cadimarco",
  Asola: "Asola",
  Gottolengo: "Gottolengo",
  Remedello: "Remedello Sopra e Sotto",
};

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
  gottolengo: WorldData,
  remedello: WorldData,
  scenery?: Pick<
    WorldData,
    | "boundary"
    | "areaKm2"
    | "features"
    | "trees"
    | "lamps"
    | "pylons"
    | "places"
    | "roadside"
  >,
): WorldData {
  gambara.places = withPlaces(gambara.places);
  retouch(gambara);
  retouchFiesse(fiesse);
  retouchAsola(asola);
  retouchGottolengo(gottolengo);
  retouchRemedello(remedello);
  const towns = [gambara, fiesse, asola, gottolengo, remedello];
  const all = <K extends "features" | "trees" | "lamps" | "pylons">(key: K) =>
    [...towns, ...(scenery ? [scenery] : [])].flatMap(
      (t) => t[key] as unknown[],
    ) as WorldData[K];
  const counts: Record<string, number> = {};
  for (const town of towns)
    for (const [kind, n] of Object.entries(town.metadata.counts))
      counts[kind] = (counts[kind] ?? 0) + n;
  for (const f of scenery?.features ?? [])
    counts[f.kind] = (counts[f.kind] ?? 0) + 1;
  return {
    boundary: scenery?.boundary ?? remedello.boundary,
    homes: [
      { name: "Gambara", boundary: gambara.boundary },
      { name: "Fiesse", boundary: fiesse.boundary },
      { name: "Asola", boundary: asola.boundary },
      { name: "Gottolengo", boundary: gottolengo.boundary },
      { name: "Remedello", boundary: remedello.boundary },
      ...(scenery ? [{ name: "Casalmoro", boundary: scenery.boundary }] : []),
    ],
    bounds: remedello.bounds,
    areaKm2:
      towns.reduce((sum, t) => sum + t.areaKm2, 0) + (scenery?.areaKm2 ?? 0),
    terrain: remedello.terrain,
    features: all("features"),
    trees: all("trees"),
    lamps: all("lamps"),
    pylons: all("pylons"),
    places: [
      ...gambara.places,
      ...placesOf(fiesse, "Fiesse", FIESSE),
      ...placesOf(asola, "Asola", ASOLA),
      ...placesOf(gottolengo, "Gottolengo", GOTTOLENGO),
      ...placesOf(remedello, "Remedello", REMEDELLO),
      ...(scenery?.places ?? []),
    ],
    roadside: scenery?.roadside,
    metadata: { ...gambara.metadata, counts },
  };
}
