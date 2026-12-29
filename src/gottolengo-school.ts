import type { Point } from "./geo";
import { SCHOOL_BLOCKS } from "./gottolengo";
import type { MeshBuilder } from "./mesh";
import type { Navigation } from "./navigation";
import type { Signs } from "./shops";
import { dress, pane, Site } from "./site";
import type { At } from "./street";
import type { WorldData } from "./types";

/** Parallel bays beside the school and on the nearby forecourt. */
export const SCHOOL_BAYS = [
  ...[-3740, -3734.4, -3728.8, -3694, -3688.4, -3682.8].map((z) => ({
    point: [-1986.05 - (z + 3740) * 0.087, z] as Point,
    heading: -Math.atan(0.087),
  })),
  ...[0, 1, 2].map((i) => ({
    point: [-1991.8 + i * 0.8, -3793 + i * 5.4] as Point,
    heading: Math.atan(0.8 / 5.4),
  })),
];
/** Marked crossings from the OSM survey at the school and on Via Roma. */
const CROSSINGS: [Point, Point][] = [
  [
    [-1986.87, -3769.52],
    [-1987.3, -3766.18],
  ],
  [
    [-1959.01, -3768.22],
    [-1951.09, -3767.6],
  ],
  [
    [-2014.6, -3715.8],
    [-2006.2, -3716.6],
  ],
];

export function addGottolengoSchool(
  data: WorldData,
  at: At,
  nav: Navigation,
  signs: Signs,
  paving: { marks: MeshBuilder },
) {
  for (const id of SCHOOL_BLOCKS) {
    const height = Number(data.features.find((f) => f.id === id)!.tags.height);
    const site = new Site(data, at, id);
    const rows = [1.5, 5.8, 10.1].filter((y) => y + 2.5 < height - 0.6);
    dress(site, nav, {
      pitch: 3.3,
      rows: rows.map((y) => ({
        y,
        w: 1.5,
        h: 2.5,
        pane: {
          frame: "#f2efe4",
          roller: [0.35, "#e4e0d1"],
          border: 0.1,
        },
      })),
      bands: [
        [0, 0.5, 0.05, "#c2b9a2"],
        ...rows.map((y): [number, number, number, string] => [
          y - 0.18,
          y - 0.06,
          0.1,
          "#f2ead4",
        ]),
        [height - 0.3, height, 0.15, "#f2ead4"],
      ],
      except: id === "go-v2019" ? [[-1985, -3711]] : [],
    });
  }
  const school = new Site(data, at, "go-v2019");
  const entrance = school.wall([-1985, -3711]);
  const t = entrance.length - 2.7;
  const n = Math.floor((entrance.length - 0.4) / 3.3);
  for (let i = 0; i < n; i++) {
    const along = ((i + 0.5) * entrance.length) / n;
    for (const y of [1.5, 5.8, 10.1])
      if (y > 5 || Math.abs(along - t) > 2.1)
        pane(entrance, [along, y, 1.5, 2.5], {
          frame: "#f2efe4",
          roller: [0.35, "#e4e0d1"],
          border: 0.1,
        });
  }
  pane(entrance, [t, 0.05, 2.1, 3.25], {
    frame: "#ece9df",
    glass: "#4b5c5b",
  });
  signs.add(
    "SCUOLA MEDIA DON LUIGI STURZO",
    entrance,
    entrance.length / 2,
    4.5,
    17,
    school.floor,
    "#ede8d5",
    0.12,
    0.65,
    "#344952",
  );
  for (const {
    point: [x, z],
    heading,
  } of SCHOOL_BAYS) {
    const c = Math.cos(heading),
      s = Math.sin(heading);
    const point = (u: number, v: number): Point => [
      x + u * c + v * s,
      z - u * s + v * c,
    ];
    for (const side of [-1, 1])
      paving.marks.ribbon(
        [point(side * 1.1, -2.6), point(side * 1.1, 2.6)],
        0.1,
        "#efede5",
        false,
      );
    paving.marks.ribbon(
      [point(-1.1, -2.6), point(1.1, -2.6)],
      0.1,
      "#efede5",
      false,
    );
  }
  for (const [a, b] of CROSSINGS) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dx = (b[0] - a[0]) / length,
      dz = (b[1] - a[1]) / length;
    for (let t = 0.4; t < length - 0.2; t += 0.9) {
      const end = (side: number): Point => [
        a[0] + dx * t - dz * side,
        a[1] + dz * t + dx * side,
      ];
      paving.marks.ribbon([end(-1.3), end(1.3)], 0.45, "#efede5", false);
    }
  }
}
