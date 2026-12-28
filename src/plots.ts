import type { Point } from "./geo";

/** What a plot puts in the scene. */
export type Raised = {
  remove: () => void;
  /** Whether it has been changed since, and so has to stay. */
  altered: () => boolean;
};
type Plot<T> = { x: number; z: number; items: T[]; raised: Raised | null };

/** Closer than this, everything is there at once. */
const CLOSE = 500;
/** Milliseconds a frame given to what is further away. */
const BUDGET = 4;
/** How much further one has to go before it is taken down. */
const MARGIN = 600;

/** Houses and fences by plot, standing only while the player is around. */
export class Plots<T> {
  private plots = new Map<string, Plot<T>>();
  private job: { plot: Plot<T>; next: number } | null = null;
  private seen: { p: Point; reach: number } | null = null;
  private waiting: Plot<T>[] = [];
  constructor(
    private readonly side: number,
    private readonly build: (item: T) => void,
    /** Turns what was built since the last time into meshes. */
    private readonly finish: () => Raised,
  ) {}
  add(p: Point, item: T) {
    const [i, j] = p.map((v) => Math.floor(v / this.side));
    const key = `${i},${j}`;
    let plot = this.plots.get(key);
    if (!plot)
      this.plots.set(
        key,
        (plot = {
          x: (i + 0.5) * this.side,
          z: (j + 0.5) * this.side,
          items: [],
          raised: null,
        }),
      );
    plot.items.push(item);
  }
  update(p: Point, reach: number, now = () => performance.now()) {
    const away = (plot: Plot<T>) => Math.hypot(plot.x - p[0], plot.z - p[1]);
    const { seen } = this;
    if (
      !seen ||
      seen.reach !== reach ||
      Math.hypot(p[0] - seen.p[0], p[1] - seen.p[1]) > 80
    ) {
      this.seen = { p: [...p], reach };
      this.waiting = [];
      for (const plot of this.plots.values()) {
        const distance = away(plot);
        if (plot.raised) {
          if (distance < reach + MARGIN || plot.raised.altered()) continue;
          plot.raised.remove();
          plot.raised = null;
        } else if (distance < reach && plot !== this.job?.plot)
          this.waiting.push(plot);
      }
      // The closest one comes last, to be taken first.
      this.waiting.sort((a, b) => away(b) - away(a));
    }
    const end = now() + BUDGET;
    for (;;) {
      if (!this.job) {
        const plot = this.waiting.pop();
        if (!plot) return;
        this.job = { plot, next: 0 };
      }
      const { plot } = this.job;
      const close =
        away(plot) < CLOSE ||
        (this.waiting.length > 0 && away(this.waiting.at(-1)!) < CLOSE);
      while (this.job.next < plot.items.length) {
        if (!close && now() > end) return;
        this.build(plot.items[this.job.next++]);
      }
      plot.raised = this.finish();
      this.job = null;
    }
  }
}
