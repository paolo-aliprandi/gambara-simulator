import { Wall } from "./buildings";
import type { Point } from "./geo";
import { arched } from "./gottolengo-square";
import { addIsorellaBridges } from "./isorella-bridges";
import { addIsorellaCemetery } from "./isorella-cemetery";
import { addSpeedCamera } from "./madonnina";
import { BRONZE, Prop } from "./monuments";
import { losioIsorella } from "./pharmacies";
import { bench, dress, onWall, pane, type Pane, Site } from "./site";
import { fence, outward, shrub } from "./street";
import { elevation } from "./terrain";
import type { Works } from "./town-code";

const WHITE = "#f4f1e8",
  GLASS = "#39464e",
  GRANITE = "#a5a198",
  IRON = "#33302d";

/** White panels, a glass front under a grey fascia and red lettering. */
function italmark({ data, at, nav, signs, paving }: Works) {
  const hall = new Site(data, at, "is-italmark"),
    shop = new Site(data, at, "is-italmark-front");
  const RED = "#d3222a",
    GREY = "#8f9599",
    PANEL = "#e9eae7";
  for (const w of hall.walls()) {
    const L = w.length;
    for (let t = 2.4; t < L; t += 2.4)
      w.panel("detail", [t, t + 0.05, 0, 7.2], 0.02, "#b9bcb9");
    w.slab([-0.1, L + 0.1, 7, 7.3], 0.12, "#c4c7c5");
    w.panel("detail", [0, L, 0, 0.5], 0.03, "#a8aaa7");
  }
  // High windows of the store rooms, away from the car park.
  const west = hall.wall([2020.7, -6529.5]);
  for (let t = 5; t < west.length - 3; t += 6)
    pane(west, [t, 4.8, 2.2, 0.8], { frame: "#c4c7c5", glass: GLASS });
  for (const b of shop.walls()) {
    if (b.length < 4) continue;
    b.panel("detail", [0.2, b.length - 0.2, 0, 4.6], 0.03, "#2f3d46");
    b.slab([-0.5, b.length + 0.5, 4.6, 8.5], 0.7, GREY);
    b.slab([-0.55, b.length + 0.55, 8.35, 8.6], 0.8, "#dfe1de");
    b.slab([-0.5, b.length + 0.5, 4.5, 4.62], 0.72, RED);
  }
  const w = shop.wall([2061.8, -6544.5]),
    L = w.length,
    n = 12;
  for (let i = 0; i <= n; i++) {
    const t = 0.2 + ((L - 0.4) * i) / n;
    w.slab([t - 0.05, t + 0.05, 0, 4.6], 0.1, "#c9cdcc");
    if (i % 3 === 0) w.slab([t - 0.17, t + 0.17, 0, 4.6], 0.6, "#dfe1de");
  }
  w.slab([0.2, L - 0.2, 2.7, 2.82], 0.1, "#c9cdcc");
  // Sliding doors, lit inside.
  for (const t of [L / 2 - 4, L / 2 + 4]) {
    w.panel("detail", [t - 1.5, t + 1.5, 0, 2.7], 0.12, "#c9e0e4");
    w.slab([t - 0.04, t + 0.04, 0, 2.7], 0.15, "#7f8789");
    w.slab([t - 1.7, t + 1.7, 2.7, 3], 0.5, RED);
  }
  signs.add("Italmark", w, 7.6, 5.4, 13, shop.floor, GREY, 0.74, 2.5, RED);
  const south = hall.wall([2046.2, -6509]);
  signs.add("Italmark", south, 7, 4.4, 9, hall.floor, PANEL, 0.14, 1.7, RED);
  // Posters along the glass.
  for (const [i, t] of [1.8, 3.6, L - 1.8, L - 3.6].entries())
    w.panel(
      "detail",
      [t - 0.6, t + 0.6, 0.7, 2.3],
      0.13,
      i % 2 ? "#f0c430" : "#e2372f",
    );

  // Bays before the shop and along the ditch.
  const rows: [Point, Point, number][] = [
    [[2060.5, -6563.5], [2071.6, -6528], 5],
    [[2072.5, -6574], [2083.6, -6528], -5],
  ];
  for (const [a, b, deep] of rows) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [x, z] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    for (let t = 0; t <= long; t += 2.6) {
      // The way in stays clear.
      if (deep > 0 && Math.abs(t - long / 2) < 5) continue;
      const p: Point = [a[0] + x * t, a[1] + z * t];
      paving.marks.ribbon(
        [p, [p[0] - z * deep, p[1] + x * deep]],
        0.12,
        "#f1efe8",
        false,
      );
    }
  }
  const trolleys: Point = [2070.5, -6518];
  if (!nav.isFree(trolleys, 1.8)) return;
  const m = new Prop(at(trolleys), trolleys, 1.26, "detail");
  for (const x of [-2, 2])
    for (const z of [-1.2, 1.2]) m.box(x, 0, z, 0.1, 2.2, 0.1, "#8b9498");
  m.box(0, 2.2, 0, 4.5, 0.12, 3, RED);
  for (let i = 0; i < 6; i++)
    m.box(-1.5 + i * 0.6, 0.35, 0, 0.45, 0.6, 0.7, "#b9c0c4");
  nav.addObstacle(trolleys, 1.6);
}

/** Light blue house on the canal: striped awning, arched window, terrace. */
function barGrandi({ data, at, nav, signs }: Works) {
  const house = new Site(data, at, "is-v888");
  const BLUE = "#8cc4ec",
    PALE = "#f1efe8",
    white = { frame: WHITE, glass: GLASS, border: 0.12 },
    front: Point = [2296.5, -5988];
  dress(house, nav, {
    pitch: 3.2,
    rows: [
      { y: 1.1, w: 1.1, h: 1.5, pane: white },
      { y: 5.2, w: 1.1, h: 1.7, pane: { ...white, leaves: PALE } },
    ],
    bands: [
      [0, 0.6, 0.06, "#d9d6cc"],
      [8.95, 9.2, 0.35, PALE],
    ],
    except: [front],
  });
  dress(new Site(data, at, "is-v755"), nav, {
    pitch: 3,
    rows: [{ y: 9.9, w: 1.1, h: 1.3, pane: white }],
    bands: [[11.75, 12, 0.35, PALE]],
  });
  const w = house.wall(front),
    L = w.length;
  for (const f of [0.12, 0.37, 0.63, 0.88])
    pane(w, [L * f, 5.2, 1.1, 1.7], { ...white, leaves: PALE });
  w.slab([0, L, 4.45, 4.6], 0.12, PALE);
  // From the left: wooden door, bar window, way in.
  const door = L - 2,
    window = L * 0.55,
    entry = L * 0.22;
  arched(w, [door, 0, 1.8, 2.8], 0.1, "#6b4129");
  w.slab([door - 0.02, door + 0.02, 0, 2.7], 0.13, "#3c2316");
  arched(w, [window, 0.9, 3.6, 2.3], 0.06, WHITE);
  arched(w, [window, 1, 3.2, 2.1], 0.1, "#2f4552");
  for (const k of [-0.8, 0, 0.8])
    w.slab([window + k - 0.04, window + k + 0.04, 1, 2.9], 0.14, WHITE);
  pane(w, [entry, 0, 1.7, 2.6], white);
  // Awning, sloping away from the wall in blue and white stripes.
  const start = entry - 1.4,
    stripe = (window + 2.2 - start) / 11;
  for (let i = 0; i < 11; i++) {
    const a = start + stripe * i,
      b = a + stripe,
      tint = i % 2 ? "#f3f3ee" : BLUE;
    const [p, q] = [w.at(b, 2, 3), w.at(a, 2, 3)],
      [r, s] = [w.at(a, 0.12, 3.6), w.at(b, 0.12, 3.6)];
    w.layers.detail.quad(p, q, r, s, tint);
    w.layers.detail.quad(q, p, s, r, tint);
    w.panel("detail", [a, b, 2.72, 3], 2, tint);
  }
  signs.add(
    "BAR GRANDI",
    w,
    start + stripe * 5.5,
    3.72,
    5.5,
    house.floor,
    "#f3f3ee",
    0.16,
    0.62,
    "#2a66a8",
  );
  // Little tables outside, leaving the doors free.
  for (const t of [window - 0.7, window + 1.5]) {
    const p = w.point(t, 1.1);
    if (!nav.isFree(p, 0.5)) continue;
    const m = new Prop(at(p), p, outward(w), "detail");
    m.bar([0, 0, 0], [0, 0.72, 0], 0.05, 0.05, IRON, 6);
    m.bar([0, 0.72, 0], [0, 0.76, 0], 0.38, 0.38, WHITE, 12);
    for (const x of [-0.62, 0.62]) {
      m.box(x, 0.4, 0, 0.36, 0.05, 0.36, BLUE);
      m.box(x * 1.3, 0, 0, 0.05, 0.85, 0.36, BLUE);
    }
    nav.addObstacle(p, 0.55);
  }
  const [a, b] = [window - 1.6, window + 2.4];
  fence(at, nav, [w.point(a, 2.4), w.point(b, 2.4)], {
    height: 0.8,
    post: WHITE,
    bars: [WHITE],
    pitch: 1.6,
  });
  for (const t of [a + 0.4, (a + b) / 2, b - 0.4])
    shrub(at, w.point(t, 2.1), 0.32, ["#d8506a", "#f0c430"]);
}

/** What tells the library from the offices beside it. */
export function libraryFront(w: Wall, floor: number, works: Works) {
  const { data, at, nav, signs } = works;
  const t = 2.9;
  pane(w, [t, 0.4, 3.6, 2.2], { frame: WHITE, glass: "#e6dcc2", border: 0.12 });
  const COVERS = ["#a8382f", "#2f6f8f", "#d6a02f", "#4f7d4a", "#7b4a78"];
  for (const [row, y] of [0.5, 1.2, 1.9].entries()) {
    w.slab([t - 1.75, t + 1.75, y - 0.08, y], 0.14, "#8a6242");
    for (let i = 0; i < 15; i++) {
      const x = t - 1.6 + i * 0.215;
      const h = 0.38 + ((i * 7 + row * 3) % 4) * 0.05;
      const tint = COVERS[(i * 3 + row) % 5];
      w.panel("detail", [x, x + 0.17, y, y + h], 0.13, tint);
    }
  }
  signs.add(
    "BIBLIOTECA",
    w,
    t + 0.1,
    2.85,
    4.6,
    floor,
    "#eceeed",
    0.16,
    0.9,
    "#7a2f2a",
  );
  // Clipped cones on a low wall, and granite bollards by the road.
  for (const k of [0.4, 5.4]) {
    const p = w.point(k, 1.6);
    if (!nav.isFree(p, 0.5)) continue;
    const m = new Prop(at(p), p, outward(w), "detail");
    m.box(0, 0, 0, 1, 0.5, 1, "#8f9294");
    m.bar([0, 0.5, 0], [0, 2, 0], 0.46, 0.05, "#46703a", 8);
    nav.addObstacle(p, 0.55);
  }
  for (let k = 1; k < w.length; k += 2.4) {
    const p = w.point(k, 4.5);
    if (!nav.isFree(p, 0.3) || nav.roadClearance(p) < 0.3) continue;
    if (
      data.places.some(
        ({ point: [x, z] }) => Math.hypot(x - p[0], z - p[1]) < 0.9,
      )
    )
      continue;
    const m = new Prop(at(p), p, 0, "detail");
    m.bar([0, 0, 0], [0, 0.75, 0], 0.17, 0.15, GRANITE, 8);
    m.ball(0, 0.78, 0, 0.17, GRANITE);
    nav.addObstacle(p, 0.18);
  }
}

/** The saint with her tower and palm, on a pillar of rough stone. */
function santaBarbara({ at, nav }: Works) {
  const p: Point = [2611, -6078];
  if (!nav.isFree(p, 0.8)) return;
  const m = new Prop(at(p), p, Math.PI, "detail");
  const ROUGH = ["#c4beb0", "#b3ad9f", "#cdc7b9"],
    PALE = "#e6e2d7";
  m.box(0, -0.15, 0, 4.4, 0.3, 4, "#a39d90");
  m.box(0, 0.15, 0, 3, 0.2, 2.6, "#8d877b");
  for (const x of [-0.95, 0.95]) m.box(x, 0.35, 0, 0.4, 0.75, 1.5, "#4e4a47");
  m.box(0, 0.35, -0.2, 1.4, 0.75, 1, "#5b5652");
  m.box(0, 1.1, 0, 2.6, 0.16, 1.8, "#3f3c3b");
  for (const [i, size] of [1.35, 1.15, 0.98, 0.82].entries())
    m.box(0, 1.26 + i * 0.42, 0, size, 0.42, size, ROUGH[i % 3], 0.05);
  m.box(0, 2.94, 0, 1, 0.12, 1, PALE);
  // Robe, cloak, head and halo.
  m.bar([0, 3.06, 0], [0, 4.2, 0], 0.4, 0.22, PALE, 10);
  m.bar([0, 4.2, 0], [0, 4.6, 0], 0.22, 0.27, PALE, 10);
  m.bar([0, 3.1, -0.12], [0, 4.65, -0.1], 0.42, 0.24, "#cfc9bb", 8);
  m.ball(0, 4.88, 0.02, 0.19, PALE);
  m.bar([0, 4.95, -0.16], [0, 4.95, -0.13], 0.32, 0.32, "#d9b04c", 14);
  for (const s of [-1, 1])
    m.bar([s * 0.26, 4.5, 0], [s * 0.4, 4.08, 0.27], 0.09, 0.07, PALE, 6);
  m.box(0.5, 3.06, 0.2, 0.36, 1, 0.36, "#bdb6a6");
  m.box(0.5, 4.06, 0.2, 0.44, 0.14, 0.44, "#bdb6a6");
  m.bar([-0.42, 4, 0.3], [-0.52, 4.9, 0.36], 0.03, 0.09, "#7c9a55", 5);
  nav.addObstacle(p, 1.6);
  // Brass shells at the corners of the bed.
  for (const x of [-2.6, 2.6]) {
    const q = m.spot(x, 2.4);
    if (!nav.isFree(q, 0.2)) continue;
    const b = new Prop(at(q), q, 0, "detail");
    b.bar([0, 0, 0], [0, 0.55, 0], 0.13, 0.13, "#8c7a3d", 8);
    b.bar([0, 0.55, 0], [0, 0.85, 0], 0.13, 0.02, "#8c7a3d", 8);
    nav.addObstacle(q, 0.15);
  }
  for (const x of [-1.8, 1.8])
    shrub(at, m.spot(x, 1.4), 0.32, ["#c8393a", "#f2f2ee"]);
  const pole = m.spot(2.9, -0.4);
  new Prop(at(pole), pole, Math.PI, "detail").flag(0, 0, 5.5);
}

const STONE = "#9f9b91",
  WEST = -Math.PI / 2;

/** Bust of an alpino at the end of a path between chained posts. */
function alpino({ at, nav }: Works) {
  const RUST = "#a8432f",
    HAT = "#3b3f33",
    p: Point = [2596.6, -5899.9];
  const m = new Prop(at(p), p, WEST, "detail");
  m.box(0, -0.1, 0, 2.8, 0.28, 2, "#b9b5aa");
  m.box(0, 0.18, -0.1, 1.5, 1.35, 0.95, STONE, 0.16);
  m.box(0, 0.5, 0.36, 0.75, 0.5, 0.06, "#d9d5c9");
  m.box(0, 1.53, -0.1, 0.7, 0.14, 0.55, "#b9b5aa");
  m.box(0, 1.67, -0.1, 0.78, 0.46, 0.42, BRONZE, 0.1);
  m.bar([0, 2.1, -0.08], [0, 2.28, -0.06], 0.12, 0.11, BRONZE, 8);
  m.ball(0, 2.45, -0.04, 0.23, BRONZE);
  // The hat with its raven feather.
  m.bar([0, 2.53, -0.02], [0, 2.57, 0], 0.36, 0.34, HAT, 12);
  m.bar([0, 2.57, -0.04], [0, 2.84, -0.06], 0.23, 0.15, HAT, 10);
  m.bar([0.2, 2.62, -0.04], [0.34, 3.2, -0.2], 0.03, 0.05, "#1f2023", 5);
  nav.addObstacle(p, 1);
  for (const x of [-1.35, 1.35]) {
    const posts = [1.2, 2.8, 4.4].map((z) => m.spot(x, z));
    for (const [i, q] of posts.entries()) {
      const post = new Prop(at(q), q, 0, "detail");
      post.box(0, 0, 0, 0.1, 0.95, 0.1, RUST);
      nav.addObstacle(q, 0.08);
      if (!i) continue;
      const [u, v] = [posts[i - 1][0] - q[0], posts[i - 1][1] - q[1]];
      const low: [number, number, number] = [u / 2, 0.6, v / 2];
      post.bar([0, 0.85, 0], low, 0.025, 0.025, RUST, 4);
      post.bar(low, [u, 0.85, v], 0.025, 0.025, RUST, 4);
    }
  }
  for (const [x, z, r] of [
    [-1.9, -0.6, 0.55],
    [2, -0.7, 0.55],
    [-1.2, -1.5, 0.7],
    [1.3, -1.6, 0.7],
  ])
    shrub(at, m.spot(x, z), r, r < 0.6 ? ["#e8c93c"] : undefined);
  const pole = m.spot(1.4, -2.2);
  new Prop(at(pole), pole, WEST, "detail").flag(0, 0, 6.5);
  bench(at, nav, m.spot(4.4, -1.5), WEST);
  // Board at the way in.
  const board: Point = [2592.8, -5894.6];
  if (!nav.isFree(board, 0.4)) return;
  const b = new Prop(at(board), board, WEST, "detail");
  for (const x of [-0.65, 0.65]) b.box(x, 0, 0, 0.09, 2.2, 0.09, IRON);
  b.box(0, 0.9, 0, 1.3, 1.25, 0.07, "#3a4c5e");
  b.box(0, 1.02, 0.045, 1.1, 1, 0.02, "#d5dccb");
  nav.addObstacle(board, 0.5);
}

/** The house of the Alpini, an eagle on a boulder and the old fountain. */
function alpiniHouse({ at, nav, data }: Works) {
  for (const id of ["is-v2917", "is-v1783"])
    dress(new Site(data, at, id), nav, {
      pitch: 2.9,
      rows: [
        {
          y: 1,
          w: 1,
          h: 1.2,
          pane: {
            frame: "#7a5240",
            glass: GLASS,
            border: 0.1,
            leaves: "#5d3b2a",
          },
        },
      ],
      bands: [[0, 0.55, 0.05, "#a59c8b"]],
    });
  const rock: Point = [2615, -5960];
  if (nav.isFree(rock, 1)) {
    const r = new Prop(at(rock), rock, WEST, "detail");
    r.box(0, -0.1, 0, 2.4, 0.3, 2, "#b9b5aa");
    r.box(0, 0.2, 0, 1.6, 0.8, 1.2, STONE, 0.18);
    r.box(0.1, 1, 0, 1, 0.7, 0.8, "#8f8b82", 0.16);
    r.bar([0, 1.7, 0], [0, 2.15, 0.1], 0.13, 0.17, BRONZE, 8);
    r.ball(0, 2.28, 0.18, 0.12, BRONZE);
    for (const s of [-1, 1])
      r.bar([s * 0.1, 2.05, 0], [s * 0.85, 2.6, -0.1], 0.13, 0.03, BRONZE, 5);
    r.box(0, 0.45, 0.62, 0.7, 0.4, 0.04, "#d9d5c9");
    nav.addObstacle(rock, 1.1);
    const mast = r.spot(2.2, -0.4);
    new Prop(at(mast), mast, WEST, "detail").flag(0, 0, 7);
  }
  const tap: Point = [2609, -5930];
  if (!nav.isFree(tap, 0.5) || nav.roadClearance(tap) < 0.5) return;
  const GREEN = "#2f5a43",
    f = new Prop(at(tap), tap, WEST, "detail");
  f.box(0, 0, 0, 0.9, 0.12, 0.9, GRANITE);
  f.bar([0, 0.12, 0], [0, 1.2, 0], 0.17, 0.13, GREEN, 8);
  f.ball(0, 1.28, 0, 0.17, GREEN);
  f.bar([0, 0.85, 0.1], [0, 0.8, 0.36], 0.035, 0.03, "#b08d3c", 6);
  f.bar([0, 0.12, 0.42], [0, 0.3, 0.42], 0.24, 0.3, GREEN, 10);
  nav.addObstacle(tap, 0.5);
}

/** Kiosk where one fills bottles, turned to the road. */
function waterPoint({ at, nav, signs }: Works) {
  const p: Point = [2608.4, -5886.2],
    BLUE = "#2b7fc0",
    ZINC = "#b9c0c4";
  const m = new Prop(at(p), p, -2.75, "detail");
  m.box(0, -0.1, 0.3, 3.4, 0.2, 3, "#b9b5aa");
  m.box(0, 0.1, -0.3, 2.4, 2.5, 1.2, "#eef1f1");
  m.box(0, 0.1, 0.31, 2.4, 0.35, 0.04, BLUE);
  m.box(0, 2.6, 0.2, 3, 0.18, 2.4, BLUE);
  for (const x of [-0.65, 0.65]) {
    m.box(x, 0.85, 0.31, 0.8, 1, 0.05, "#2f3a40");
    m.box(x, 0.85, 0.4, 0.8, 0.06, 0.24, ZINC);
    m.bar([x, 1.7, 0.42], [x, 1.5, 0.42], 0.04, 0.03, "#dfe3e4", 6);
    m.bar([x, 0.91, 0.42], [x, 1.17, 0.42], 0.06, 0.05, "#9fd0ea", 8);
  }
  m.box(0, 1.2, 0.31, 0.24, 0.4, 0.06, "#f0c430");
  const ring = [
    [1.2, 0.3],
    [-1.2, 0.3],
    [-1.2, -0.9],
    [1.2, -0.9],
    [1.2, 0.3],
  ].map(([x, z]) => m.spot(x, z));
  const face = new Wall(ring[0], ring[1], at(ring[0]));
  const y = elevation(p);
  signs.add("PUNTO ACQUA", face, 1.2, 1.98, 2.2, y, BLUE, 0.05, 0.42, WHITE);
  for (let i = 1; i < ring.length; i++) nav.addWall(ring[i - 1], ring[i]);
}

/** Tall grasses round the cannon of Piazza Roma, which is a vehicle. */
function gunBed({ at }: Works) {
  for (const p of [
    [2242.3, -5990.4],
    [2243.8, -5988.6],
    [2245.3, -5991.2],
    [2245.6, -5986.2],
    [2248, -5985.6],
  ] as Point[]) {
    const m = new Prop(at(p), p, p[0], "detail");
    for (let k = 0; k < 7; k++) {
      const [x, z] = [Math.sin(k * 0.9), Math.cos(k * 0.9)];
      m.bar(
        [x * 0.12, 0, z * 0.12],
        [x * 0.55, 0.85 + (k % 3) * 0.15, z * 0.55],
        0.12,
        0.03,
        k % 2 ? "#a8a25c" : "#c3b777",
        4,
      );
    }
  }
}

/** Flats over the porticoes of Via Tita Secchi, with the post office below. */
function postOffice({ data, at, nav }: Works) {
  const shut: Pane = { frame: WHITE, glass: "#24453a", border: 0.16 };
  const row = (y: number) => ({ y, w: 1.15, h: 1.6, pane: shut });
  for (const [id, rows] of [
    ["is-v2840", [3.75]],
    ["is-v2346", [3.75, 6.7]],
    ["is-v2258", [3.75]],
    ["is-v2528", [3.75, 6.7]],
  ] as [string, number[]][])
    dress(new Site(data, at, id), nav, { pitch: 3.2, rows: rows.map(row) });
}

export function addIsorellaExtras(works: Works) {
  postOffice(works);
  const { at, nav } = works;
  addIsorellaBridges(at, nav);
  italmark(works);
  barGrandi(works);
  santaBarbara(works);
  losioIsorella(works);
  addIsorellaCemetery(works);
  alpino(works);
  alpiniHouse(works);
  waterPoint(works);
  gunBed(works);
  // In the flower bed along Via Corvione, seen on Street View.
  addSpeedCamera(at, nav, [2417.8, -5437], 0.284);
}
