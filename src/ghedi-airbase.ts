import type { Style } from "./buildings";
import {
  nearestOnLine,
  noise,
  pointInPolygon,
  signedArea,
  type Point,
} from "./geo";
import { addAirbaseGround, LANES } from "./ghedi-airbase-ground";
import {
  APRONS,
  BASE,
  BUNKERS,
  HARDSTANDS,
  inBase,
  LINKS,
  TAXIWAYS,
} from "./ghedi-airbase-plan";
import { oriented } from "./mesh";
import { Prop } from "./monuments";
import { buildingHeight } from "./navigation";
import { elevation } from "./terrain";
import type { Works } from "./town-code";
import type { Feature, WorldData } from "./types";

const ASPHALT = "#7b7d7e",
  WORN = "#8d8e8c",
  CONCRETE = "#c4c0b2",
  PAINT = "#efeee8",
  YELLOW = "#d8b13c",
  LIGHT = "#dfe2dd",
  GREEN = "#4b5f52",
  TURF = "#7c8850";

const dist = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

type Runway = {
  /** Paved from end to end. */
  ends: [Point, Point];
  /** Where landings may begin, at either end. */
  thresholds: [Point, Point];
  width: number;
  color: string;
  names: [string, string];
  /** Metres of concrete past either threshold. */
  concrete: [number, number];
};
/** Positions of the paint read on the regional orthophoto. */
export const RUNWAYS: Runway[] = [
  {
    ends: [
      [-3115, -20779],
      [-919, -18592],
    ],
    thresholds: [
      [-2890, -20555],
      [-1130, -18802],
    ],
    width: 45,
    color: ASPHALT,
    names: ["13R", "31L"],
    concrete: [250, 210],
  },
  {
    ends: [
      [-2757, -20675],
      [-887, -18813],
    ],
    thresholds: [
      [-2757, -20675],
      [-1015, -18940],
    ],
    width: 30,
    color: WORN,
    names: ["13L", "31R"],
    concrete: [155, 150],
  },
];
/** Aprons and shelters of the new F-35 area, later than OpenStreetMap's. */
const NEW_APRONS: Point[][] = [
  [
    [-2306, -20820],
    [-2250, -20826],
    [-2116, -20490],
    [-2176, -20476],
  ],
  [
    [-2260, -20390],
    [-2206, -20446],
    [-1920, -20190],
    [-1990, -20130],
  ],
  [
    [-1940, -20260],
    [-1910, -20296],
    [-1590, -20156],
    [-1620, -20070],
  ],
  [
    [-2500, -20740],
    [-2340, -20750],
    [-2330, -20690],
    [-2370, -20634],
    [-2450, -20650],
  ],
  [
    [-2118, -20040],
    [-2082, -20004],
    [-1990, -20145],
    [-2015, -20165],
  ],
  [
    [-2385, -20306],
    [-2348, -20268],
    [-2225, -20385],
    [-2245, -20405],
  ],
];
/** A row of shelters side by side, open towards `front`. */
type Row = { a: Point; b: Point; depth: number; front: 1 | -1 };
const SHELTERS: Row[] = [
  { a: [-2282, -20795], b: [-2142, -20492], depth: 22, front: -1 },
  { a: [-2226, -20414], b: [-1973, -20186], depth: 22, front: -1 },
  { a: [-1919, -20270], b: [-1601, -20128], depth: 22, front: -1 },
];
const TOWER: Point = [-1653.4, -19834.5];

const box = (a: Point, b: Point, depth: number): Point[] => {
  const l = dist(a, b);
  const n: Point = [
    ((b[1] - a[1]) / l) * (depth / 2),
    (-(b[0] - a[0]) / l) * (depth / 2),
  ];
  const ring: Point[] = [
    [a[0] + n[0], a[1] + n[1]],
    [b[0] + n[0], b[1] + n[1]],
    [b[0] - n[0], b[1] - n[1]],
    [a[0] - n[0], a[1] - n[1]],
  ];
  return [...ring, ring[0]];
};
const eight = ([x, z]: Point, r: number): Point[] =>
  Array.from({ length: 9 }, (_, i) => {
    const a = ((i % 8) + 0.5) * (Math.PI / 4);
    return [x + Math.sin(a) * r, z + Math.cos(a) * r];
  });
const building = (
  id: string,
  ring: Point[],
  height: number,
  roof: string,
): Feature => ({
  id,
  kind: "building",
  tags: { building: "annex", height: `${height}`, roof },
  polygons: [[ring]],
});
const EXTRA: Feature[] = [
  ...SHELTERS.map((s, i) =>
    building(`gh-ab-row${i}`, box(s.a, s.b, s.depth), 7.5, LIGHT),
  ),
  // The two dark shelters at the head of the main apron.
  building(
    "gh-ab-dark0",
    box([-1274, -20234], [-1256, -20198], 26),
    8,
    "#46584f",
  ),
  building(
    "gh-ab-dark1",
    box([-1243, -20177], [-1225, -20141], 26),
    8,
    "#46584f",
  ),
  building("gh-ab-tower", eight(TOWER, 4.2), 19, CONCRETE),
  ...BUNKERS.map((ring, i) => building(`gh-ab-bunker${i}`, ring, 4.5, TURF)),
];
/** Sunshades on the main apron, some of which the survey saw as they rose. */
const SUNSHADES = [
  "gh-v1210",
  "gh-v763",
  "gh-v1510",
  "gh-v4054",
  "gh-v963",
  "gh-v9297",
];
/** Hardened shelters beside the round hardstands. */
const HARDENED = [
  "v7423",
  "v3304",
  "v2918",
  "v1598",
  "v9528",
  "v3610",
  "v8941",
  "v7753",
  "v8515",
  "v4031",
  "v8796",
];
/** Mounds along the northern taxiway. */
const MOUNDS = [
  "v4953",
  "v4051",
  "v8122",
  "v7663",
  "v5635",
  "v1752",
  "v1070",
  "v8825",
];
const plain = (wall: string, roof?: string): Style => ({
  wall,
  brick: false,
  windows: "none",
  flat: true,
  ...(roof ? { roof } : {}),
});
export const AIRBASE_STYLES: Record<string, Style> = Object.fromEntries([
  ...SHELTERS.map((_, i) => [`gh-ab-row${i}`, plain("#cfd3ce", LIGHT)]),
  ...["gh-ab-dark0", "gh-ab-dark1"].map((id) => [id, plain(GREEN, "#46584f")]),
  ["gh-ab-tower", plain("#d5d2c6", CONCRETE)],
  ...BUNKERS.map((_, i) => [`gh-ab-bunker${i}`, plain(TURF, TURF)]),
  ...SUNSHADES.map((id) => [id, plain("#d3d6d1", LIGHT)]),
  ...HARDENED.map((id) => [`gh-${id}`, plain("#9a998c", "#8b8d79")]),
  ...MOUNDS.map((id) => [`gh-${id}`, plain(TURF, TURF)]),
  ...["gh-v1622", "gh-v2447"].map((id) => [id, plain("#d3d6cd", "#a9b0a0")]),
  ["gh-v711", plain("#d3d6cd", "#8fa08a")],
  ["gh-v4137", plain("#dadbd4", "#cfd2cc")],
]);

export const onRunway = (p: Point) =>
  RUNWAYS.some((r) => nearestOnLine(p, r.ends).distance < r.width / 2);

/** Is p on a runway, a taxiway or an apron, or within `room` of one? */
export function onAirfield(p: Point, room = 0): boolean {
  if (p[0] > 0 || p[0] < -3400 || p[1] > -18300 || p[1] < -21700) return false;
  return (
    RUNWAYS.some(
      (r) => nearestOnLine(p, r.ends).distance < r.width / 2 + room,
    ) ||
    TAXIWAYS.some((l) => nearestOnLine(p, l).distance < 11 + room) ||
    LINKS.some((l) => nearestOnLine(p, l).distance < 7 + room) ||
    [...APRONS, ...NEW_APRONS].some((ring) => pointInPolygon(p, [ring])) ||
    EXTRA.some((f) => pointInPolygon(p, f.polygons![0]))
  );
}

/** Does the stretch from a to b run over the airfield? */
function crosses(a: Point, b: Point): boolean {
  const n = Math.ceil(dist(a, b) / 5) || 1;
  for (let i = 0; i <= n; i++)
    if (
      onAirfield([
        a[0] + ((b[0] - a[0]) * i) / n,
        a[1] + ((b[1] - a[1]) * i) / n,
      ])
    )
      return true;
  return false;
}

/** Paving known to whoever drives there, and to the map. */
function surfaces(): Feature[] {
  const strips = (lines: Point[][], width: number) =>
    lines.flatMap((l) => l.slice(1).map((q, i) => [box(l[i], q, width)]));
  const surface = (id: string, polygons: Point[][][]): Feature => ({
    id,
    kind: "surface",
    tags: { surface: "asphalt" },
    polygons,
  });
  return [
    ...RUNWAYS.map((r, i) =>
      surface(`gh-ab-runway${i}`, strips([r.ends], r.width)),
    ),
    surface("gh-ab-taxiways", strips(TAXIWAYS, 21)),
    surface("gh-ab-links", strips(LINKS, 13)),
    ...APRONS.map((ring, i) => surface(`gh-ab-apron${i}`, [[ring]])),
    ...NEW_APRONS.map((ring, i) =>
      surface(`gh-ab-new${i}`, [[[...ring, ring[0]]]]),
    ),
  ];
}

export function retouchGhediAirbase(town: WorldData) {
  town.trees = town.trees.filter((t) => !onAirfield([t[0], t[1]], 6));
  town.features = town.features.flatMap((f) => {
    if (f.kind !== "wall" && f.kind !== "waterway") return [f];
    // Fences and ditches older than the paving over them.
    const lines = f.lines?.filter(
      (l) => !l.some((p, i) => crosses(l[Math.max(0, i - 1)], p)),
    );
    return lines?.length ? [{ ...f, lines }] : [];
  });
  for (const f of town.features) {
    if (SUNSHADES.includes(f.id)) f.tags.height = "8";
    if (f.kind === "wall" && f.tags.barrier === "fence") {
      if (f.lines?.every((l) => inBase(l[0]))) f.tags.barrier = "military";
    } else if (f.kind === "building" && !AIRBASE_STYLES[f.id]) {
      const ring = f.polygons![0][0];
      if (!inBase(ring[0])) continue;
      f.tags.building =
        Math.abs(signedArea(ring)) > 700 && buildingHeight(f) < 11
          ? "industrial"
          : "barracks";
    }
  }
  town.features.push(
    ...surfaces(),
    ...EXTRA.map((f) => ({ ...f, tags: { ...f.tags } })),
  );
}

/** Strokes of the characters painted on runways, 3 wide and 9 long. */
const GLYPHS: Record<string, Point[][]> = {
  "1": [
    [
      [0, 0],
      [0, 9],
    ],
  ],
  "3": [
    [
      [-1.5, 9],
      [1.5, 9],
      [1.5, 0],
      [-1.5, 0],
    ],
    [
      [-0.9, 4.5],
      [1.5, 4.5],
    ],
  ],
  L: [
    [
      [-1.5, 9],
      [-1.5, 0],
      [1.5, 0],
    ],
  ],
  R: [
    [
      [-1.5, 0],
      [-1.5, 9],
      [1.5, 9],
      [1.5, 4.7],
      [-1.5, 4.7],
    ],
    [
      [-0.2, 4.7],
      [1.5, 0],
    ],
  ],
};

function paint({ paving }: Works, r: Runway) {
  const { asphalt, marks } = paving;
  asphalt.ribbon(r.ends, r.width, r.color, false);
  const length = dist(...r.thresholds);
  r.thresholds.forEach((from, end) => {
    const to = r.thresholds[1 - end];
    const d: Point = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    /** Metres past this threshold, and to the right of who lands. */
    const at = (along: number, right: number): Point => [
      from[0] + d[0] * along - d[1] * right,
      from[1] + d[1] * along + d[0] * right,
    ];
    asphalt.ribbon(
      [at(0, 0), at(r.concrete[end], 0)],
      r.width,
      CONCRETE,
      false,
    );
    const bar = (a: number, b: number, right: number, width: number) =>
      marks.ribbon([at(a, right), at(b, right)], width, PAINT, false);
    const half = r.width / 2;
    for (let x = 2.4; x < half - 2; x += 3.6)
      for (const s of [-1, 1]) bar(6, 36, s * x, 1.8);
    bar(0, 1.8, 0, r.width - 2);
    const name = r.names[end];
    const glyph = (c: string, x: number, y: number) => {
      for (const stroke of GLYPHS[c])
        for (let i = 1; i < stroke.length; i++) {
          const [p, q] = [stroke[i - 1], stroke[i]];
          marks.ribbon(
            [
              at(y + p[1] * 1.3, x + p[0] * 1.3),
              at(y + q[1] * 1.3, x + q[0] * 1.3),
            ],
            1,
            PAINT,
            false,
          );
        }
    };
    glyph(name[2], 0, 44);
    glyph(name[0], -3.2, 62);
    glyph(name[1], 3.2, 62);
    for (const s of [-1, 1]) {
      const beside = half * 0.45;
      bar(400, 445, s * beside, r.width > 40 ? 8 : 5);
      for (const [along, count] of [
        [150, 3],
        [300, 2],
        [600, 2],
        [750, 1],
      ])
        for (let i = 0; i < count; i++)
          bar(along, along + 22, s * (beside + i * 2.6), 1.7);
    }
  });
  const [a, b] = r.thresholds;
  const along = (m: number): Point => [
    a[0] + ((b[0] - a[0]) * m) / length,
    a[1] + ((b[1] - a[1]) * m) / length,
  ];
  for (let m = 90; m + 30 < length - 85; m += 50)
    marks.ribbon([along(m), along(m + 30)], 0.7, PAINT, false);
  const [p, q] = r.ends;
  const l = dist(p, q);
  for (const s of [-1, 1]) {
    const o = s * (r.width / 2 - 0.8);
    const side = (e: Point): Point => [
      e[0] - ((q[1] - p[1]) / l) * o,
      e[1] + ((q[0] - p[0]) / l) * o,
    ];
    marks.ribbon([side(p), side(q)], 0.9, PAINT, false);
  }
}

/** Dark openings between white piers, along the side planes come out of. */
function openings(works: Works, row: Row) {
  const { a, b, depth, front } = row;
  const l = dist(a, b),
    n = Math.round(l / 23),
    step = l / n;
  const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const [ox, oz] = [uz * front, -ux * front];
  const layers = works.at(a, 0);
  for (let i = 0; i < n; i++) {
    const m = (i + 0.5) * step;
    const at: Point = [
      a[0] + ux * m + ox * (depth / 2 + 0.06),
      a[1] + uz * m + oz * (depth / 2 + 0.06),
    ];
    const floor = elevation(at);
    const prop = new Prop(layers, at, Math.atan2(ox, oz), "detail");
    prop.box(0, floor - 0.2, 0, step - 2.6, 6.4, 0.1, "#3b4144");
    prop.box(0, floor + 6.2, 0.1, step - 2.2, 0.35, 0.4, "#f0f1ec");
    prop.box(step / 2, floor - 0.2, 0.15, 0.7, 7.8, 0.5, "#eceee8");
  }
}

function tower(works: Works) {
  const layers = works.at(TOWER, 0);
  const y = elevation(TOWER) + 19;
  const prop = new Prop(layers, TOWER, 0, "detail");
  const ring = (r: number) => eight([0, 0], r);
  const drum = (
    y0: number,
    y1: number,
    r0: number,
    r1: number,
    color: string,
  ) => {
    const [lo, hi] = [ring(r0), ring(r1)];
    for (let i = 0; i < 8; i++)
      layers.detail.quad(
        prop.at([lo[i][0], y0, lo[i][1]]),
        prop.at([lo[i + 1][0], y0, lo[i + 1][1]]),
        prop.at([hi[i + 1][0], y1, hi[i + 1][1]]),
        prop.at([hi[i][0], y1, hi[i][1]]),
        color,
      );
  };
  drum(y - 1.2, y, 4.2, 6.2, "#c9c6ba");
  drum(y, y + 1, 6.2, 6.2, "#ece9df");
  drum(y + 1, y + 1.01, 6.2, 4.7, "#b5b2a6");
  drum(y + 1, y + 4.2, 4.7, 5.5, "#4a6b78");
  for (const [x, z] of ring(5.15).slice(0, 8))
    prop.bar(
      [x * 0.92, y + 1, z * 0.92],
      [x * 1.07, y + 4.2, z * 1.07],
      0.09,
      0.09,
      "#e9e7de",
      4,
    );
  drum(y + 4.2, y + 4.8, 5.9, 5.9, "#ece9df");
  drum(y + 4.8, y + 5, 5.9, 0.01, "#a9a79d");
  prop.bar([0, y + 5, 0], [0, y + 9.5, 0], 0.1, 0.04, "#c8443a", 5);
  prop.bar([1.8, y + 5, 1], [1.8, y + 7.4, 1], 0.06, 0.03, "#e8e6de", 4);
  prop.box(-1.7, y + 4.9, -0.8, 1.6, 0.5, 0.3, "#e8e6de");
}

export function addGhediAirbase(works: Works) {
  const { asphalt, marks } = works.paving;
  for (const line of LINKS) asphalt.ribbon(line, 14, "#9b9b95");
  for (const line of TAXIWAYS) asphalt.ribbon(line, 22, WORN);
  APRONS.forEach((ring, i) =>
    asphalt.cap([ring], 0, i ? "#b6b3a8" : "#b3b1a7"),
  );
  for (const ring of NEW_APRONS)
    asphalt.cap([[...ring, ring[0]]], 0, "#d0ccbf");
  for (let i = 0; i < HARDSTANDS.length; i += 2) {
    const c = HARDSTANDS[i],
      r = HARDSTANDS[i + 1][0];
    asphalt.cap(
      [
        Array.from({ length: 15 }, (_, k): Point => {
          const a = ((k % 14) * Math.PI) / 7;
          return [c[0] + Math.sin(a) * r, c[1] + Math.cos(a) * r];
        }),
      ],
      0,
      "#b6b3a8",
    );
  }
  for (const r of RUNWAYS) paint(works, r);
  for (const line of TAXIWAYS)
    for (let i = 1; i < line.length; i++)
      if (
        !RUNWAYS.some(
          (r) => nearestOnLine(line[i], r.ends).distance < r.width / 2,
        )
      )
        marks.ribbon([line[i - 1], line[i]], 0.35, YELLOW, false);
  for (const row of SHELTERS) openings(works, row);
  // The sunshades of the main apron open to the south-west.
  openings(works, {
    a: [-1163, -19998.5],
    b: [-1089, -19867],
    depth: 0,
    front: -1,
  });
  tower(works);
  addAirbaseGround(works);
  earthBank(works);
  for (const f of works.data.features)
    if (f.id.startsWith("gh-ab-bunker") || MOUNDS.includes(f.id.slice(3)))
      banks(works, f.polygons![0][0], buildingHeight(f));
}

/** Metres between the outline of the base and the crest of its bank. */
const CREST = 12.5;
/** Points along the inside of the fence, where the earth bank can stand. */
export function rampart(
  clear: (p: Point) => boolean,
  inset = CREST,
): Point[][] {
  const ring = BASE.map((p, i): Point => {
    const a = BASE.at(i - 1)!,
      b = BASE[(i + 1) % BASE.length];
    const n = [
      [(a[1] - p[1]) / dist(a, p), (p[0] - a[0]) / dist(a, p)],
      [(p[1] - b[1]) / dist(p, b), (b[0] - p[0]) / dist(p, b)],
    ];
    const k = inset / Math.max(0.6, 1 + n[0][0] * n[1][0] + n[0][1] * n[1][1]);
    return [p[0] + (n[0][0] + n[1][0]) * k, p[1] + (n[0][1] + n[1][1]) * k];
  });
  const runs: Point[][] = [];
  let run: Point[] = [];
  const end = () => {
    if (run.length > 3) runs.push(run);
    run = [];
  };
  const outline = [...BASE, BASE[0]];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const n = Math.max(1, Math.round(dist(a, b) / 9));
    for (let k = 0; k < n; k++) {
      const p: Point = [
        a[0] + ((b[0] - a[0]) * k) / n,
        a[1] + ((b[1] - a[1]) * k) / n,
      ];
      const inside =
        inBase(p) && nearestOnLine(p, outline).distance > inset - 1.5;
      if (inside && clear(p)) run.push(p);
      else end();
    }
  });
  end();
  return runs;
}
/** Earth heaped behind the fence, broken at gates, roads and runways. */
function earthBank({ at, nav }: Works) {
  const clear = (p: Point) =>
    !onAirfield(p, 9) &&
    nav.roadClearance(p) > 5 &&
    !LANES.some((l) => dist(l.at, p) < 22) &&
    [-4, 0, 4].every((x) =>
      [-4, 0, 4].every((z) => nav.isFree([p[0] + x, p[1] + z], 0.8)),
    );
  // The road along the fence leaves room now on one side, now on the other.
  const runs: Point[][] = [];
  for (const inset of [CREST, 29]) {
    const taken = runs.flat();
    runs.push(
      ...rampart((p) => clear(p) && taken.every((t) => dist(t, p) > 34), inset),
    );
  }
  for (const run of runs) {
    // Crest, and foot on both sides; the ends slope down to the ground.
    const rows = run.map((p, i) => {
      const a = run[Math.max(0, i - 1)],
        b = run[Math.min(run.length - 1, i + 1)],
        l = dist(a, b);
      const [x, z] = [(a[1] - b[1]) / l, (b[0] - a[0]) / l];
      const last = i === 0 || i === run.length - 1;
      const rise = last ? 0 : 2.5 + noise(p[0], p[1]) * 0.6;
      const spot = (k: number): Point => [p[0] + x * k, p[1] + z * k];
      const point = (k: number, y: number) => {
        const q = spot(k);
        return [q[0], elevation(q) + y, q[1]] as [number, number, number];
      };
      const half = last ? 2.5 : 4.2;
      return {
        p,
        feet: [spot(-half), spot(half)],
        line: [
          point(-half, -0.15),
          point(-0.8, rise),
          point(0.8, rise),
          point(half, -0.15),
        ],
      };
    });
    for (let i = 1; i < rows.length; i++) {
      const [a, b] = [rows[i - 1], rows[i]];
      const layers = at(a.p, 0);
      for (let k = 0; k < 3; k++)
        layers.plain.quad(
          a.line[k],
          a.line[k + 1],
          b.line[k + 1],
          b.line[k],
          ["#7c8a4e", "#8b9659", "#76844a"][k],
        );
      nav.addWall(a.feet[0], b.feet[0]);
      nav.addWall(a.feet[1], b.feet[1]);
    }
    for (const row of [rows[0], rows[rows.length - 1]])
      nav.addWall(row.feet[0], row.feet[1]);
  }
}

/** Grass banks against the shelters under earth, with a rounded foot. */
function banks(works: Works, ring: Point[], height: number) {
  const layers = works.at(ring[0], 0);
  const closed = dist(ring[0], ring.at(-1)!) < 0.01;
  const pts = oriented(closed ? ring : [...ring, ring[0]]).slice(0, -1);
  const foot = pts.map((p, i): Point => {
    const a = pts.at(i - 1)!,
      b = pts[(i + 1) % pts.length];
    const n = [
      [(p[1] - a[1]) / dist(a, p), (a[0] - p[0]) / dist(a, p)],
      [(b[1] - p[1]) / dist(p, b), (p[0] - b[0]) / dist(p, b)],
    ];
    const k = 3 / Math.max(0.5, 1 + n[0][0] * n[1][0] + n[0][1] * n[1][1]);
    return [p[0] + (n[0][0] + n[1][0]) * k, p[1] + (n[0][1] + n[1][1]) * k];
  });
  const top = Math.max(...pts.map(elevation)) + height + 0.02;
  pts.forEach((p, i) => {
    const j = (i + 1) % pts.length,
      q = pts[j];
    layers.plain.quad(
      [foot[j][0], elevation(foot[j]) - 0.1, foot[j][1]],
      [foot[i][0], elevation(foot[i]) - 0.1, foot[i][1]],
      [p[0], top, p[1]],
      [q[0], top, q[1]],
      TURF,
    );
    works.nav.addWall(foot[i], foot[j]);
  });
}

/** Jets the player can take, on free stretches of the aprons. */
export const HANGAR: {
  model: "tornado" | "f35" | "devils";
  position: Point;
  heading: number;
}[] = [
  { model: "tornado", position: [-1828, -20045], heading: -0.8 },
  { model: "f35", position: [-1802, -19988], heading: -0.8 },
  { model: "tornado", position: [-1204, -20118], heading: -1.1 },
  { model: "tornado", position: [-1192, -20094], heading: -1.1 },
  { model: "f35", position: [-2078, -20048], heading: -0.8 },
  { model: "f35", position: [-2058, -20075], heading: -0.8 },
  { model: "devils", position: [-2037, -20103], heading: -0.8 },
];
