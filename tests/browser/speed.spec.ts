import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { type Point, project } from "../../src/geo";
import { START } from "../../src/places";
import { TOWN_CODE } from "../../src/town-code";
import { TOWN_LIST } from "../../src/town-list";

const PUBLISHED = "https://gambara-simulator.pages.dev/";

/**
 * What the game may cost. Each town is paid for by all the others, on phones
 * first, so make the new one lighter instead of raising these. If it cannot be
 * avoided, raise them on purpose and write why in the commit.
 */
const LIMITS = {
  /** What is downloaded from public/data, compressed. */
  dataMB: 17,
  /**
   * Loading, against the published game at the same moment: a tenth more, and
   * the 7% that the development server takes for itself.
   */
  load: 1.18,
  heapMB: 250,
  buffersMB: 490,
  phone: { calls: 520, triangles: 3_050_000 },
  desktop: { calls: 660, triangles: 5_300_000 },
  /** Lettering, of the 256 that fit. */
  signs: 256,
};

const spots = TOWN_LIST.map(({ id, bbox }) => {
  if (id === "gambara") return { id, point: START.point as Point };
  const { places } = TOWN_CODE[id];
  const main = places.find((p) => p[3] === "townhall") ?? places[0];
  const [west, south, east, north] = bbox;
  // A town just started has no places yet.
  const point: Point = main
    ? [main[1], main[2]]
    : project((west + east) / 2, (south + north) / 2);
  return { id, point };
});

test("the data stays small", () => {
  const folder = new URL("../../public/data/", import.meta.url);
  const size = readdirSync(folder)
    .filter((name) => !name.endsWith(".osm.json"))
    .reduce(
      (sum, name) => sum + gzipSync(readFileSync(new URL(name, folder))).length,
      0,
    );
  console.log("data", (size / 1e6).toFixed(1), "MB");
  expect(size / 1e6).toBeLessThan(LIMITS.dataMB);
});

test("it loads as fast as the published game", async ({ page }) => {
  test.setTimeout(400_000);
  // From when the data is there, so that the network does not count.
  const load = async (url: string) => {
    await page.goto(url);
    await expect(page.locator("#loading")).toBeHidden({ timeout: 120_000 });
    return page.evaluate(() => {
      const data = performance
        .getEntriesByType("resource")
        .filter((r) => r.name.includes("/data/"))
        .map((r) => (r as PerformanceResourceTiming).responseEnd);
      return (performance.now() - Math.max(...data)) / 1000;
    });
  };
  const here: number[] = [],
    published: number[] = [];
  for (let i = 0; i < 3; i++) {
    published.push(await load(PUBLISHED));
    here.push(await load("/"));
  }
  const ratio = Math.min(...here) / Math.min(...published);
  console.log("load", { here, published, ratio });
  expect(ratio).toBeLessThan(LIMITS.load);
});

for (const kind of ["phone", "desktop"] as const)
  test.describe(kind, () => {
    if (kind === "phone")
      test.use({
        viewport: { width: 844, height: 390 },
        deviceScaleFactor: 3,
        hasTouch: true,
        isMobile: true,
      });
    test(`every town stays light on a ${kind}`, async ({ page }) => {
      test.setTimeout(180_000);
      const session = await page.context().newCDPSession(page);
      await page.goto("/");
      await expect(page.locator("#loading")).toBeHidden({ timeout: 120_000 });
      await page.locator("#play").click();

      const seen: Record<string, { calls: number; triangles: number }> = {};
      for (const { id, point } of spots) {
        await page.evaluate(
          (p) =>
            (
              window as unknown as {
                __gambaraDev: { place(p: unknown, h: number): void };
              }
            ).__gambaraDev.place(p, 0),
          point,
        );
        let worst = { calls: 0, triangles: 0 };
        for (const yaw of [0, 1.57, 3.14, 4.71]) {
          await page.evaluate(
            (y) =>
              (
                window as unknown as {
                  __gambaraDev: { look(y: number, p: number): void };
                }
              ).__gambaraDev.look(y, 0),
            yaw,
          );
          await page.waitForTimeout(500);
          const now = await page.evaluate(
            () =>
              (
                window as unknown as {
                  __gambara: { calls: number; triangles: number };
                }
              ).__gambara,
          );
          worst = {
            calls: Math.max(worst.calls, now.calls),
            triangles: Math.max(worst.triangles, now.triangles),
          };
        }
        seen[id] = worst;
      }
      const signs = await page.evaluate(
        () =>
          (
            window as unknown as {
              __gambaraDev: { signs: { used: number; dropped: string[] } };
            }
          ).__gambaraDev.signs,
      );
      await session.send("HeapProfiler.collectGarbage");
      const heap = (await session.send("Runtime.getHeapUsage")) as {
        usedSize: number;
        backingStorageSize: number;
      };
      console.log(kind, {
        heapMB: Math.round(heap.usedSize / 1e6),
        buffersMB: Math.round(heap.backingStorageSize / 1e6),
        signs: signs.used,
        ...seen,
      });
      expect.soft(signs.dropped, "lettering without room").toEqual([]);
      expect.soft(heap.usedSize / 1e6, "heap").toBeLessThan(LIMITS.heapMB);
      expect
        .soft(heap.backingStorageSize / 1e6, "buffers")
        .toBeLessThan(LIMITS.buffersMB);
      for (const [id, { calls, triangles }] of Object.entries(seen)) {
        expect.soft(calls, `calls in ${id}`).toBeLessThan(LIMITS[kind].calls);
        expect
          .soft(triangles, `triangles in ${id}`)
          .toBeLessThan(LIMITS[kind].triangles);
      }
    });
  });
