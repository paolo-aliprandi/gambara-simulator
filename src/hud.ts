export type Fuel = {
  /** From 0 to 1. */
  share: number;
  litres: number;
  /** How far or how long it lasts, in words. */
  left: string;
};
type Flight = {
  speed: number;
  height: number;
  /** Degrees. */
  roll: number;
  pitch: number;
  fuel: Fuel;
  /** Longer tapes, for a jet. */
  fast?: boolean;
};

const at = (degrees: number, r: number): [number, number] => {
  const a = (degrees * Math.PI) / 180;
  return [100 + Math.sin(a) * r, 100 - Math.cos(a) * r];
};
const spot = (degrees: number, r: number) =>
  at(degrees, r)
    .map((v) => v.toFixed(1))
    .join(" ");
const arc = (from: number, to: number, r: number) =>
  `M${spot(from, r)}A${r} ${r} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${to > from ? 1 : 0} ${spot(to, r)}`;
/** Degrees of the dial either side of the top. */
const SWEEP = 135;

/** Round speedometer up to `top` km/h, with the tank in the gap below. */
function dial(top: number, tank: boolean): string {
  const major = top > 100 ? 20 : 10;
  let ticks = "";
  for (let v = 0; v <= top; v += major / 4) {
    const a = (v / top - 0.5) * 2 * SWEEP;
    const long = v % major === 0;
    ticks += `<path class="${long ? "major" : "minor"}" d="M${spot(a, 91)}L${spot(a, long ? 80 : 86)}"/>`;
    if (long) {
      const [x, y] = at(a, 67);
      ticks += `<text x="${x.toFixed(1)}" y="${(y + 4.5).toFixed(1)}">${v}</text>`;
    }
  }
  return `<svg viewBox="0 0 200 200">
    <circle class="face" cx="100" cy="100" r="99"/>
    <path class="track" d="${arc(-SWEEP, SWEEP, 91)}"/>
    <path class="run" data-part="run" pathLength="100" d="${arc(-SWEEP, SWEEP, 91)}"/>
    ${ticks}
    <path class="needle" data-part="needle" d="M97 106L100 24L103 106Z"/>
    <circle class="hub" cx="100" cy="100" r="33"/>
    <text class="big" x="100" y="108" data-part="speed">0</text>
    <text class="unit" x="100" y="123">km/h</text>
    ${
      tank
        ? `<g data-part="tank"><path class="track" d="${arc(215, 145, 88)}"/>
    <path class="fuel" data-part="fuel" pathLength="100" d="${arc(215, 145, 88)}"/>
    <svg class="pump" x="92" y="148" width="16" height="16" viewBox="0 0 24 24"><use href="#i-fuel"/></svg>
    <text class="left" x="100" y="177" data-part="left"></text></g>`
        : ""
    }
  </svg>`;
}

/** Pixels for each km/h and each metre on the two tapes. */
const SLOW = { knot: 1.3, metre: 1.7, step: 10, speeds: 200, heights: 170 },
  FAST = { knot: 0.36, metre: 0.36, step: 50, speeds: 1100, heights: 700 };
function tape(
  x: number,
  top: number,
  step: number,
  unit: number,
  side: 1 | -1,
) {
  let marks = "";
  for (let v = 0; v <= top; v += step) {
    const y = -v * unit,
      long = v % (step * 2) === 0;
    marks += `<path class="${long ? "major" : "minor"}" d="M${x} ${y}h${side * (long ? 9 : 5)}"/>`;
    if (long) marks += `<text x="${x + side * 25}" y="${y + 4}">${v}</text>`;
  }
  return marks;
}
/** Artificial horizon between the tapes of speed and height. */
function cockpit({ knot, metre, step, speeds, heights }: typeof SLOW): string {
  return `<svg viewBox="0 0 260 176">
    <defs>
      <clipPath id="glass"><rect x="6" y="6" width="248" height="128" rx="12"/></clipPath>
    </defs>
    <rect class="face" x="1" y="1" width="258" height="174" rx="18"/>
    <g clip-path="url(#glass)">
      <g data-part="horizon">
        <path fill="#477fa8" d="M-150-250h560v320h-560z"/>
        <path fill="#75583a" d="M-150 70h560v320h-560z"/>
        <path stroke="#fff8e6" stroke-width="2" d="M-150 70h560"/>
        <path class="major" d="M112 50h36M118 30h24M112 90h36M118 110h24"/>
      </g>
      <path class="glass" d="M6 6h46v128H6zM208 6h46v128h-46z"/>
      <g data-part="knots">${tape(52, speeds, step, knot, -1)}</g>
      <g data-part="metres">${tape(208, heights, step, metre, 1)}</g>
    </g>
    <path fill="#161d19" d="M6 24V18a12 12 0 0 1 12-12h34v18zM254 24V18a12 12 0 0 0-12-12h-34v18z"/>
    <path class="wings" d="M88 70h26l8 8M172 70h-26l-8 8M130 68v4"/>
    <path class="box" d="M6 57h44l7 13-7 13H6zM254 57h-44l-7 13 7 13h44z"/>
    <text class="read" x="28" y="76" data-part="speed">0</text>
    <text class="read" x="232" y="76" data-part="height">0</text>
    <text class="unit" x="29" y="20">km/h</text>
    <text class="unit" x="231" y="20">m</text>
    <svg class="pump" x="12" y="146" width="18" height="18" viewBox="0 0 24 24"><use href="#i-fuel"/></svg>
    <g data-part="tank"><path class="track" d="M42 155h112"/>
    <path class="fuel" data-part="fuel" pathLength="100" d="M42 155h112"/>
    <text class="left" x="248" y="160" data-part="left"></text></g>
  </svg>`;
}

/**
 * Instruments of whatever is being driven. Called at every frame, so it
 * touches the page only where something has moved enough to be seen.
 */
export class Dashboard {
  private kind = "";
  private parts: Record<string, Element> = {};
  private shown: Record<string, string> = {};
  /** Follows the tank, so that filling up is seen to happen. */
  private level = 0;

  constructor(private host: HTMLElement) {}

  private build(kind: string, art: () => string) {
    if (this.kind === kind) return false;
    this.kind = kind;
    this.shown = {};
    this.host.innerHTML = art();
    this.host.hidden = false;
    this.parts = Object.fromEntries(
      [...this.host.querySelectorAll<SVGElement>("[data-part]")].map((n) => [
        n.dataset.part!,
        n,
      ]),
    );
    return true;
  }
  private put(part: string, attribute: string, value: string) {
    const id = `${part} ${attribute}`;
    if (this.shown[id] === value) return;
    this.shown[id] = value;
    const node = part ? this.parts[part] : this.host;
    if (attribute === "text") node.textContent = value;
    else node.setAttribute(attribute, value);
  }
  private fill({ share, litres, left }: Fuel, fresh: boolean) {
    this.level = fresh ? share : this.level + (share - this.level) * 0.06;
    this.put(
      "fuel",
      "stroke-dasharray",
      `${(this.level * 100).toFixed(1)} 200`,
    );
    this.put("left", "text", `${Math.ceil(litres)} L · ${left}`);
    this.put("tank", "class", share <= 0.15 ? "low" : "");
  }
  private name(speed: number, fuel: Fuel | null, height = "") {
    // Rounded, since nobody can listen to every km/h.
    this.put(
      "",
      "aria-label",
      `${Math.round(speed / 10) * 10} km/h${height}${fuel ? `, carburante ${Math.round(fuel.share * 20) * 5}%` : ""}`,
    );
  }

  drive(speed: number, fastest: number, fuel: Fuel | null) {
    const step = fastest > 90 ? 20 : 10;
    const top = Math.ceil((fastest + 2) / step) * step;
    const fresh = this.build(`dial ${top} ${!!fuel}`, () => dial(top, !!fuel));
    const share = Math.min(1, speed / top);
    this.put(
      "needle",
      "transform",
      `rotate(${((share - 0.5) * 2 * SWEEP).toFixed(1)} 100 100)`,
    );
    this.put("run", "stroke-dasharray", `${(share * 100).toFixed(1)} 200`);
    this.put("speed", "text", `${Math.round(speed)}`);
    if (fuel) this.fill(fuel, fresh);
    this.name(speed, fuel);
  }
  fly({ speed, height, roll, pitch, fuel, fast }: Flight) {
    const scale = fast ? FAST : SLOW;
    const fresh = this.build(fast ? "jet" : "cockpit", () => cockpit(scale));
    this.put(
      "horizon",
      "transform",
      `rotate(${roll.toFixed(1)} 130 70) translate(0 ${(-pitch).toFixed(1)})`,
    );
    this.put(
      "knots",
      "transform",
      `translate(0 ${(70 + speed * scale.knot).toFixed(1)})`,
    );
    this.put(
      "metres",
      "transform",
      `translate(0 ${(70 + height * scale.metre).toFixed(1)})`,
    );
    this.put("speed", "text", `${Math.round(speed)}`);
    this.put("height", "text", `${Math.round(Math.max(0, height))}`);
    this.fill(fuel, fresh);
    this.name(speed, fuel, `, ${Math.round(height / 5) * 5} metri`);
  }
  hide() {
    if (!this.kind) return;
    this.kind = "";
    this.host.hidden = true;
  }
}
