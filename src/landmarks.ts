import { FRONT_STYLES } from "./bank-styles";
import { Wall, type Layer, type Layers, type Style } from "./buildings";
import { pointInPolygon, type Point } from "./geo";
import type { V3 } from "./mesh";
import { WINGS } from "./cemetery";
import { SEEN } from "./colours";
import { hash, type Navigation } from "./navigation";
import {
  CHURCHYARD,
  elevation,
  STAIRS,
  surveyed,
  terrace,
  type Stairs,
  raised,
} from "./terrain";
import { TOWN_CODE, type TownCode } from "./town-code";
import type { Cell } from "./textures";
import type { Feature } from "./types";

const SALMON = "#eab49a",
  CREAM = "#f3e7c4",
  PINK = "#e8b9aa",
  WHITE = "#f2ecdd";

/** Scuola Media Allegri: concrete frame, white blinds and red panels. */
const ALLEGRI: Style = {
  wall: "#cfae7c",
  brick: false,
  roof: "#9b9a94",
  flat: true,
  school: {
    frame: "#3f6b52",
    band: "#a8322f",
    fascia: "#77736a",
    uprights: "#aaa79d",
    blinds: "#eceae2",
    blank: [
      [-268, 52.1],
      [-272.8, 106.6],
    ],
  },
};
/** Scuola Elementare Bagnaschi: low and yellow, with solar panels. */
const BAGNASCHI: Style = {
  wall: "#efdf9f",
  brick: false,
  roof: "#a9aaa6",
  flat: true,
  school: {
    frame: "#8f3a3c",
    band: "#e6d592",
    fascia: "#c9c5b8",
    blank: [
      [-346.3, 158],
      [-308.4, 173.4],
    ],
    solar: true,
  },
};

/** Façade colours read by eye at street level; keyed by a point inside. */
/** Panels on a flat roof; walls are drawn elsewhere. */
const SOLAR = { frame: "", band: "", fascia: "", solar: true };
const STYLES: [Point, Style][] = [
  // Conad and Peroni, see services.ts
  [[270, 640], { wall: CREAM, skip: true }],
  [[-265, -390], { wall: CREAM, skip: true }],
  // Porticoes of the shopping centre
  [[264, 601], { wall: "#e9e5da", roof: "#8b9a90", windows: "none" }],
  [[249.5, 593], { wall: "#e9e5da", roof: "#8b9a90", windows: "none" }],
  // JCN and Ipercasa: grey hall with white-framed windows
  [[128, 175], { wall: "#b4b7b6", trim: "#eceae3" }],
  // Aliprandi: offices, then the warehouse
  [[157, 521], { wall: "#e6dcc3", brick: false }],
  [[592, 850], { wall: "#c6c7c4", trim: "#d8d8d3" }],
  // Z. Ebano, Luca's Moda
  [
    [460, 996],
    { wall: "#9b4a3c", as: "industrial", roof: "#8f9190", windows: "none" },
  ],
  [
    [-383, -474],
    { wall: "#e6e7e5", as: "industrial", trim: "#9a9d9f", roof: "#b9bab7" },
  ],
  // Bar Caffè, see bars.ts
  [[524, -5], { wall: "#d9a39a", brick: false, shutter: 1, modelled: [1, 0] }],
  // Farmacia Losio, Non solo pane
  [[566, -4], { wall: "#bdac99", shutter: 1 }],
  [[82, -111], { wall: "#f2efe6", shutter: 1 }],
  [[70, -112], { wall: "#f2efe6", shutter: 1 }],
  // Schools, see schools.ts
  [[-268, 90], ALLEGRI],
  [[-246, 80], ALLEGRI],
  [[-237, 75], ALLEGRI],
  [[-230.3, 70], ALLEGRI],
  [[-315, 140], BAGNASCHI],
  [[-308, 165], BAGNASCHI],
  [[-325, 103], BAGNASCHI],
  // Sports hall
  [[-228, 145], { wall: "#ded6c4", trim: "#c4605a" }],
  // Rest home, nursery school, carabinieri, Elite by Barby; see town.ts
  [[205, 145], { wall: "#e8c3b4", brick: false, shutter: 3, modelled: [0, 1] }],
  [[214, 137], { wall: "#e8c3b4", brick: false, shutter: 3 }],
  [[204, 96], { wall: "#ead0bf", brick: false, shutter: 3 }],
  [[241, 129], { wall: "#f0d99a", brick: false, windows: "public" }],
  [[233, 137], { wall: "#f0d99a", brick: false, windows: "none" }],
  [[250, 136.5], { wall: "#f0d99a", brick: false, windows: "none" }],
  [
    [-142, 240],
    {
      wall: "#efe3bd",
      brick: false,
      roof: "#8f6a57",
      shutter: 0,
      modelled: [0, -1],
    },
  ],
  [[-5, 290], { wall: "#e2e1dd", brick: false, shutter: 1 }],
  // Circolo ARCI and Bar Vittoria, see bars.ts
  [
    [60, 175],
    {
      wall: "#7d3540",
      trim: "#6b2f38",
      roof: "#8d625a",
      modelled: [-1.2, -1],
    },
  ],
  // Maestrale: the house and its low dining rooms, see bars.ts
  [[-178, 235], { wall: "#efe2c4", brick: false }],
  [
    [-187, 235],
    {
      wall: "#efe2c4",
      brick: false,
      roof: "#7f8d97",
      flat: true,
      windows: "none",
    },
  ],
  [
    [-180, 221],
    {
      wall: "#f2f0ea",
      brick: false,
      roof: "#f4f3ee",
      flat: true,
      windows: "none",
    },
  ],
  [[-32, 7], { wall: "#d6d1c7", brick: false, shutter: 1 }],
  [
    [-32, 2.6],
    { wall: "#d6d1c7", brick: false, arcade: 3.35, windows: "none" },
  ],
  // Palazzo Lorenzetti
  [
    [375.4, 20.2],
    { wall: "#eee4cf", brick: false, shutter: 1, modelled: [0, -1] },
  ],
  [[372, 26.4], { wall: "#eee4cf", brick: false, shutter: 1, arcade: 3.65 }],
  [[381, 40], { wall: "#ecd9a4", brick: false, modelled: [1, 0] }],
  [
    [380, 52.4],
    { wall: "#ecd9a4", brick: false, arcade: 3.65, windows: "none" },
  ],
  [[378, 57], { wall: "#ecd9a4", brick: false, modelled: [1, 0] }],
  [[368, 56], { wall: "#cf9c7c", brick: true, arcade: 4.3, windows: "none" }],
  // Oratorio Femminile and Asilo San Giuseppe
  [[554.2, 52.9], { wall: "#ecd592", brick: false, windows: "none" }],
  [[549, 65], { wall: "#ecd592", brick: false, windows: "none" }],
  // Elettrauto Ghidelli
  [
    [-95, 225],
    {
      wall: "#e9e6dc",
      brick: false,
      as: "industrial",
      windows: "none",
      roof: "#a9a49a",
    },
  ],
  // NBA Batterie: glazed offices in front of the two factories
  [
    [1031, 62],
    { wall: "#587a94", brick: false, windows: "none", roof: "#b9bbb8" },
  ],
  [[1015, 100], { wall: "#d6d0c0", trim: "#8f9295", roof: "#a7abae" }],
  [[1012, 150], { wall: "#d6d0c0", trim: "#8f9295", roof: "#b9b9b6" }],
  [[920, 110], { wall: "#d6d0c0", trim: "#8f9295", roof: "#b9b9b6" }],
  // Treatment plant, see works.ts
  ...(
    [
      [1014, 435],
      [1005.2, 435],
      [998.3, 439.5],
      [1001.5, 429.5],
    ] as Point[]
  ).map((p): [Point, Style] => [p, { wall: CREAM, skip: true }]),
  // Municipio
  [[345, 68], { wall: SALMON, windows: "public", modelled: [1, 0] }],
  [[345, 61], { wall: SALMON, windows: "public" }],
  // Santi Pietro e Paolo
  [[461.5, 19], { wall: CREAM, windows: "none" }],
  // Its bell tower, see monuments.ts
  [[492.6, 22.6], { wall: "#b9795a", skip: true }],
  [[490, 21], { wall: "#b9795a", skip: true }],
  // San Rocco
  [[262, 16.2], { wall: PINK, windows: "none" }],
  [[260, 25], { wall: PINK }],
  // Madonna della Neve
  [[756, -190], { wall: PINK }],
  [[743, -189], { wall: PINK }],
  // White clock tower of Corvione
  [[2789.5, -1815.2], { wall: "#ece6d8", windows: "none", flat: true }],
  // Ostello Corvione, see schools.ts
  [
    [2791, -1825],
    { wall: "#f1ede2", brick: false, shutter: 0, modelled: [-1, 0] },
  ],
  // Asilo Mettica, see schools.ts
  [
    [3143, -1855],
    { wall: "#c9ac8d", brick: false, windows: "none", flat: true },
  ],
  [[3135, -1862.5], { wall: "#c9ac8d", brick: false }],
  [[3150.5, -1863], { wall: "#c9ac8d", brick: false }],
  // Gateway of Corvione: turrets and side doors, see monuments.ts
  ...(
    [
      [2788, -1803.2],
      [2787, -1801],
      [2787.7, -1810],
      [2786.5, -1811.8],
    ] as Point[]
  ).map((p): [Point, Style] => [p, { wall: PINK, skip: true }]),
  // Cemetery, see cemetery.ts
  ...Object.values(WINGS).map((p): [Point, Style] => [
    p,
    { wall: CREAM, skip: true },
  ]),
  // Fiesse, see fiesse.ts: San Lorenzo with its bell tower, San Rocco
  [[1986, 2438], { wall: "#ead9b2", skip: true }],
  [[1984, 2420], { wall: "#ddd3bd" }],
  [[1974.9, 2408.4], { wall: "#b98a6b", skip: true }],
  [[2438, 2133], { wall: "#f1efe8", windows: "none" }],
  [[2435, 2123], { wall: "#efe6cf", windows: "none" }],
  // Caseificio Scala, see dairy.ts
  [[2428.5, 1849], { wall: "#efd58a", skip: true }],
  // Asola, see asola.ts: cathedral, town hall, Monte dei Pegni, Disciplini
  ...(
    [
      [9360, 3768],
      [9349, 3779],
      [9367, 3777],
      [9355, 3755],
    ] as Point[]
  ).map((p): [Point, Style] => [p, { wall: "#e6d8bf", windows: "none" }]),
  ...(
    [
      [9386, 3763],
      [9383, 3750],
      [9385, 3774],
    ] as Point[]
  ).map((p): [Point, Style] => [
    p,
    { wall: "#b98f72", brick: true, windows: "none" },
  ]),
  [
    [9379, 3820],
    {
      wall: "#f3dfa3",
      brick: false,
      arcade: 5.4,
      windows: "none",
      flat: true,
      roof: "#a9a094",
    },
  ],
  [[9387, 3825], { wall: "#f3dfa3", brick: false, windows: "public" }],
  [
    [9322, 3758],
    { wall: "#c3dbe0", brick: false, shutter: 0, modelled: [1, 0] },
  ],
  [[9365, 3735], { wall: "#eee2c8", windows: "none" }],
  // Asola, see asola-sites.ts and asola-services.ts
  ...(
    [
      // Centro Funerario Giani
      [
        [[8020, 3392]],
        { wall: "#8d8c8a", brick: false, windows: "none", flat: true },
      ],
      // School
      [
        [[9638, 3762.5]],
        {
          wall: "#d9c4a0",
          brick: false,
          windows: "none",
          arcade: 5.1,
          flat: true,
          roof: "#b06045",
        },
      ],
      [
        [[9674.7, 3764.3]],
        { wall: "#d9c4a0", brick: false, windows: "none", roof: "#b06045" },
      ],
      // Liberty houses
      [[[9587.5, 3800.2]], { wall: "#eee3c9", brick: false, windows: "none" }],
      [
        [
          [9594.5, 3808.5],
          [9597.3, 3804.1],
        ],
        {
          wall: "#eee3c9",
          brick: false,
          windows: "none",
          flat: true,
          roof: "#c4b8a2",
        },
      ],
      [[[9568.4, 3798.4]], { wall: "#f2efe6", brick: false, windows: "none" }],
      // Barracks
      [
        [[9495.3, 3571]],
        { wall: "#e9e6ec", brick: false, windows: "none", roof: "#a85f48" },
      ],
      // Station
      [
        [
          [8553.6, 3872.9],
          [8550.3, 3853.8],
          [8552.9, 3880.7],
        ],
        { wall: "#e2b45c", brick: false, windows: "none", roof: "#b5694c" },
      ],
      // Pools
      [
        [
          [10038.7, 4112.2],
          [10036.4, 4117.5],
        ],
        {
          wall: "#eeeeea",
          brick: false,
          windows: "none",
          flat: true,
          roof: "#e3e4e1",
          school: SOLAR,
        },
      ],
      [
        [
          [10034.8, 4140.8],
          [10051.3, 4137.9],
        ],
        {
          wall: "#eeeeea",
          brick: false,
          windows: "none",
          flat: true,
          roof: "#dcdeda",
          school: SOLAR,
        },
      ],
      [
        [
          [10010.2, 4106.2],
          [9998.4, 4157.9],
          [10014, 4134.2],
          [10065.9, 4141.2],
          [10024.5, 4138.2],
          [10066.3, 4107.2],
          [9992.1, 4112.8],
          [10017.3, 4125.5],
          [9992.6, 4141.4],
          [10018.3, 4139.9],
          [10014.5, 4150.2],
          [10005.5, 4162.3],
          [10001.2, 4133.2],
          [9983.9, 4158.4],
          [9999.9, 4160.3],
        ],
        { wall: "#eeeeea", brick: false, flat: true, roof: "#e3e4e1" },
      ],
      [[[10002, 4190.2]], { wall: "#e9dfcb", brick: false, roof: "#a8453c" }],
      // Hospital
      [
        [
          [9194.6, 3523.6],
          [9220.3, 3525.6],
          [9276.1, 3561.3],
          [9222.5, 3502.5],
          [9220.6, 3493.2],
          [9209.7, 3511.5],
          [9221.1, 3542.5],
          [9170.2, 3527.1],
          [9231.8, 3520.8],
          [9223.5, 3567.9],
          [9224.9, 3578.3],
        ],
        {
          wall: "#dd9f82",
          brick: false,
          windows: "none",
          flat: true,
          roof: "#b9beb8",
        },
      ],
      [
        [[9233.9, 3576.6]],
        {
          wall: "#e8cfa8",
          brick: false,
          windows: "none",
          flat: true,
          roof: "#b06a50",
        },
      ],
      [
        [[9296.1, 3585.2]],
        { wall: "#e8cfa8", brick: false, windows: "none", roof: "#b06a50" },
      ],
      [
        [[9235.4, 3491.3]],
        {
          wall: "#eeeeea",
          brick: false,
          windows: "none",
          flat: true,
          roof: "#f1f1ed",
        },
      ],
      // McDonald's
      [
        [[9863, 4238]],
        {
          wall: "#6a665f",
          brick: false,
          windows: "none",
          flat: true,
          roof: "#d9d6cc",
        },
      ],
      // B-Petrol
      [
        [[7427.8, 5199.2]],
        {
          wall: "#d9dad5",
          brick: false,
          windows: "none",
          flat: true,
          roof: "#a3a5a1",
        },
      ],
    ] as [Point[], Style][]
  ).flatMap(([points, style]) => points.map((p): [Point, Style] => [p, style])),
  // Castelnuovo: Santa Margherita with its bell tower
  [[12832, 1008], { wall: "#f3d596", windows: "church" }],
  [[12844.9, 1002], { wall: "#b98f72", skip: true }],
  ...SEEN.map(([x, z, wall, shutter, brick = false]): [Point, Style] => [
    [x, z],
    // The castle is surveyed as a farm building.
    { wall, shutter, brick, as: brick && x > 600 ? "house" : undefined },
  ]),
];
/** Blank walls for the burial chapels of Fiesse. */
const TOMBS: Record<string, Style> = {
  house: { wall: CREAM, as: "annex", brick: false, windows: "none" },
  annex: { wall: CREAM, brick: false, windows: "none" },
};
let handmade: Record<string, Style> | undefined;
export const landmarkStyle = (f: Feature) => {
  // Not sooner: the towns import this module too.
  handmade ??= Object.assign(
    {},
    FRONT_STYLES.gambara,
    ...Object.values<TownCode>(TOWN_CODE).map((t) => t.handmade),
  ) as Record<string, Style>;
  const known = handmade[f.id];
  if (known) return known;
  if (
    f.id.startsWith("go-") &&
    ["industrial", "warehouse"].includes(f.tags.building) &&
    f.tags.gottolengo !== "pacetti" &&
    f.tags.name !== "Coop"
  ) {
    const [wall, trim] = [
      ["#b2c9d1", "#42677b"],
      ["#e6d3ad", "#976346"],
      ["#d9bfac", "#914d40"],
      ["#bdcbb7", "#4b6c59"],
      ["#d6c6b6", "#647d8a"],
    ][hash(f.id) % 5];
    return { wall, trim, brick: false, as: "industrial" };
  }
  return f.tags.gottolengo === "pacetti"
    ? {
        wall: "#dedbd1",
        roof: "#a6a7a1",
        flat: true,
        brick: false,
        windows: "none" as const,
      }
    : f.id === "go-v1102" || f.id === "go-v1327"
      ? {
          wall: "#97c9df",
          roof: "#a36f55",
          brick: false,
          flat: f.id === "go-v1327",
          windows: "none" as const,
        }
      : f.id === "go-parish-tower"
        ? { wall: CREAM, skip: true }
        : f.id === "go-v89"
          ? {
              wall: "#e5dfcb",
              roof: "#9b6b52",
              brick: false,
              windows: "none" as const,
            }
          : f.id === "go-ins-store" ||
              (f.id.startsWith("go-") && f.tags.name === "Coop")
            ? {
                wall: "#e7e5df",
                roof: "#e0e0d9",
                as: "industrial",
                flat: true,
                windows: "none" as const,
              }
            : f.tags.cemetery === "isorella"
              ? {
                  wall: "#e9e3b8",
                  roof: "#aaa9a1",
                  brick: false,
                  flat: true,
                  as: "annex",
                  windows: "none" as const,
                }
              : f.tags.cemetery === "ghedi"
                ? {
                    wall: "#c9c6bc",
                    roof: "#dddcd6",
                    brick: false,
                    flat: true,
                    as: "annex",
                    windows: "none" as const,
                  }
                : f.tags.cemetery === "gottolengo"
                  ? {
                      wall: "#e5dfcc",
                      roof: "#b9b9af",
                      brick: false,
                      flat: true,
                      as: "annex",
                      windows: "none" as const,
                    }
                  : f.tags.cemetery === "fiesse"
                    ? {
                        wall: "#e6dfcf",
                        roof: f.id === "fi-v408" ? "#a9765d" : "#b5b2a8",
                        as: "annex",
                        brick: false,
                        windows: "none" as const,
                        flat: f.id !== "fi-v408",
                        skip: f.id === "fi-v1608",
                      }
                    : f.tags.school === "gottolengo"
                      ? {
                          wall: "#eddda9",
                          roof: "#a6654f",
                          windows: "none" as const,
                        }
                      : f.tags.name === "Torre Mangeri" || f.id === "v3657"
                        ? { wall: "#b88b6d", skip: true }
                        : (STYLES.find(([p]) =>
                            f.polygons?.some((polygon) =>
                              pointInPolygon(p, polygon),
                            ),
                          )?.[1] ??
                          (f.tags.cemetery === "asola"
                            ? {
                                ...TOMBS.house,
                                wall: "#cfcabd",
                                // The gate carries its own roof.
                                flat: f.id.startsWith("as-gate"),
                              }
                            : f.tags.cemetery
                              ? TOMBS[f.tags.building]
                              : undefined));
};

export function gable(
  w: Wall,
  layers: Layers,
  [t0, t1, y, rise]: [number, number, number, number],
  out: number,
  color: string,
  curved = false,
  trim = WHITE,
) {
  const steps = curved ? 10 : 2;
  const outline = Array.from(
    { length: steps + 1 },
    (_, i): [number, number] => {
      const k = i / steps;
      return [
        t0 + (t1 - t0) * k,
        y +
          rise *
            (curved ? Math.sin(Math.PI * k) ** 0.8 : 1 - Math.abs(2 * k - 1)),
      ];
    },
  );
  const middle = (t0 + t1) / 2;
  for (let i = 1; i < outline.length; i++) {
    const [a, b] = [outline[i - 1], outline[i]];
    layers.plain.tri(
      w.at(b[0], out, b[1]),
      w.at(middle, out, y),
      w.at(a[0], out, a[1]),
      color,
    );
    layers.plain.tri(
      w.at(a[0], -0.4, a[1]),
      w.at(middle, -0.4, y),
      w.at(b[0], -0.4, b[1]),
      color,
    );
    // Moulding along the top edge.
    const strip = (o0: number, o1: number, d0: number, d1: number) =>
      layers.plain.quad(
        w.at(b[0], o0, b[1] + d0),
        w.at(a[0], o0, a[1] + d0),
        w.at(a[0], o1, a[1] + d1),
        w.at(b[0], o1, b[1] + d1),
        trim,
      );
    strip(out + 0.25, out + 0.25, -0.3, 0.12);
    strip(out + 0.25, -0.4, 0.12, 0.12);
  }
}

type Bay = [cell: Cell, t: number, y: number, w: number, h: number];
export function front(
  w: Wall,
  o: {
    height: number;
    wall: string;
    out: number;
    pilasters: number[];
    bands: number[];
    bays: Bay[];
    quoins?: boolean;
  },
) {
  w.slab([0, w.length, 0, o.height], o.out, o.wall, "plaster", -0.3);
  w.slab([0, w.length, 0, 0.8], o.out + 0.1, "#d8d0c0", "plain");
  for (const y of o.bands)
    w.slab(
      [-0.1, w.length + 0.1, y - 0.25, y + 0.2],
      o.out + 0.35,
      WHITE,
      "plain",
    );
  for (const t of o.pilasters)
    w.slab(
      [t - 0.4, t + 0.4, 0.8, o.height - 0.2],
      o.out + 0.15,
      WHITE,
      "plain",
    );
  if (o.quoins)
    for (const t of [0, w.length])
      for (let y = 0.8, i = 0; y < o.height - 0.5; y += 0.5, i++) {
        const l = i % 2 ? 0.45 : 0.7;
        const from = t ? t - l : 0;
        w.slab([from, from + l, y, y + 0.44], o.out + 0.05, WHITE);
      }
  for (const [cell, t, y, width, h] of o.bays)
    w.opening(cell, t, y, width, h, 0, o.out + 0.06);
}

/** Buildings everybody in Gambara would recognise, modelled by hand. */
export function addLandmarks(at: (p: Point) => Layers, nav: Navigation) {
  // Municipio: gabled centre with clock and flags, facing east on the square.
  {
    const layers = at([366, 80]);
    const centre = new Wall([368.9, 75.9], [367.6, 88.6], layers);
    const L = centre.length;
    front(centre, {
      height: 11.3,
      wall: SALMON,
      out: 0.12,
      pilasters: [0.4, 4.3, L - 4.3, L - 0.4],
      bands: [5.7, 11.2],
      bays: [
        ["arched", 2.3, 0.7, 2.3, 3.9],
        ["portal", L / 2, 0, 2.3, 4.3],
        ["arched", L - 2.3, 0.7, 2.3, 3.9],
        ["arched", 2.3, 6.9, 1.6, 2.7],
        ["arched", L / 2, 6.9, 1.6, 2.7],
        ["arched", L - 2.3, 6.9, 1.6, 2.7],
      ],
    });
    gable(centre, layers, [0, L, 11.3, 2.9], 0.12, SALMON);
    centre.opening("clock", L / 2, 11.7, 1.3, 1.6, 0, 0.2);
    ["#2d4fa3", "#f2f2ee", "#2f8f4a"].forEach((color, i) => {
      const t = L / 2 - 1.1 + i * 1.1;
      const p = centre.at(t, 0.9, 6.2);
      layers.detail.box(0.05, 2.3, 0.05, p[0], 5.7, p[2], "#d8d5cc");
      const flag = (a: number, b: number, c: string) => {
        const q: V3[] = [
          centre.at(t, 0.95 + a, 6.9),
          centre.at(t, 0.95 + b, 6.8),
          centre.at(t, 0.95 + b, 7.9),
          centre.at(t, 0.95 + a, 8),
        ];
        layers.detail.quad(q[0], q[1], q[2], q[3], c);
        layers.detail.quad(q[3], q[2], q[1], q[0], c);
      };
      if (i === 1) {
        flag(0, 0.4, "#2f8f4a");
        flag(0.4, 0.8, color);
        flag(0.8, 1.2, "#c23b35");
      } else flag(0, 1.2, color);
    });
    for (const [p, q, outside] of [
      [[367.95, 66.1], [367.5, 75.8], false],
      [[366.4, 88.6], [365.15, 98], true],
    ] as [Point, Point, boolean][]) {
      const wing = new Wall(p, q, layers),
        l = wing.length;
      const far = outside ? l - 2 : 2,
        near = outside ? 2.4 : l - 2.4,
        step = outside ? 1 : -1;
      front(wing, {
        height: 11.3,
        wall: SALMON,
        out: 0.3,
        pilasters: [],
        bands: [5.7, 11.2],
        quoins: true,
        bays: [
          ["arched", near, 0.9, 1.6, 3.2],
          ["arched", near + step * 2.5, 0.9, 1.6, 3.2],
          ["arched", far, 0.9, 1.6, 3.2],
          ["arched", near, 6.9, 1.4, 2.6],
          ["triple", far, 6.9, 2.4, 2.5],
        ],
      });
    }
  }
  // Santi Pietro e Paolo: two orders under a curved, painted pediment.
  {
    const layers = at([461, 19]);
    const w = new Wall([462.5, 26.9], [459.2, 11.2], layers),
      L = w.length;
    front(w, {
      height: 12.6,
      wall: CREAM,
      out: 0.15,
      pilasters: [0.5, 1.6, 4.8, 5.8, L - 5.8, L - 4.8, L - 1.6, L - 0.5],
      bands: [6.9, 12.5],
      bays: [
        ["woodDoor", L / 2, 0.4, 2.4, 4.4],
        ["bigWindow", L / 2, 8.2, 2.2, 3.2],
        ["churchWindow", 3.2, 8.4, 1.1, 2.4],
        ["churchWindow", L - 3.2, 8.4, 1.1, 2.4],
      ],
    });
    w.slab([3.9, L - 3.9, 12.6, 14.4], 0.15, CREAM, "plain", -0.4);
    gable(w, layers, [3.6, L - 3.6, 14.4, 2.1], 0.15, CREAM, true);
    w.opening("fresco", L / 2, 12.9, 2, 2.6, 0, 0.45);
    for (const t of [0.5, 2.6, L - 2.6, L - 0.5]) {
      const [x, , z] = w.at(t, 0, 0);
      layers.plain.box(0.5, 0.5, 0.5, x, 12.7, z, WHITE);
      layers.plain.box(0.45, 1, 0.45, x, 13.2, z, WHITE, 0.35);
    }
    const [x, , z] = w.at(L / 2, 0, 0);
    layers.plain.box(0.6, 0.6, 0.6, x, 16.5, z, WHITE);
    layers.detail.box(0.08, 1.7, 0.08, x, 17, z, "#4a4a48");
    layers.detail.box(0.08, 0.08, 0.8, x, 18.1, z, "#4a4a48");
    // The churchyard stands behind a brick retaining wall, with steps up to it
    // from the street in front and from the square behind.
    for (const s of STAIRS) flight(s, at, nav);
    const { wall } = CHURCHYARD;
    for (let i = 1; i < wall.length; i++) {
      const [a, b] = [wall[i - 1], wall[i]];
      if ([a, b].some((p) => nav.roadClearance(p) < 0.4)) continue;
      nav.addWall(a, b);
      const whole = new Wall(a, b, layers);
      const n = Math.ceil(whole.length / 2.5);
      for (let k = 0; k < n; k++) {
        const [p, q] = [k, k + 1].map((j) =>
          whole.point((j * whole.length) / n, 0),
        );
        const middle = ((k + 0.5) * whole.length) / n;
        const low =
          Math.min(
            ...[0, 1].map((j) =>
              elevation(whole.point(((k + j) * whole.length) / n, 0.5)),
            ),
          ) - 0.15;
        const height = elevation(whole.point(middle, -0.6)) - low + 0.8;
        const stretch = at(p);
        for (const b of Object.values(stretch)) b.lift = low;
        gardenWall(stretch, p, q, height, "#b8795a", "brick", "#c9b9a2");
      }
    }
  }
  // San Rocco: pink and white, green door, flush with the main road.
  {
    const layers = at([262, 16]);
    const w = new Wall([256.5, 14.8], [267.1, 16.7], layers),
      L = w.length;
    front(w, {
      height: 13,
      wall: PINK,
      out: 0.15,
      pilasters: [0.5, 1.7, L - 1.7, L - 0.5],
      bands: [6.8, 12.9],
      bays: [
        ["greenDoor", L / 2, 0, 2.3, 4],
        ["churchWindow", L / 2, 7.8, 2.1, 3.1],
      ],
    });
    gable(w, layers, [0, L, 13, 2.4], 0.15, PINK);
  }
}

/** Cobbled treads with a stone edge; the lowest die into the sloping street. */
function flight(s: Stairs, at: (p: Point) => Layers, nav: Navigation) {
  const foot = new Wall(s.a, s.b, at(s.a));
  const tread = s.depth / s.steps,
    cells = Math.ceil(foot.length / 1.5);
  const EDGE = "#d3cbba",
    COBBLE = "#a39c8f";
  const level = (k: number) => terrace() - (s.steps - k) * s.rise;
  const ground = (t: number, into: number) => surveyed(foot.point(t, -into));
  const layers = at(s.a);
  for (const b of Object.values(layers)) b.lift = 0;
  for (let c = 0; c < cells; c++) {
    const [t0, t1] = [c, c + 1].map((j) => (j * foot.length) / cells);
    for (let k = 1; k <= s.steps; k++) {
      const [near, far] = [(k - 1) * tread, k * tread];
      const y = level(k);
      // Risers stop at the ground, which never hides what is below it.
      const [low0, low1] = [t0, t1].map((t) =>
        Math.min(y, Math.max(ground(t, near), k > 1 ? level(k - 1) : -99)),
      );
      if (Math.min(low0, low1) >= y) continue;
      const flat = (from: number, to: number, color: string) =>
        layers.plain.quad(
          foot.at(t1, -from, y),
          foot.at(t0, -from, y),
          foot.at(t0, -to, y),
          foot.at(t1, -to, y),
          color,
        );
      flat(near, near + 0.16, EDGE);
      flat(near + 0.16, far, COBBLE);
      layers.plain.quad(
        foot.at(t1, -near, low1),
        foot.at(t0, -near, low0),
        foot.at(t0, -near, y),
        foot.at(t1, -near, y),
        "#bdb5a4",
      );
    }
  }
  const t = s.parapet === "a" ? 0 : foot.length;
  nav.addWall(foot.point(t, 0), foot.point(t, -s.depth));
  for (let k = 1; k <= s.steps; k++) {
    const [near, far] = [(k - 1) * tread, k * tread];
    const low = Math.min(ground(t, near), ground(t, far));
    const top = Math.max(level(k), ground(t, near), ground(t, far)) + 0.35;
    const [p, q] = [foot.point(t, -near), foot.point(t, -far)];
    const stretch = at(p);
    for (const b of Object.values(stretch)) b.lift = low;
    gardenWall(stretch, p, q, top - low, "#b8795a", "brick", "#c9b9a2");
  }
}

/** Free-standing wall with both faces, ends and a capping course. */
export function gardenWall(
  layers: Layers,
  a: Point,
  b: Point,
  height: number,
  color: string,
  layer: Layer,
  cap: string,
) {
  const foot = raised(a) || raised(b) ? 0 : -0.25;
  for (const [p, q] of [
    [a, b],
    [b, a],
  ]) {
    const w = new Wall(p, q, layers);
    if (w.length < 0.05) return;
    w.panel(layer, [0, w.length, foot, height], 0.12, color);
    w.panel("detail", [-0.05, w.length + 0.05, height, height + 0.1], 0.2, cap);
    layers.detail.quad(
      w.at(w.length, 0.2, height + 0.1),
      w.at(0, 0.2, height + 0.1),
      w.at(0, 0, height + 0.2),
      w.at(w.length, 0, height + 0.2),
      cap,
    );
    layers.detail.quad(
      w.at(0, -0.12, foot),
      w.at(0, 0.12, foot),
      w.at(0, 0.12, height),
      w.at(0, -0.12, height),
      color,
    );
  }
}
