import { Wall } from "./buildings";
import type { Point } from "./geo";
import { gardenWall } from "./landmarks";
import type { MeshBuilder } from "./mesh";
import { Prop } from "./monuments";
import type { Level, Navigation } from "./navigation";
import { FOOTBRIDGES } from "./remodel";
import { facing, fence, type At } from "./street";
import { elevation } from "./terrain";
import type { WorldData } from "./types";

type Rail = "steel" | "parapet" | "guardrail";
/** Road bridges with their sides, checked at street level. */
const BRIDGES: Record<string, Rail> = {
  "way/280833721": "guardrail",
  "way/133204233": "guardrail",
  "way/280833722": "steel",
  "way/280833712": "steel",
  "way/280833707": "parapet",
  "way/280833708": "parapet",
  "way/280833724": "parapet",
  "way/372475247": "parapet",
};
/** Edges of the bridge of Via Mantova and of the one for bicycles. */
const SOUTH: Point[] = [
    [776.9, -12.9],
    [789.4, -14],
    [801.7, -15.1],
  ],
  NORTH: Point[] = [
    [774.1, -24.4],
    [788.1, -25.6],
    [798.5, -26.4],
  ],
  CYCLES: [Point[], Point[]] = [
    [
      [773.5, -26.35],
      [787.1, -27.85],
      [797.9, -29.05],
    ],
    [
      [772.6, -28.5],
      [784, -29.8],
      [797.7, -31.4],
    ],
  ];
const STEEL = "#7d868a",
  RUST = "#7a4a34",
  /** Down to the water. */
  DEEP = 0.8;

const shifted = ([a, b]: readonly Point[], out: number): [Point, Point] => {
  const w = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [x, z] = [(-(b[1] - a[1]) / w) * out, ((b[0] - a[0]) / w) * out];
  return [
    [a[0] + x, a[1] + z],
    [b[0] + x, b[1] + z],
  ];
};

/** Decks that hide what is under them, with their widths. */
export function decks(data: WorldData): [Point, Point, number][] {
  const spans: [Point, Point, number][] = [
    [[773.5, -18.5], [803.2, -20.95], 11.3],
    [[772.5, -27.4], [798.3, -30.2], 2.6],
  ];
  for (const f of data.features)
    if (
      f.id in BRIDGES ||
      FOOTBRIDGES.includes(f.id) ||
      f.id === "fi-cemetery-access"
    )
      for (const [l, line] of (f.lines ?? []).entries())
        for (let i = 1; i < line.length; i++)
          spans.push([line[i - 1], line[i], f.widths?.[l]?.[i - 1] || 5]);
  return spans;
}

/** Side of a deck, from the pavement down to the water. */
function fascia(at: At, line: Point[], inside: Point, color: string) {
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const w = facing(
      a,
      b,
      [a[0] + b[0] - inside[0], a[1] + b[1] - inside[1]],
      at(a, elevation),
    );
    w.panel("plain", [0, w.length, -DEEP, 0.1], 0.12, color);
    w.panel("plain", [0, w.length, -0.12, 0.12], 0.2, "#d6d3ca");
    w.slab([0, w.length, 0, 0.12], 0.2, "#d6d3ca", "plain", -0.12);
  }
}

export function guardrail(
  at: At,
  nav: Navigation,
  a: Point,
  b: Point,
  level?: Level,
) {
  for (const [p, q] of [
    [a, b],
    [b, a],
  ]) {
    const w = new Wall(p, q, at(p, elevation));
    for (const y of [0.42, 0.62])
      w.slab([0, w.length, y, y + 0.15], 0.09, "#b9c0c4");
    w.panel("detail", [0, w.length, 0.55, 0.64], 0.05, "#8f979b");
  }
  const w = new Wall(a, b, at(a));
  const n = Math.max(1, Math.round(w.length / 2));
  for (let k = 0; k <= n; k++) {
    const p = w.point((k * w.length) / n, 0);
    new Prop(at(p), p, 0, "detail").box(0, -0.1, 0, 0.1, 0.9, 0.1, "#8f979b");
  }
  nav.addWall(a, b, level);
}

/** Steel railing with thin uprights, as on the roads that pass over others. */
export function railing(
  at: At,
  nav: Navigation,
  a: Point,
  b: Point,
  level?: Level,
) {
  for (const [p, q] of [
    [a, b],
    [b, a],
  ]) {
    const w = new Wall(p, q, at(p, elevation));
    for (const [low, high] of [
      [0, 0.25],
      [1.08, 1.16],
    ])
      w.slab([0, w.length, low, high], 0.05, "#aeb4b3", "plain", -0.05);
    const n = Math.round(w.length / 0.5);
    for (let k = 0; k < n; k++) {
      const t = ((k + 0.5) * w.length) / n;
      w.panel("detail", [t - 0.03, t + 0.03, 0.25, 1.08], 0.01, "#8f979b");
    }
  }
  nav.addWall(a, b, level);
}

export function addBridges(
  data: WorldData,
  at: At,
  nav: Navigation,
  paving: { asphalt: MeshBuilder },
) {
  const road: Point = [788, -19.5];
  const cycles: Point = [785.5, -28.8];
  for (const [line, inside] of [
    [SOUTH, road],
    [NORTH, road],
  ] as const) {
    fascia(at, line, inside, "#a9a59b");
    fence(at, nav, line, { height: 1.05, post: STEEL, bars: [STEEL] });
  }
  for (const line of CYCLES) {
    fascia(at, line, cycles, "#6e4431");
    fence(at, nav, line, {
      height: 1.15,
      post: RUST,
      bars: [RUST],
      level: 5,
      pitch: 1.7,
    });
  }

  for (const f of data.features) {
    const foot = FOOTBRIDGES.includes(f.id);
    const kind = BRIDGES[f.id];
    if (!foot && !kind) continue;
    for (const [l, line] of (f.lines ?? []).entries()) {
      for (let i = 1; i < line.length; i++) {
        const span = [line[i - 1], line[i]];
        const width = f.widths?.[l]?.[i - 1] || 5;
        if (foot) {
          paving.asphalt.ribbon(span, width, "#b0a48d", false);
          const deck = new Wall(span[0], span[1], at(span[0]));
          for (let t = 0.3; t < deck.length; t += 0.6)
            paving.asphalt.ribbon(
              [deck.point(t, 0.95), deck.point(t, -0.95)],
              0.05,
              "#857b68",
              false,
            );
        }
        for (const side of [-1, 1]) {
          const [a, b] = shifted(span, side * (width / 2 + (foot ? 0 : 0.25)));
          fascia(
            at,
            [a, b],
            [(span[0][0] + span[1][0]) / 2, (span[0][1] + span[1][1]) / 2],
            "#a9a59b",
          );
          if (kind === "guardrail") guardrail(at, nav, a, b);
          else if (kind === "parapet") {
            gardenWall(
              at(a, elevation),
              a,
              b,
              0.6,
              "#b7b2a5",
              "plain",
              "#c9c5ba",
            );
            nav.addWall(a, b);
          } else
            fence(at, nav, [a, b], {
              height: 1,
              post: foot ? "#5b6468" : STEEL,
              bars: [foot ? "#5b6468" : STEEL],
              pitch: 1.6,
            });
        }
      }
    }
  }
}
