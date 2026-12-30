/** A municipality on the map. The files of its data are named after its id. */
export type TownEntry = {
  id: string;
  name: string;
  /** Heading of its places on the map, if it is not just the name. */
  title?: string;
  /** The municipality on OpenStreetMap, and the area to ask for. */
  relation: number;
  bbox: readonly [west: number, south: number, east: number, north: number];
  /** Starts all its ids, so that those of the other towns never change. */
  prefix: string;
  /** Requests to split the map in, when it is too large for one. */
  parts?: number;
  /** How far outlines may be simplified, in metres by land cover. */
  slack?: Readonly<Record<string, number>>;
};

/**
 * All the towns, in the order they were added: each is imported with the
 * border and the ground of those before it, so new ones go last.
 */
export const TOWN_LIST = [
  {
    id: "gambara",
    name: "Gambara",
    relation: 44490,
    bbox: [10.2618, 45.224, 10.3621, 45.2879],
    prefix: "",
  },
  {
    id: "fiesse",
    name: "Fiesse",
    title: "Fiesse e Cadimarco",
    relation: 44469,
    bbox: [10.3033, 45.2032, 10.3631, 45.2523],
    prefix: "fi-",
  },
  {
    id: "asola",
    name: "Asola",
    relation: 44416,
    bbox: [10.3547, 45.169, 10.5053, 45.2741],
    prefix: "as-",
    parts: 2,
    slack: { wild: 0.6, field: 0.6, green: 0.4, wood: 0.6, yard: 0.15 },
  },
  {
    id: "gottolengo",
    name: "Gottolengo",
    relation: 44634,
    bbox: [10.2372, 45.2651, 10.3096, 45.3532],
    prefix: "go-",
  },
  {
    id: "remedello",
    name: "Remedello",
    title: "Remedello Sopra e Sotto",
    relation: 44550,
    bbox: [10.3355, 45.2393, 10.399, 45.303],
    prefix: "re-",
  },
  {
    id: "isorella",
    name: "Isorella",
    relation: 44637,
    bbox: [10.2845, 45.2815, 10.3443, 45.3314],
    prefix: "is-",
  },
] as const satisfies readonly TownEntry[];

export type TownId = (typeof TOWN_LIST)[number]["id"];
/** Name of its extract in public/data, without the extension. */
export const fileOf = (id: string) => (id === "gambara" ? "world" : id);
