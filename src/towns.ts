import type { Point } from "./geo";
import { unpack } from "./pack";
import { withPlaces, type Place } from "./places";
import { retouch } from "./services";
import { TOWN_CODE } from "./town-code";
import { TOWN_LIST, type TownEntry } from "./town-list";
import type { WorldData } from "./types";

/** Places are listed by town, apart from those of Gambara. */
export const GROUPS: Record<string, string> = Object.fromEntries(
  TOWN_LIST.slice(1).map((t: TownEntry) => [t.name, t.title ?? t.name]),
);

function placesOf(
  town: WorldData,
  name: string,
  listed: [name: string, x: number, z: number, type: string][],
) {
  const known = new Set(listed.map(([place]) => place));
  return [
    ...town.places
      .map((p) =>
        p.name === "Punto Acqua" ? { ...p, name: `${p.name} di ${name}` } : p,
      )
      .filter((p) => !known.has(p.name)),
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
  towns: WorldData[],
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
  if (towns.length !== TOWN_LIST.length)
    throw new Error("Not the towns of town-list.ts");
  unpack(towns);
  const [gambara, ...neighbours] = towns;
  const last = towns[towns.length - 1];
  gambara.places = withPlaces(gambara.places);
  retouch(gambara);
  const listed = neighbours.flatMap((town, i) => {
    const { id, name } = TOWN_LIST[i + 1];
    if (id === "gambara") return [];
    const code = TOWN_CODE[id];
    code.retouch(town);
    return placesOf(town, name, code.places);
  });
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
    boundary: scenery?.boundary ?? last.boundary,
    homes: [
      ...towns.map(({ boundary }, i) => ({
        name: TOWN_LIST[i].name as string,
        boundary,
      })),
      ...(scenery ? [{ name: "Casalmoro", boundary: scenery.boundary }] : []),
    ],
    bounds: last.bounds,
    areaKm2:
      towns.reduce((sum, t) => sum + t.areaKm2, 0) + (scenery?.areaKm2 ?? 0),
    terrain: last.terrain,
    features: all("features"),
    trees: all("trees"),
    lamps: all("lamps"),
    pylons: all("pylons"),
    places: [...gambara.places, ...listed, ...(scenery?.places ?? [])],
    roadside: scenery?.roadside,
    metadata: { ...gambara.metadata, counts },
  };
}
