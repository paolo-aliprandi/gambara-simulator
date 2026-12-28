import type { MultiPolygon, Point } from "./geo";
import type { Terrain } from "./terrain";
export type Feature = {
  id: string;
  kind:
    | "building"
    | "road"
    | "surface"
    | "wall"
    | "water"
    | "land"
    | "waterway"
    | "railway";
  tags: Record<string, string>;
  polygons?: MultiPolygon;
  lines?: Point[][];
  /** Surveyed carriageway width per line segment; 0 where unknown. */
  widths?: number[][];
};
export type WorldData = {
  boundary: MultiPolygon;
  /** The towns in order, each with the area up to it: the first match counts. */
  homes?: { name: string; boundary: MultiPolygon }[];
  bounds: [number, number, number, number];
  areaKm2: number;
  features: Feature[];
  terrain?: Terrain;
  trees: Point[];
  lamps: Point[];
  pylons: Point[];
  places: { name: string; point: Point; type: string; group?: string }[];
  roadside?: {
    point: Point;
    kind: "camera" | "stop" | "give_way";
    limit?: number;
  }[];
  metadata: {
    fetchedAt: string;
    osmTimestamp: string;
    relation: number;
    source: string;
    attribution: string;
    license: string;
    counts: Record<string, number>;
    regional: { attribution: string; license: string; changes: string };
  };
};
