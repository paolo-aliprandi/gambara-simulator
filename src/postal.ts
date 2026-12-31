import type { Wall } from "./buildings";
import { Prop } from "./monuments";
import type { Signs } from "./shops";
import { outward } from "./street";

const YELLOW = "#ffd21c",
  BLUE = "#1c3f94";

/** Yellow board with a blue PT sticking out of the wall, read from both ways. */
function flag(w: Wall, t: number, y: number) {
  const m = new Prop(w.layers, w.point(t, 0.72), outward(w) + Math.PI / 2);
  m.box(0, y, 0, 1.1, 0.95, 0.12, YELLOW);
  for (const side of [-1, 1]) {
    const ink = (x: number, h: number, width: number, height: number) =>
      m.box(x * side, y + h, side * 0.07, width, height, 0.02, BLUE);
    ink(-0.36, 0.17, 0.11, 0.62);
    ink(-0.2, 0.68, 0.3, 0.11);
    ink(-0.2, 0.42, 0.3, 0.11);
    ink(-0.08, 0.42, 0.1, 0.37);
    ink(0.25, 0.17, 0.11, 0.62);
    ink(0.25, 0.68, 0.46, 0.11);
  }
}

/** Cash machine in its surround, under a small sign. */
export function cashMachine(
  w: Wall,
  t: number,
  color: string,
  signs: Signs,
  lift: number,
  text = "BANCOMAT",
  ink = "#ffffff",
) {
  w.slab([t - 0.55, t + 0.55, 0.55, 2.2], 0.16, color);
  w.panel("detail", [t - 0.38, t + 0.38, 1.25, 1.75], 0.18, "#27343c");
  w.panel("detail", [t - 0.3, t + 0.3, 1.32, 1.68], 0.19, "#8fc3d6");
  w.slab([t - 0.38, t + 0.38, 0.95, 1.15], 0.28, "#b9bdbd");
  signs.add(text, w, t, 1.84, 1, lift, color, 0.18, 0.28, ink);
}

/** What tells a post office from afar: flag, letterbox and cash machine. */
export function postMarks(
  w: Wall,
  o: { t: number; half: number; height: number },
  signs: Signs,
  lift: number,
) {
  const { t, half } = o;
  // Letterbox by the door.
  const k = t + half + 0.5 < w.length ? 1 : -1;
  const u = t + k * (half + 0.4);
  w.slab([u - 0.2, u + 0.2, 0.75, 1.4], 0.26, "#c8281e");
  w.slab([u - 0.23, u + 0.23, 1.4, 1.47], 0.3, "#a81f17");
  w.slab([u - 0.14, u + 0.14, 1.24, 1.28], 0.27, "#2a2624");
  if (o.height > 3) flag(w, u, Math.min(2.6, o.height - 1.1));
  const c = t - k * (half + 0.85);
  if (c > 0.6 && c < w.length - 0.6)
    cashMachine(w, c, YELLOW, signs, lift, "POSTAMAT", BLUE);
}
