import * as THREE from "three";
import { noise } from "./geo";
import type { V2 } from "./mesh";

type Context = CanvasRenderingContext2D;
type Rect = [x: number, y: number, w: number, h: number, color: string];

function texture(
  width: number,
  height: number,
  draw: (ctx: Context) => void,
  repeat = true,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const map = new THREE.CanvasTexture(canvas);
  if (repeat) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.NearestFilter;
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
const grey = (v: number) => `rgb(${v | 0},${v | 0},${v | 0})`;
const rects = (ctx: Context, list: Rect[]) => {
  for (const [x, y, w, h, color] of list) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
};

/** Blotches at two scales, so the repeat is hard to spot. */
const mottled = (size: number, low: number, range: number, coarse: number) =>
  texture(size, size, (ctx) => {
    const n = size / coarse;
    for (let x = 0; x < size; x++)
      for (let y = 0; y < size; y++) {
        const u = x / coarse,
          v = y / coarse;
        const [i, j, fu, fv] = [Math.floor(u), Math.floor(v), u % 1, v % 1];
        const at = (a: number, b: number) => noise(a % n, b % n, size);
        const smooth =
          (at(i, j) * (1 - fu) + at(i + 1, j) * fu) * (1 - fv) +
          (at(i, j + 1) * (1 - fu) + at(i + 1, j + 1) * fu) * fv;
        ctx.fillStyle = grey(
          low + range * (0.55 * smooth + 0.45 * noise(x, y, 3)),
        );
        ctx.fillRect(x, y, 1, 1);
      }
  });

export const plaster = () => mottled(128, 232, 23, 32);
export const grass = () => mottled(128, 205, 50, 16);
export const asphalt = () => {
  const map = mottled(256, 214, 41, 32);
  const ctx = (map.image as HTMLCanvasElement).getContext("2d")!;
  // Tar-filled cracks and a couple of patches, as on the provincial roads.
  for (let c = 0; c < 7; c++) {
    let x = noise(c, 1) * 256,
      y = noise(c, 2) * 256,
      a = noise(c, 3) * 6.3;
    for (let i = 0; i < 70; i++) {
      a += noise(c, i, 5) - 0.5;
      x += Math.cos(a);
      y += Math.sin(a);
      ctx.fillStyle = "rgba(90,90,92,.55)";
      ctx.fillRect(Math.floor(x + 256) % 256, Math.floor(y + 256) % 256, 1, 1);
    }
  }
  return map;
};
export const brick = () =>
  texture(64, 64, (ctx) => {
    ctx.fillStyle = grey(222);
    ctx.fillRect(0, 0, 64, 64);
    for (let row = 0; row < 16; row++)
      for (let col = 0; col < 9; col++) {
        const v = 170 + noise(row, col, 1) * 75;
        ctx.fillStyle = `rgb(${v | 0},${(v * 0.95) | 0},${(v * 0.92) | 0})`;
        ctx.fillRect(col * 8 - (row % 2) * 4, row * 4, 7, 3);
      }
  });
/** Rounded terracotta tiles; one repeat covers eight columns by four rows. */
export const tiles = () =>
  texture(64, 64, (ctx) => {
    const column = [130, 175, 215, 240, 248, 232, 200, 158];
    for (let col = 0; col < 8; col++)
      for (let row = 0; row < 4; row++) {
        const tone = 0.86 + noise(col, row, 2) * 0.18;
        for (let x = 0; x < 8; x++)
          for (let y = 0; y < 16; y++) {
            const lip = y === 0 ? 0.68 : y === 15 ? 1.05 : 1;
            ctx.fillStyle = grey(Math.min(255, column[x] * tone * lip));
            ctx.fillRect(col * 8 + x, row * 16 + y, 1, 1);
          }
      }
  });
export const cobbles = () =>
  texture(64, 64, (ctx) => {
    ctx.fillStyle = grey(168);
    ctx.fillRect(0, 0, 64, 64);
    for (let row = 0; row < 8; row++)
      for (let col = 0; col < 8; col++) {
        const v = 195 + noise(row, col, 4) * 60;
        ctx.fillStyle = `rgb(${v | 0},${(v * (0.94 + noise(col, row) * 0.06)) | 0},${(v * 0.96) | 0})`;
        ctx.fillRect((col * 8 + (row % 2) * 4) % 64, row * 8, 7, 7);
      }
  });
/** One metre of iron railing; transparent between the bars. */
export const railing = () =>
  texture(32, 32, (ctx) => {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 1, 32, 2);
    ctx.fillRect(0, 27, 32, 2);
    for (let x = 1; x < 32; x += 5) ctx.fillRect(x, 0, 2, 32);
  });

const W = 64,
  H = 80;
export const SHUTTERS = 5;
const PAINT = [
  ["#2f4a3a", "#42614d"],
  ["#5b3a26", "#77503a"],
  ["#7d2f22", "#96402f"],
  ["#8d8b80", "#a5a396"],
  ["#5d6340", "#747b52"],
];
const STONE = "#d9d2c1",
  SHADE = "#a79f8e",
  GLASS = "#39474f",
  SHINE = "#5f7681",
  DARK = "#1f2224";

const louvres = (
  x: number,
  y: number,
  w: number,
  h: number,
  [dark, light]: string[],
): Rect[] => {
  const list: Rect[] = [[x, y, w, h, dark]];
  for (let i = y + 4; i < y + h - 3; i += 4)
    if (Math.abs(i - (y + h / 2)) > 2) list.push([x + 2, i, w - 4, 2, light]);
  return list;
};
const glazed = (x: number, y: number, w: number, h: number): Rect[] => [
  [x, y, w, h, "#e9e4d6"],
  [x + 2, y + 2, w / 2 - 3, h - 4, GLASS],
  [x + w / 2 + 1, y + 2, w / 2 - 3, h - 4, GLASS],
  [x + 3, y + 4, w / 2 - 6, h / 4, SHINE],
  [x + w / 2 + 2, y + 4, w / 2 - 6, h / 4, SHINE],
];
const arch = (ctx: Context, inset: number, top: number, color: string) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  const r = W / 2 - inset;
  ctx.ellipse(W / 2, top + r * 0.9, r, r * 0.9, 0, Math.PI, 0);
  ctx.lineTo(W - inset, H);
  ctx.lineTo(inset, H);
  ctx.fill();
};
const planks = (ctx: Context, inset: number, top: number, paint: string[]) => {
  arch(ctx, inset, top, paint[0]);
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  for (let x = inset + 2; x < W - inset; x += 6)
    rects(ctx, [[x, top, 4, H, paint[1]]]);
  rects(ctx, [
    [W / 2 - 1, top, 2, H, DARK],
    [inset, 44, W - inset * 2, 3, paint[0]],
  ]);
  ctx.restore();
};

const CELLS = {
  open: (ctx, p) =>
    rects(ctx, [
      [15, 0, 34, 76, STONE],
      ...glazed(17, 2, 30, 72),
      ...louvres(0, 1, 16, 74, p),
      ...louvres(48, 1, 16, 74, p),
      [12, 75, 40, 5, SHADE],
      [12, 75, 40, 3, STONE],
    ]),
  closed: (ctx, p) =>
    rects(ctx, [
      [0, 0, 64, 80, STONE],
      ...louvres(5, 4, 27, 70, p),
      ...louvres(32, 4, 27, 70, p),
      [31, 4, 2, 70, DARK],
      [0, 75, 64, 5, SHADE],
    ]),
  roller: (ctx, p) => {
    rects(ctx, [
      [0, 0, 64, 80, STONE],
      ...glazed(6, 4, 52, 70),
      [6, 4, 52, 34, p[1]],
    ]);
    for (let y = 7; y < 38; y += 4) rects(ctx, [[6, y, 52, 1, p[0]]]);
    rects(ctx, [[0, 75, 64, 5, SHADE]]);
  },
  grille: (ctx) => {
    rects(ctx, [
      [0, 0, 64, 80, STONE],
      ...glazed(6, 5, 52, 69),
      [0, 75, 64, 5, SHADE],
    ]);
    for (let x = 6; x < 60; x += 9) rects(ctx, [[x, 3, 2, 73, DARK]]);
    for (let y = 10; y < 76; y += 15) rects(ctx, [[4, y, 56, 2, DARK]]);
  },
  door: (ctx, p) =>
    rects(ctx, [
      [0, 0, 64, 80, STONE],
      [8, 5, 48, 75, p[0]],
      [11, 8, 42, 12, GLASS],
      [12, 9, 18, 5, SHINE],
      [12, 24, 18, 24, p[1]],
      [34, 24, 18, 24, p[1]],
      [12, 52, 18, 24, p[1]],
      [34, 52, 18, 24, p[1]],
      [31, 21, 2, 59, DARK],
      [35, 48, 3, 3, "#d9b95a"],
      [0, 78, 64, 2, SHADE],
    ]),
  gate: (ctx, p) => {
    arch(ctx, 0, 0, "#b98d6d");
    arch(ctx, 2, 2, STONE);
    planks(ctx, 6, 7, p);
  },
  garage: (ctx, p) => {
    rects(ctx, [
      [0, 0, 64, 80, STONE],
      [4, 4, 56, 76, p[1]],
    ]);
    for (let y = 9; y < 80; y += 6) rects(ctx, [[4, y, 56, 1, p[0]]]);
  },
  shop: (ctx, p) =>
    rects(ctx, [
      [0, 0, 64, 80, STONE],
      [2, 3, 60, 14, p[0]],
      [9, 8, 46, 4, "#eadfc3"],
      [4, 19, 38, 48, GLASS],
      [6, 21, 16, 20, SHINE],
      [8, 50, 7, 17, "#b98a5a"],
      [20, 54, 9, 13, "#c9bfa5"],
      [32, 46, 6, 21, "#8a5a4a"],
      [45, 19, 15, 61, GLASS],
      [47, 22, 6, 24, SHINE],
      [4, 67, 38, 13, "#8f8878"],
    ]),
  attic: (ctx) =>
    rects(ctx, [
      [0, 0, 64, 80, STONE],
      [9, 12, 46, 56, DARK],
      [30, 12, 4, 56, "#6b6358"],
    ]),
  balcony: (ctx, p) =>
    rects(ctx, [
      [15, 0, 34, 80, STONE],
      ...glazed(17, 2, 30, 78),
      ...louvres(0, 1, 16, 79, p),
      ...louvres(48, 1, 16, 79, p),
    ]),
  barn: (ctx) => {
    arch(ctx, 0, 0, "#a5694f");
    arch(ctx, 5, 5, "#26231f");
    rects(ctx, [
      [12, 58, 40, 22, "#6d5b3a"],
      [18, 50, 26, 10, "#8d7748"],
    ]);
  },
  single: (ctx) =>
    rects(ctx, [
      [0, 0, 64, 80, STONE],
      ...glazed(5, 4, 54, 70),
      [0, 75, 64, 5, SHADE],
    ]),
} satisfies Record<string, (ctx: Context, paint: string[]) => void>;

const WHITE = "#efe9db";
const lattice = (ctx: Context, inset: number, top: number, step: number) => {
  arch(ctx, inset, top, GLASS);
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  for (let x = W / 2 - 1; x < W; x += step)
    rects(ctx, [
      [x, top, 2, H, "#7f7a6c"],
      [W - x - 2, top, 2, H, "#7f7a6c"],
    ]);
  for (let y = top + 14; y < H; y += step)
    rects(ctx, [[inset, y, W - inset * 2, 2, "#7f7a6c"]]);
  ctx.restore();
};
const SPECIAL = {
  arched: (ctx) => {
    arch(ctx, 0, 0, WHITE);
    lattice(ctx, 9, 8, 13);
    rects(ctx, [[0, 75, 64, 5, WHITE]]);
  },
  triple: (ctx) => {
    rects(ctx, [[0, 0, 64, 80, WHITE]]);
    for (const x of [3, 23, 43]) {
      ctx.fillStyle = GLASS;
      ctx.beginPath();
      ctx.arc(x + 9, 16, 8, Math.PI, 0);
      ctx.lineTo(x + 17, 74);
      ctx.lineTo(x + 1, 74);
      ctx.fill();
      rects(ctx, [[x + 8, 8, 2, 66, "#7f7a6c"]]);
    }
  },
  greenDoor: (ctx) => {
    rects(ctx, [
      [0, 0, 64, 80, WHITE],
      [8, 6, 48, 74, "#24523c"],
      [31, 6, 2, 74, DARK],
    ]);
    for (const x of [11, 35])
      for (let y = 10; y < 76; y += 14) rects(ctx, [[x, y, 18, 10, "#33684e"]]);
  },
  woodDoor: (ctx) => {
    rects(ctx, [
      [0, 0, 64, 80, WHITE],
      [8, 6, 48, 74, "#5b3925"],
      [31, 6, 2, 74, DARK],
    ]);
    for (const x of [11, 35])
      for (let y = 10; y < 76; y += 17) rects(ctx, [[x, y, 18, 13, "#795139"]]);
  },
  portal: (ctx) => {
    arch(ctx, 0, 0, WHITE);
    arch(ctx, 9, 8, "#3a2f2a");
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    rects(ctx, [
      [9, 30, 46, 3, WHITE],
      [13, 35, 17, 45, GLASS],
      [34, 35, 17, 45, GLASS],
      [15, 38, 6, 16, SHINE],
      [36, 38, 6, 16, SHINE],
    ]);
    ctx.restore();
  },
  churchWindow: (ctx) => {
    arch(ctx, 0, 0, WHITE);
    lattice(ctx, 7, 7, 8);
  },
  bigWindow: (ctx) => {
    rects(ctx, [
      [0, 0, 64, 80, WHITE],
      [9, 9, 46, 62, GLASS],
    ]);
    for (let x = 16; x < 55; x += 8) rects(ctx, [[x, 9, 2, 62, "#7f7a6c"]]);
    for (let y = 18; y < 70; y += 10) rects(ctx, [[9, y, 46, 2, "#7f7a6c"]]);
  },
  belfry: (ctx) => {
    arch(ctx, 0, 0, STONE);
    arch(ctx, 7, 7, "#24211e");
    rects(ctx, [
      [22, 34, 20, 16, "#8b7434"],
      [18, 48, 28, 5, "#a58b45"],
      [30, 26, 4, 8, "#4a3b2a"],
    ]);
  },
  clock: (ctx) => {
    const disc = (r: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(32, 40, r, r * 1.25, 0, 0, 7);
      ctx.fill();
    };
    disc(32, WHITE);
    disc(25, "#c9c1ad");
    disc(22, "#f7f4ea");
    rects(ctx, [
      [31, 18, 3, 22, DARK],
      [32, 39, 13, 4, DARK],
    ]);
  },
  fresco: (ctx) => {
    ctx.fillStyle = WHITE;
    ctx.beginPath();
    ctx.ellipse(32, 40, 32, 40, 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = "#c9b38a";
    ctx.beginPath();
    ctx.ellipse(32, 40, 25, 32, 0, 0, 7);
    ctx.fill();
    rects(ctx, [
      [20, 26, 9, 34, "#a5564a"],
      [35, 24, 9, 36, "#5b7391"],
      [21, 18, 7, 9, "#d9a883"],
      [36, 16, 7, 9, "#d9a883"],
    ]);
  },
  strip: (ctx) => {
    rects(ctx, [
      [0, 0, 64, 80, "#8a8f8d"],
      [2, 6, 60, 68, "#6f8791"],
    ]);
    for (let x = 14; x < 62; x += 12) rects(ctx, [[x, 6, 2, 68, "#8a8f8d"]]);
    rects(ctx, [[2, 8, 60, 14, "#93a9b0"]]);
  },
  sectional: (ctx) => {
    rects(ctx, [
      [0, 0, 64, 80, "#77807f"],
      [3, 3, 58, 77, "#aeb6b5"],
    ]);
    for (let y = 15; y < 80; y += 13) rects(ctx, [[3, y, 58, 2, "#88908f"]]);
    for (const x of [9, 27, 45]) rects(ctx, [[x, 32, 11, 7, GLASS]]);
  },
} satisfies Record<string, (ctx: Context) => void>;

export type Cell = keyof typeof CELLS | keyof typeof SPECIAL;
const names = Object.keys(CELLS),
  specials = Object.keys(SPECIAL);
const SHEET: V2 = [1024, 512];

/** Every door and window, hand-drawn in pixels on one sheet. */
export const openings = () =>
  texture(
    ...SHEET,
    (ctx) => {
      const cell = (
        column: number,
        row: number,
        draw: (ctx: Context) => void,
      ) => {
        const sheet = document.createElement("canvas");
        sheet.width = W;
        sheet.height = H;
        draw(sheet.getContext("2d")!);
        ctx.drawImage(sheet, column * W, row * H);
      };
      PAINT.forEach((paint, row) =>
        Object.values(CELLS).forEach((draw, column) =>
          cell(column, row, (c) => draw(c, paint)),
        ),
      );
      Object.values(SPECIAL).forEach((draw, column) =>
        cell(column, SHUTTERS, draw),
      );
    },
    false,
  );

/** Corners in the order of a wall panel: bottom-left, bottom-right, top… */
export function cellUv(cell: Cell, shutter: number): [V2, V2, V2, V2] {
  const special = specials.indexOf(cell);
  const column = special < 0 ? names.indexOf(cell) : special,
    row = special < 0 ? shutter : SHUTTERS;
  const e = 0.3;
  const x0 = (column * W + e) / SHEET[0],
    x1 = ((column + 1) * W - e) / SHEET[0];
  const y0 = 1 - ((row + 1) * H - e) / SHEET[1],
    y1 = 1 - (row * H + e) / SHEET[1];
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
}

/** Share of the height of the sheet below taken by the rind. */
export const RIND = 0.4;
/** A wheel of Grana Padano: the dotted rind, and a face with the mark. */
export const grana = () =>
  texture(
    2048,
    1024,
    (ctx) => {
      const high = 1024 * RIND;
      ctx.fillStyle = "#e0ae52";
      ctx.fillRect(0, 0, 2048, 1024);
      for (let i = 0; i < 5000; i++) {
        ctx.fillStyle = noise(i, 1) > 0.5 ? "#e9bd66" : "#d29f45";
        ctx.fillRect(noise(i, 2) * 2048, noise(i, 3) * 1024, 7, 4);
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const ink = "#7d5220";
      const mark = (x: number, y: number, s: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, s);
        ctx.fillStyle = "#edc46c";
        ctx.lineJoin = "round";
        ctx.strokeStyle = ink;
        ctx.lineWidth = 6;
        ctx.beginPath();
        for (const [px, py] of [
          [0, -100],
          [62, -38],
          [62, 38],
          [0, 100],
          [-62, 38],
          [-62, -38],
        ])
          ctx.lineTo(px, py);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = ink;
        ctx.font = "bold 38px system-ui, sans-serif";
        ctx.fillText("G", 0, -56);
        ctx.fillText("P", 0, 60);
        ctx.font = "bold 29px system-ui, sans-serif";
        ctx.fillText("GRANA", 0, -15, 108);
        ctx.fillText("PADANO", 0, 17, 108);
        ctx.restore();
      };
      ctx.fillStyle = ink;
      ctx.font = "bold 25px system-ui, sans-serif";
      for (let row = 0; row < 8; row++)
        for (let k = 0; k < 8; k++)
          ctx.fillText(
            "GRANA  PADANO",
            128 + k * 256 + (row % 2) * 128,
            28 + row * 50,
          );
      for (let k = 0; k < 4; k++) mark(256 + k * 512, high / 2, 1.5);
      // The face, half the sheet high.
      ctx.strokeStyle = "#c08c38";
      ctx.lineWidth = 5;
      for (const r of [222, 205]) {
        ctx.beginPath();
        ctx.arc(256, 768, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      mark(256, 768, 1.75);
    },
    false,
  );

/** Words painted straight on a wall, ten times as wide as high. */
export const painted = (text: string, ink: string) => {
  const map = texture(
    1280,
    128,
    (ctx) => {
      ctx.fillStyle = ink;
      ctx.font = "600 122px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 640, 70, 1270);
    },
    false,
  );
  map.magFilter = THREE.LinearFilter;
  return map;
};
