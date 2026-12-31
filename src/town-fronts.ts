import { VILLAGE_FUEL } from "./bank-styles";
import type { Wall } from "./buildings";
import type { Point } from "./geo";
import { cashMachine } from "./postal";
import { glazing, station } from "./services";
import type { Front, Signs } from "./shops";
import { balusters, onWall, pane, Site, type Pane } from "./site";
import { pharmacyCross } from "./street";
import type { Works } from "./town-code";

const DARK = "#2f3336",
  GLASS = "#34454f",
  WHITE = "#f3f1ea",
  STONE = "#dcd8cc",
  GREEN = "#1f8a4c",
  SHUTTER = "#3f6b4a",
  BLUE = "#1d4f9c";

/** Same window at several places along the wall. */
const row = (
  w: Wall,
  at: number[],
  y: number,
  width: number,
  height: number,
  o: Pane,
) => at.forEach((t) => pane(w, [t, y, width, height], o));
/** n places spread evenly between two others. */
const spread = (a: number, b: number, n: number) =>
  Array.from({ length: n }, (_, i) => a + ((i + 0.5) * (b - a)) / n);

/** Opening under a round or low arch, in its surround. */
function arch(
  w: Wall,
  t: number,
  width: number,
  spring: number,
  rise: number,
  o: { frame: string; glass: string; mullion?: string; from?: number },
) {
  const from = o.from ?? 0;
  const shape = (e: number): Point[] => [
    [-width / 2 - e, from],
    [width / 2 + e, from],
    ...Array.from({ length: 9 }, (_, i): Point => {
      const a = (i * Math.PI) / 8;
      return [Math.cos(a) * (width / 2 + e), spring + Math.sin(a) * (rise + e)];
    }),
  ];
  const m = onWall(w, t);
  m.slab(shape(0.22), 0, 0.09, o.frame);
  m.slab(shape(0), 0, 0.12, o.glass);
  if (o.mullion)
    w.panel(
      "detail",
      [t - 0.04, t + 0.04, from, spring + rise],
      0.14,
      o.mullion,
    );
}

/** Slab with a pale railing. */
function balcony(w: Wall, t: number, width: number, y: number, color = STONE) {
  w.slab([t - width / 2, t + width / 2, y - 0.18, y], 1, color);
  const m = onWall(w, t);
  for (let x = -width / 2; x <= width / 2 + 0.01; x += 0.25)
    m.box(x, y, 0.95, 0.04, 0.9, 0.04, "#eceae4");
  m.box(0, y + 0.9, 0.95, width, 0.06, 0.07, "#eceae4");
}

type Kit = {
  site: (id: string) => Site;
  signs: Signs;
  fronts: Front[];
};
/** Letters on a band, right on the wall. */
const sign = (
  { signs }: Kit,
  s: Site,
  w: Wall,
  text: string,
  [t, y]: Point,
  room: number,
  color: string,
  o: { out?: number; height?: number; ink?: string } = {},
) =>
  signs.add(
    text,
    w,
    t,
    y,
    room,
    s.floor,
    color,
    o.out ?? 0.16,
    o.height ?? 0.5,
    o.ink,
  );
const atm = (k: Kit, s: Site, w: Wall, t: number) =>
  cashMachine(w, t, BLUE, k.signs, s.floor);
const INTESA = ["INTESA SANPAOLO", "#ece5d3", "#7a3a22"] as const;

function gambara(k: Kit) {
  {
    const s = k.site("v2558"),
      front = s.wall([535.5, 60.3]);
    const upper: Pane = { frame: WHITE, roller: [0.35, "#efeee8"] };
    for (const p of [
      [535.5, 60.3],
      [530.5, 69.4],
      [541.8, 65.8],
    ] as Point[]) {
      const w = s.wall(p),
        L = w.length;
      w.slab([-0.03, L + 0.03, 0, 3.9], 0.03, "#e6e0d1");
      w.slab([-0.2, L + 0.2, 3.9, 4.15], 0.25, STONE);
      w.slab([-0.4, L + 0.4, 10.1, 10.4], 0.5, "#5a4a3e");
      const n = Math.round(L / 2.9);
      for (let i = 0; i <= n; i++) {
        const t = 0.25 + (i * (L - 0.5)) / n;
        w.slab([t - 0.22, t + 0.22, 4.15, 10.1], 0.1, WHITE);
      }
      for (const y of [4.9, 7.7]) row(w, spread(0, L, n), y, 1.2, 1.7, upper);
      if (p[1] !== 60.3)
        row(w, spread(0, L, n), 1, 1.4, 2, { frame: WHITE, glass: "#3d6a56" });
    }
    const L = front.length,
      c = L / 2;
    row(front, [1.6, L - 1.6], 0.9, 1.7, 2.1, {
      frame: STONE,
      glass: "#3d6a56",
      out: 0.05,
    });
    glazing(front, [c - 0.95, c + 0.95, 0, 2.7], { frame: DARK, door: 0 });
    front.slab([c - 1.6, c + 1.6, 4.15, 4.4], 1, STONE);
    balusters(front, [c - 1.6, c + 1.6], 4.4, 0.85, STONE);
    sign(k, s, front, INTESA[0], [c, 3.35], 4, INTESA[1], { ink: INTESA[2] });
  }
  {
    const s = k.site("v2717"),
      w = s.wall([281.5, 17.2]),
      L = w.length;
    for (const t of [0, L - 0.5]) w.slab([t, t + 0.5, 0, 7.7], 0.12, STONE);
    w.slab([0, L, 0, 0.7], 0.08, STONE);
    w.slab([0, L, 3.95, 4.15], 0.14, STONE);
    arch(w, 3.1, 1.7, 2.1, 0.85, {
      frame: STONE,
      glass: "#6b4a30",
      mullion: "#3b2a1c",
    });
    arch(w, 7.6, 1.7, 2.1, 0.85, {
      frame: STONE,
      glass: DARK,
      mullion: "#8b9296",
    });
    row(w, [1.4, 5.4, 9.6], 1, 0.95, 1.6, { frame: STONE, bars: true });
    for (const t of [2, L / 2, L - 2]) {
      arch(w, t, 1.1, 6.2, 0.5, { frame: STONE, glass: GLASS, from: 4.6 });
      for (const d of [-0.95, 0.95])
        w.slab([t + d - 0.27, t + d + 0.27, 4.6, 6.4], 0.12, "#2f5a58");
    }
    w.slab([L / 2 - 1.5, L / 2 + 1.5, 4.15, 4.4], 1, WHITE);
    balusters(w, [L / 2 - 1.5, L / 2 + 1.5], 4.4, 0.85, WHITE);
    const m = onWall(w, L / 2 + 1.2, 0.9);
    m.bar([0, 5.2, 0], [0, 7, 0.9], 0.03, 0.03, STONE, 5);
    for (const [i, color] of ["#2f8f4e", WHITE, "#c9302c"].entries())
      m.box(0, 5.5, 0.35 + i * 0.22, 0.03, 1, 0.22, color);
    for (const t of [3.1, 7.6])
      sign(k, s, w, "CASSA PADANA", [t, 3.55], 2.6, BLUE, { height: 0.4 });
    for (const p of [
      [275.5, 27.4],
      [286.6, 24.5],
    ] as Point[]) {
      const side = s.wall(p);
      const ts = spread(0.6, side.length, Math.floor(side.length / 3.6));
      row(side, ts, 1.1, 1, 1.5, { frame: STONE, bars: true });
      row(side, ts, 4.7, 1, 1.6, { frame: STONE, leaves: "#2f5a58" });
    }
  }
  {
    const s = k.site("v2305");
    for (const w of s.walls()) {
      const L = w.length,
        ts = spread(0.3, L, Math.floor(L / 3));
      w.slab([0, L, 0, 0.8], 0.06, "#c9c1ae");
      w.slab([0, L, 4, 4.18], 0.1, WHITE);
      w.slab([-0.2, L + 0.2, 10.5, 10.75], 0.3, WHITE);
      const front = k.fronts.find((f) => f.place.name === "Poste Italiane");
      const shop = front && Math.abs(w.point(L / 2, 0)[1] - 27.1) < 1;
      for (const t of ts) {
        const [x, z] = w.point(t, 0);
        if (!shop || Math.hypot(x - front.p[0], z - front.p[1]) > 5)
          pane(w, [t, 1.2, 1.1, 1.9], { frame: WHITE, bars: true });
        pane(w, [t, 5, 1.1, 1.9], { frame: WHITE, leaves: SHUTTER });
        pane(w, [t, 8.7, 0.95, 0.8], { frame: WHITE });
      }
    }
  }
}

/** Bank of Remedello, set back from Via Roma behind its garden. */
function remedello(k: Kit) {
  const s = k.site("re-v1282"),
    w = s.wall([5900, -2641.5]),
    L = w.length;
  glazing(w, [0.6, L - 0.6, 0, 2.8], { frame: DARK, door: 2, bare: true });
  w.slab([-0.3, L + 0.3, 2.95, 4.1], 1.6, "#ddd3bd");
  const m = onWall(w, 0);
  for (const t of [0.4, 5, 10, L - 0.4])
    m.box(-t, 0, 1.35, 0.3, 2.95, 0.3, "#cfc5b0");
  for (const t of [3.6, 10.6])
    sign(k, s, w, INTESA[0], [t, 3.5], 5, INTESA[1], {
      out: 1.66,
      ink: INTESA[2],
      height: 0.6,
    });
  atm(k, s, w, 7.5);
  const block = k.site("re-v267");
  const front = block.wall([5889.3, -2641]);
  row(front, [3], 0.9, 4.6, 1.2, { frame: DARK });
  row(front, [3.2], 4.3, 1, 1.7, { frame: WHITE, leaves: "#8f979b" });
  row(block.wall([5884.2, -2642.4]), [2], 4.3, 1, 1.5, {
    frame: WHITE,
    roller: [0.5, "#e3e1da"],
  });
  const side = block.wall([5883.7, -2651.2]);
  for (const y of [1, 4.3])
    row(side, spread(0, side.length, 5), y, 1.1, 1.5, { frame: WHITE });
  const above = block.wall([5899.5, -2647.7]);
  row(above, spread(0, above.length, 4), 4.6, 1.2, 1.5, {
    frame: WHITE,
    roller: [0.5, "#8a5a44"],
  });
}

function fiesse(k: Kit) {
  const s = k.site("fi-v1327"),
    w = s.wall([2426.1, 2735.5]),
    L = w.length;
  w.slab([0, L, 0, 0.5], 0.1, "#8d8d88");
  glazing(w, [0.3, 2.4, 0, 2.7], { frame: "#6f7679", door: 0, bare: true });
  w.panel("detail", [2.9, L - 0.2, 0.5, 3], 0.05, GLASS);
  const m = onWall(w, 0);
  for (let t = 3; t < L - 0.2; t += 0.55)
    m.bar([-t, 0.5, 0.12], [-t - 0.3, 3.05, 0.4], 0.09, 0.09, "#d3cab0", 4);
  w.slab([2.7, L, 3.05, 3.85], 0.42, WHITE);
  sign(k, s, w, "BCC AGROBRESCIANO", [6.2, 3.45], 5.6, BLUE, { out: 0.46 });
  atm(k, s, w, 2.75);
  for (const t of [1.6, 4.9, 8.2]) pane(w, [t, 5.5, 1.9, 0.9], { frame: DARK });
  for (const t of [3.3, 6.6]) pane(w, [t, 4.7, 0.6, 2], { frame: DARK });
  // Reeds painted on the tower by the entrance.
  for (const p of [
    [2418.5, 2735.5],
    [2416.4, 2738.5],
  ] as Point[]) {
    const tower = s.wall(p);
    tower.slab([0, tower.length, 0, 8.2], 0.06, "#dfe3cf");
    const reeds = onWall(tower, 0, 0.09);
    for (let t = 0.3, i = 0; t < tower.length - 0.2; t += 0.34, i++)
      reeds.bar(
        [-t, 0.1, 0],
        [-t - (i % 2 ? 0.12 : -0.1), 3.4 + ((i * 7) % 5) * 0.6, 0],
        0.06,
        0.03,
        ["#5f8a47", "#7fa35a", "#456f3d"][i % 3],
        4,
      );
  }
  for (const p of [
    [2430.3, 2740.1],
    [2422.8, 2742.8],
  ] as Point[]) {
    const side = s.wall(p);
    for (const y of [1.2, 5])
      row(
        side,
        spread(0, side.length, Math.floor(side.length / 3.2)),
        y,
        1.4,
        1.2,
        {
          frame: DARK,
        },
      );
  }
}

function isorella(k: Kit) {
  {
    const s = k.site("is-v968"),
      w = s.wall([2631.1, -6069.8]),
      west = s.wall([2622.5, -6063.8]),
      L = w.length;
    const red = { frame: "#7c2f2a", border: 0.1 };
    glazing(w, [5.5, L - 0.6, 0, 2.7], { frame: DARK, door: 2, bare: true });
    pane(w, [2.8, 0.5, 3.6, 2.1], { frame: "#1e2022", border: 0.2 });
    w.slab([0, L, 3.1, 4.15], 1.3, "#a9a9a4");
    sign(k, s, w, "BANCA CREMASCA E MANTOVANA", [L / 2, 3.62], 9, BLUE, {
      out: 1.35,
      height: 0.65,
    });
    row(w, spread(0, L, 5), 4.3, 1.3, 1.9, red);
    atm(k, s, w, 5);
    west.slab([0, west.length, 0, 0.6], 0.08, "#8f9ba6");
    west.slab([0, west.length, 3.1, 3.5], 0.08, "#8f9ba6");
    const front = Math.hypot(
      west.point(0, 0)[0] - 2624,
      west.point(0, 0)[1] + 6071,
    );
    const from = (t: number) => (front < 5 ? t : west.length - t);
    row(west, [from(2.2), from(5.4)], 0.8, 2.4, 1.9, { frame: DARK });
    row(west, spread(0, west.length, 3), 4.6, 1, 1.2, red);
    const south = s.wall([2628.7, -6055.5]);
    pane(south, [south.length / 2, 4.6, 8, 1.2], { frame: DARK });
    row(s.wall([2637.3, -6061.4]), [3, 7, 11], 4.5, 1.2, 1.4, red);
  }
  {
    const s = k.site("is-v82");
    const blind: Pane = { frame: WHITE, roller: [0.8, "#a8503f"] };
    for (const w of s.walls()) {
      const L = w.length;
      w.slab([0, L, 0, 3.2], 0.02, "#b9b6ab");
      for (let i = 0; i < L * 2; i++)
        w.panel(
          "detail",
          [
            (i * 0.5) % L,
            Math.min(L, ((i * 0.5) % L) + 0.45),
            0.3 + ((i * 7) % 5) * 0.55,
            0.75 + ((i * 7) % 5) * 0.55,
          ],
          0.035,
          i % 2 ? "#a5a298" : "#c9c6bb",
        );
      w.slab([-0.7, L + 0.7, 6.8, 7.05], 0.75, "#ece8dc");
      if (L > 6)
        row(w, spread(0, L, Math.floor(L / 2.7)), 4.2, 1.2, 1.7, blind);
    }
    const w = s.wall([2307.1, -6013]);
    glazing(w, [2.4, 4.6, 0, 2.5], { frame: WHITE, door: 0, bare: true });
    row(w, [1.1, 5.9], 0.9, 1.4, 1.5, { frame: WHITE, glass: "#5d8f86" });
    sign(k, s, w, INTESA[0], [3.5, 3.2], 5, INTESA[1], { ink: INTESA[2] });
    row(s.wall([2308.5, -6020.7]), [2, 5.5], 0.9, 1.6, 1.5, {
      frame: WHITE,
      glass: "#5d8f86",
    });
    const south = s.wall([2302.7, -6008.8]);
    row(south, [2.5, 7], 0.3, 1.3, 2.2, { frame: WHITE, glass: "#5d8f86" });
    balcony(south, south.length / 2, south.length - 0.4, 3.6);
  }
  {
    const s = k.site("is-v2436"),
      w = s.wall([2204.7, -5982.5]),
      L = w.length;
    // Recessed glass of the cut corner, on the building behind.
    const main = k.site("is-v2353"),
      inner = main.wall([2202.2, -5983.9]);
    glazing(inner, [0.5, inner.length - 0.5, 0, 2.9], {
      frame: DARK,
      door: 1,
      bare: true,
    });
    row(w, spread(0, L, 2), 4.5, 1.5, 1.6, { frame: "#8b8f90" });
    w.slab([-0.3, L + 0.3, 7.2, 7.55], 0.35, WHITE);
    sign(k, s, w, "CASSA PADANA", [L / 2, 3.55], 3.6, BLUE, { height: 0.4 });
    const long = main.wall([2193.9, -5986.7]);
    long.slab([0, long.length, 0, 0.7], 0.08, "#9a9b98");
    long.slab([-0.3, long.length + 0.3, 7.2, 7.55], 0.35, WHITE);
    long.panel("detail", [3.2, long.length - 0.8, 1.6, 2.7], 0.08, GLASS);
    for (let t = 3.2; t < long.length - 0.7; t += 1.2)
      long.slab([t - 0.06, t + 0.06, 1.6, 2.7], 0.12, DARK);
    row(long, spread(0, long.length, 5), 4.5, 1.2, 1.6, { frame: "#8b8f90" });
    atm(k, main, long, 1.8);
  }
}

function mps(k: Kit) {
  const s = k.site("gh-v2625"),
    w = s.wall([-1100, -16278.1]),
    L = w.length,
    side = s.wall([-1084.7, -16274.3]);
  const leaves = { frame: WHITE, leaves: "#a8643a" };
  for (const f of [w, side]) {
    f.slab([0, f.length, 0, 0.6], 0.07, STONE);
    f.slab([-0.2, f.length + 0.2, 7.7, 7.95], 0.35, "#4d7a5c");
    row(
      f,
      spread(0, f.length, Math.floor(f.length / 3.2)),
      4.7,
      1.1,
      1.7,
      leaves,
    );
  }
  const shop = { frame: WHITE, glass: GLASS, mullion: DARK };
  arch(w, 24, 3.4, 2, 0.6, shop);
  arch(w, 14.5, 1.5, 2, 0.5, { ...shop, glass: "#5d666b" });
  atm(k, s, w, 14.5);
  row(w, [19.5, 17], 1.1, 0.8, 1.7, { frame: WHITE, bars: true });
  row(w, [2, 5, 8, 11], 1.1, 1, 1.6, leaves);
  arch(side, side.length / 2, 3, 2, 0.6, shop);
  sign(
    k,
    s,
    w,
    "MONTE DEI PASCHI DI SIENA",
    [Math.min(23, L - 4), 3.4],
    6.4,
    "#ecdfbf",
    {
      ink: "#7b1f2b",
    },
  );
}

function agrobresciano(k: Kit) {
  const s = k.site("gh-v8953"),
    w = s.wall([-1181.8, -16342.2]),
    L = w.length;
  for (const f of [w, s.wall([-1178, -16341.8])]) {
    f.slab([0, L, 0, 0.7], 0.1, STONE);
    f.slab([-0.1, L + 0.1, 8, 8.4], 0.15, STONE);
    const end = f.a === w.a || f.a[0] === w.a[0] ? L - 6.8 : L;
    const n = Math.round(end / 3.4);
    for (const t of spread(0.2, end, n))
      for (const y of [1, 4.7])
        pane(f, [t, y, 2.5, 2.4], { frame: DARK, border: 0.1 });
  }
  const m = onWall(w, L - 3.4, 0.05);
  const disc = (r: number): Point[] =>
    Array.from({ length: 16 }, (_, i) => [
      Math.cos((i * Math.PI) / 8) * r,
      6 + Math.sin((i * Math.PI) / 8) * r,
    ]);
  m.slab(disc(0.8), 0, 0.06, GREEN);
  m.slab(disc(0.5), 0, 0.1, "#c08f6f");
  sign(k, s, w, "BCC AGROBRESCIANO", [L - 3.4, 4.6], 5.6, BLUE);

  const tower = k.site("gh-v4385"),
    face = tower.wall([-1182.9, -16313.3]);
  const c = face.length / 2;
  face.panel("detail", [c - 0.55, c + 0.55, 3.6, 10.6], 0.06, GLASS);
  for (let y = 3.6; y < 10.7; y += 1.4)
    face.slab([c - 0.6, c + 0.6, y, y + 0.08], 0.1, DARK);
  atm(k, tower, face, c);
  face.slab([c - 1, c + 1, 2.6, 2.75], 0.9, "#e8dcbc");
  for (const f of tower.walls())
    f.slab([-0.1, f.length + 0.1, 11, 11.3], 0.15, STONE);
  const door = tower.wall([-1180.4, -16311.6]);
  glazing(door, [1.4, 3.9, 0, 2.6], { frame: DARK, door: 0, bare: true });
}

function intesa(k: Kit) {
  const s = k.site("gh-v7740"),
    arcade = k.site("gh-v9389");
  const white: Pane = { frame: WHITE, roller: [0.3, WHITE] };
  const front = s.wall([-1229.9, -16451.2]);
  front.slab([0, front.length, 0, 3.1], 0.03, "#e9dfc6");
  glazing(front, [2, front.length - 2, 0, 2.5], {
    frame: DARK,
    door: 3,
    bare: true,
  });
  atm(k, s, front, 1.2);
  for (const p of [
    [-1232.4, -16450.5],
    [-1236, -16460.2],
  ] as Point[]) {
    const w = arcade.wall(p),
      L = w.length,
      n = Math.round(L / 3.3);
    for (const y of [4.1, 6.9]) row(w, spread(0, L, n), y, 1.2, 1.8, white);
    for (const t of spread(0, L, n).filter((_, i) => i % 2))
      balcony(w, t, 2, 4, WHITE);
    w.slab([-0.1, L + 0.1, 9, 9.3], 0.3, WHITE);
  }
  const w = arcade.wall([-1232.4, -16450.5]);
  sign(k, arcade, w, INTESA[0], [w.length / 2, 3.45], 5, INTESA[1], {
    ink: INTESA[2],
  });
  row(front, spread(0, front.length, 6), 9.9, 1.2, 1.5, white);
  for (const p of [
    [-1218.9, -16454.4],
    [-1226, -16441.1],
    [-1227.4, -16471],
    [-1239, -16468.8],
  ] as Point[]) {
    const f = s.wall(p);
    f.slab([0, f.length, 0, 3.4], 0.03, "#e9dfc6");
    for (const y of [1, 4.1, 6.9, 9.9])
      row(
        f,
        spread(0, f.length, Math.floor(f.length / 3.3)),
        y,
        1.2,
        1.5,
        white,
      );
  }
}

function bccBrescia(k: Kit) {
  const s = k.site("gh-v6346"),
    porch = k.site("gh-v3124");
  const inner = s.wall([-1247.1, -16494.1]);
  inner.slab([0, inner.length, 0, 3.1], 0.03, STONE);
  for (const t of spread(0.4, inner.length - 0.4, 3))
    glazing(inner, [t - 1.1, t + 1.1, 0, 2.8], {
      frame: DARK,
      door: 0,
      bare: true,
    });
  const w = porch.wall([-1248.3, -16491.8]),
    L = w.length;
  w.slab([0, L, 3.1, 3.3], 0.12, STONE);
  row(w, spread(0, L, 3), 3.95, 1, 1.4, { frame: WHITE, leaves: SHUTTER });
  sign(k, porch, w, "BCC BRESCIA", [L / 2, 3.45], 4, BLUE);
  row(inner, spread(0, inner.length, 3), 6.4, 1, 1.4, {
    frame: WHITE,
    leaves: SHUTTER,
  });
  const side = s.wall([-1241.2, -16495.3]);
  side.slab([0, side.length, 0, 3.1], 0.05, STONE);
  row(side, [side.length / 2], 0.7, 1.7, 2.1, { frame: DARK, out: 0.05 });
  sign(k, s, side, "BCC BRESCIA", [side.length / 2, 3.4], 4, BLUE);
  for (const p of [
    [-1241.2, -16495.3],
    [-1259.8, -16499.8],
    [-1259.5, -16507.6],
  ] as Point[]) {
    const f = s.wall(p);
    row(f, spread(0, f.length, Math.floor(f.length / 2.6)), 5, 1, 1.6, {
      frame: WHITE,
      leaves: SHUTTER,
    });
  }
}

function unicredit(k: Kit) {
  const s = k.site("gh-v7689"),
    w = s.wall([-1466.4, -16750.6]),
    side = s.wall([-1479.3, -16743.7]),
    half = 12.4;
  const yellow = "#e8bf55",
    leaves = "#a9b8c4";
  w.slab([0, half, 0, 6.35], 0.05, yellow);
  side.slab([0, side.length, 0, 6.35], 0.05, yellow);
  for (const [t, glass] of [
    [3.2, "#2f6f73"],
    [8.6, "#8a2f2c"],
  ] as [number, string][]) {
    arch(w, t, 3.2, 1.9, 0.7, { frame: STONE, glass, mullion: WHITE });
    sign(k, s, w, "UniCredit", [t, 3.2], 2.6, WHITE, { ink: "#222222" });
    const ball = onWall(w, t + 1.65, 0.16);
    ball.slab(
      Array.from({ length: 12 }, (_, i): Point => [
        Math.cos((i * Math.PI) / 6) * 0.24,
        3.2 + Math.sin((i * Math.PI) / 6) * 0.24,
      ]),
      0,
      0.05,
      "#e2231a",
    );
  }
  atm(k, s, w, 5.9);
  row(w, [2.2, 5.9, 9.6], 4.1, 1, 1.5, { frame: WHITE, leaves, out: 0.05 });
  row(side, spread(0, side.length, 4), 4.1, 1, 1.5, {
    frame: WHITE,
    leaves,
    out: 0.05,
  });
  row(w, [14.5, 17.5, 20.5, 23], 4.2, 0.8, 1.1, { frame: STONE });
  row(w, [14.5, 20.5, 23], 1.2, 0.8, 1.1, { frame: STONE, bars: true });
  w.slab([16.8, 18, 0, 2.3], 0.1, "#5a4030");
}

const PHARMACY = "#157a43";
function pharmacyTwo(k: Kit) {
  const pale: Pane = { frame: WHITE, leaves: SHUTTER };
  const faces: [string, Point, number[]][] = [
    ["gh-v5028", [-1222.2, -16797.3], [4.2, 6.6]],
    ["gh-v5028", [-1218.3, -16792.9], [4.2, 6.6]],
    ["gh-v8501", [-1228.9, -16798.6], [4]],
    ["gh-v7738", [-1235.8, -16800], [4.2, 6.5]],
  ];
  for (const [id, p, floors] of faces) {
    const s = k.site(id),
      w = s.wall(p),
      L = w.length,
      n = Math.max(1, Math.round(L / 3));
    // White surrounds of the arcade, pillar by pillar.
    for (let i = 0; i <= n; i++) {
      const t = 0.25 + (i * (L - 0.5)) / n;
      w.slab([t - 0.25, t + 0.25, 0, 3.1], 0.08, WHITE);
    }
    for (const t of spread(0.25, L - 0.25, n)) {
      const r = (L - 0.5) / n / 2 - 0.25;
      const m = onWall(w, t);
      for (let i = 0; i < 8; i++) {
        const [a, b] = [(i * Math.PI) / 8, ((i + 1) * Math.PI) / 8];
        m.slab(
          [
            [Math.cos(a) * r, 2.3 + Math.sin(a) * 0.8],
            [Math.cos(a) * (r + 0.25), 3.12],
            [Math.cos(b) * (r + 0.25), 3.12],
            [Math.cos(b) * r, 2.3 + Math.sin(b) * 0.8],
          ],
          -0.25,
          0.08,
          WHITE,
        );
      }
    }
    for (const y of floors) row(w, spread(0, L, n), y, 1, 1.5, pale);
  }
  const s = k.site("gh-v5028");
  for (const p of [
    [-1222.2, -16797.3],
    [-1218.3, -16792.9],
  ] as Point[]) {
    const w = s.wall(p);
    sign(k, s, w, "FARMACIA COMUNALE", [w.length / 2, 3.5], 5, PHARMACY);
    pharmacyCross(w, p[0] < -1220 ? 0.6 : w.length - 0.6, 4.3);
  }
  const tower = k.site("gh-v1873");
  for (const w of tower.walls())
    row(w, spread(0, w.length, 2), 9.7, 0.9, 1.3, pale);
  for (const p of [
    [-1223.9, -16795.1],
    [-1221, -16792.1],
  ] as Point[]) {
    const w = tower.wall(p);
    glazing(w, [0.4, w.length - 0.4, 0, 2.6], { frame: PHARMACY, door: 1 });
  }
  const hall = k.site("gh-v7506").wall([-1236.3, -16797.5]);
  glazing(hall, [0.4, hall.length - 0.4, 0, 2.6], { frame: DARK, door: 1 });
  row(hall, spread(0, hall.length, 3), 9.4, 1, 1.4, pale);
}

function pharmacyThree(k: Kit) {
  const s = k.site("gh-v6366"),
    porch = k.site("gh-v2909");
  const white: Pane = { frame: WHITE, leaves: WHITE };
  const inner = s.wall([-1818.8, -16165.9]),
    w = porch.wall([-1818.6, -16166.9]),
    L = w.length;
  glazing(inner, [0.5, L - 0.5, 0, 2.7], { frame: PHARMACY, door: 3 });
  for (const t of [0.3, L / 3, (2 * L) / 3, L - 0.3])
    onWall(w, t).box(0, 0, -0.25, 0.4, 3.1, 0.4, "#cfc6b2");
  row(w, spread(0, L, 5), 4.4, 1.1, 1.7, white);
  row(inner, spread(0, L, 5), 7.9, 1.1, 1.6, white);
  for (const f of s.walls())
    f.slab([-0.4, f.length + 0.4, 10.1, 10.5], 0.45, WHITE);
  sign(k, porch, w, "FARMACIA COMUNALE", [L / 2, 3.45], 5.5, PHARMACY);
  pharmacyCross(w, 0.6, 3.6);
  for (const p of [
    [-1811.1, -16159],
    [-1820.6, -16155],
    [-1828.3, -16161.9],
  ] as Point[]) {
    const f = s.wall(p);
    for (const y of [1.1, 4.4, 7.6])
      row(
        f,
        spread(0, f.length, Math.floor(f.length / 3.4)),
        y,
        1.1,
        1.5,
        white,
      );
  }
}

function sabotino(k: Kit) {
  const s = k.site("gh-v7676");
  const fronts = [s.wall([-1351.6, -17089.8]), s.wall([-1345.9, -17075.7])];
  for (const w of s.walls()) {
    const L = w.length,
      shop = fronts.some((f) => f.a[0] === w.a[0] && f.a[1] === w.a[1]);
    w.slab([-0.9, L + 0.9, 11.9, 12.2], 1, "#5b3c28");
    const n = Math.floor(L / 3.2);
    for (const y of [4.6, 8.2]) {
      row(w, spread(0, L, n), y, 1.3, 1.9, {
        frame: WHITE,
        roller: [0.4, "#d9cfb8"],
      });
      if (shop) w.slab([0.4, L - 0.4, y - 0.75, y + 0.45], 1.1, "#b4b1a8");
    }
    if (shop)
      glazing(w, [0.6, L - 0.6, 0, 2.8], {
        frame: "#2c4a3a",
        glass: "#3a5e4e",
        door: 3,
      });
    else row(w, spread(0, L, n), 1.2, 1.3, 1.4, { frame: WHITE });
  }
  for (const w of fronts) {
    sign(k, s, w, "FARMACIA SABOTINO", [w.length / 2, 3.3], 5.5, PHARMACY);
    pharmacyCross(w, 0.4, 2.6);
  }
}

function sanRocco(k: Kit) {
  const s = k.site("gh-v8645"),
    w = s.wall([980.7, -16249.5]),
    c = w.length / 2;
  glazing(w, [c - 3, c + 3, 0, 6], { frame: "#7d8a8c", door: 1, bare: true });
  w.slab([c - 3, c + 3, 3, 3.3], 0.16, "#dfe3e2");
  for (const y of [1, 4.2])
    row(w, [2, 5.4, w.length - 5.4, w.length - 2], y, 1.8, 1.3, {
      frame: "#7d8a8c",
    });
  sign(k, s, w, "FARMACIA SAN ROCCO", [c, 6.5], 5.6, PHARMACY);
  pharmacyCross(w, c + 3.6, 5.2);
  for (const f of s.walls()) {
    if (f.a[0] === w.a[0] && f.a[1] === w.a[1]) continue;
    for (const y of [1, 4.2])
      row(f, spread(0, f.length, Math.floor(f.length / 3.6)), y, 1.6, 1.3, {
        frame: "#7d8a8c",
      });
  }
}

/** Low ribbed concrete, with a strip of barred windows under the roof. */
function ghediPost(k: Kit) {
  const s = k.site("gh-v9546");
  const front = k.fronts.find(
    (f) => f.place.name.endsWith("di Ghedi") && f.place.type === "post",
  );
  for (const w of s.walls()) {
    const L = w.length;
    const own =
      front &&
      Math.hypot(
        w.point(L / 2, 0)[0] - (front.a[0] + front.b[0]) / 2,
        w.point(L / 2, 0)[1] - (front.a[1] + front.b[1]) / 2,
      ) < 0.5;
    w.slab([-0.1, L + 0.1, 5.1, 5.7], 0.2, "#c3b27f");
    if (own) continue;
    for (let t = 0.2; t < L; t += 0.6)
      w.slab([t, t + 0.12, 0, 5.1], 0.09, "#c2b07c");
    if (L > 9)
      row(w, spread(0.6, L - 0.6, Math.floor(L / 2.2)), 3.4, 1.7, 0.9, {
        frame: DARK,
        bars: true,
      });
  }
  // Deep porch over the notch of the entrance.
  const back = s.wall([-1268.4, -16793.2]);
  back.slab([0, back.length, 4.2, 5.7], 6.4, "#cdbb86", "detail", 0.3);
}

export function addTownFronts({ data, at, nav, signs, fuel, fronts }: Works) {
  const k: Kit = { site: (id) => new Site(data, at, id), signs, fronts };
  gambara(k);
  fiesse(k);
  remedello(k);
  isorella(k);
  mps(k);
  agrobresciano(k);
  intesa(k);
  bccBrescia(k);
  unicredit(k);
  pharmacyTwo(k);
  pharmacyThree(k);
  sabotino(k);
  sanRocco(k);
  ghediPost(k);
  for (const canopy of Object.values(VILLAGE_FUEL).flat())
    station(canopy, at, nav, signs, fuel);
}
