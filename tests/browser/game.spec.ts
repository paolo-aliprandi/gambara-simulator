import { expect, test, type Page } from "@playwright/test";
import type { Mesh, Scene } from "three";

type Point = [number, number];
type State = {
  fuel: number | null;
  position: Point;
  heading: number;
  camYaw: number;
  vehicle: string | null;
  speed: number;
  height: number;
  flying: boolean;
  helicopter: Point;
  planes: Point[];
  craft: string | null;
  market: boolean;
  mass: boolean;
  crowd: Point[];
  cycling: boolean;
  paused: boolean;
  pixel: boolean;
  simple: boolean;
  light: string;
  fog: boolean;
  real: boolean;
  distance: number;
  swimming: boolean;
  breath: number;
  frames: number;
  crashes: number;
  holes: number;
  wanted: number;
  fallen: number;
  damage: number;
  shots: { fired: number; landed: number };
  money: number;
  delivered: number;
  goal: { name: string; point: Point; delivery: boolean } | null;
  routeLength: number;
  cars: { position: Point }[];
  mine: { position: Point; heading: number };
  insideBoundary: boolean;
  clearOfBuildings: boolean;
  aboard: boolean;
  seated: boolean;
};
type Dev = {
  scene: Scene;
  place(p: Point, heading: number): void;
  lane(p: Point): { point: Point; heading: number };
  offices: { town: string; door: Point; step: Point; heading: number }[];
  railway: {
    timetable: unknown[];
    run: { wait: number } | null;
    speed: number;
    heading: number;
    update(dt: number, p: Point, blocked: () => boolean): void;
    doors(): Point[];
  };
  fuel: {
    pumps: { point: Point; spent: boolean }[];
    stations(): Point[];
  };
  stock(euros: number, share: number): void;
  fronts: { place: { name: string }; a: Point; b: Point; p: Point }[];
  roadside: { point: Point; heading: number; kind: string; limit?: number }[];
  traffic: { vehicles: { position: Point; motion: { speed: number } }[] };
  look(yaw: number, pitch: number): void;
};
const state = (page: Page) =>
  page.evaluate(() => (window as unknown as { __gambara: State }).__gambara);
const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const place = (page: Page, p: Point, heading: number) =>
  page.evaluate(
    ([p, h]) =>
      (window as unknown as { __gambaraDev: Dev }).__gambaraDev.place(p, h),
    [p, heading] as const,
  );
async function start(page: Page, address = "/") {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(address);
  await expect(page.locator("#loading")).toBeHidden({ timeout: 30000 });
  await page.locator("#play").click();
  await expect.poll(async () => (await state(page)).paused).toBe(false);
  return errors;
}
async function hold(page: Page, key: string, ms: number) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}
async function enterCar(page: Page) {
  const { position, heading } = (await state(page)).mine;
  await place(
    page,
    [
      position[0] + Math.cos(heading) * 1.6,
      position[1] - Math.sin(heading) * 1.6,
    ],
    heading,
  );
  await expect(page.locator("#hint")).toContainText("Sali");
  await page.keyboard.press("f");
  expect((await state(page)).vehicle).toBe("utilitaria");
}

test("full terrain remains filtered after graphics changes, travel and resize", async ({
  page,
}) => {
  await page
    .context()
    .addInitScript(() => localStorage.setItem("gambara-simple", "0"));
  const errors = await start(page);
  const terrain = () =>
    page.evaluate(() => {
      let total = 0,
        drawn = 0;
      (window as unknown as { __gambaraDev: Dev }).__gambaraDev.scene.traverse(
        (node) => {
          const mesh = node as Mesh;
          if (
            !mesh.isMesh ||
            mesh.renderOrder < -20 ||
            mesh.renderOrder >= 0 ||
            !mesh.geometry.index
          )
            return;
          const materials = Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material];
          if (materials.some((m) => m.depthWrite)) return;
          total += mesh.geometry.index.count;
          drawn += Math.min(
            mesh.geometry.index.count,
            mesh.geometry.drawRange.count,
          );
        },
      );
      return { total, drawn };
    });
  const full = await terrain();
  expect((await state(page)).simple).toBe(false);
  expect(full.drawn).toBeGreaterThan(0);
  expect(full.drawn).toBeLessThan(full.total);
  await page.keyboard.press("Escape");
  await page.locator("#simple").click();
  await expect.poll(async () => (await state(page)).simple).toBe(true);
  await expect
    .poll(async () => (await terrain()).drawn)
    .toBeLessThan(full.drawn);
  const light = await terrain();
  await page.locator("#simple").click();
  await expect.poll(async () => (await state(page)).simple).toBe(false);
  await expect
    .poll(async () => (await terrain()).drawn)
    .toBeGreaterThan(light.drawn);
  expect((await terrain()).drawn).toBeLessThan(full.total);
  await page.locator("#play").click();
  await expect.poll(async () => (await state(page)).paused).toBe(false);
  await page.keyboard.press("m");
  await page.selectOption("#destinations", {
    label: "Cimitero Monumentale di Asola",
  });
  await page.locator("#travel").click();
  await expect(page.locator("#map-dialog")).toBeHidden();
  await expect.poll(async () => (await state(page)).paused).toBe(false);
  expect((await state(page)).position[0]).toBeGreaterThan(9000);
  await expect
    .poll(async () => (await terrain()).drawn)
    .toBeLessThan(full.total);
  const narrow = await terrain();
  await page.setViewportSize({ width: 2560, height: 720 });
  await expect
    .poll(async () => (await terrain()).drawn)
    .toBeGreaterThan(narrow.drawn);
  await page.screenshot({ path: "test-results/terrain-wide-asola.png" });
  expect(errors).toEqual([]);
});

test("walk, look around, cycle and pause", async ({ page }) => {
  const errors = await start(page);
  const before = await state(page);
  await hold(page, "w", 900);
  const walked = await state(page);
  expect(gap(walked.position, before.position)).toBeGreaterThan(1.5);
  await hold(page, "q", 400);
  expect(Math.abs((await state(page)).camYaw - walked.camYaw)).toBeGreaterThan(
    0.3,
  );
  await page.keyboard.press("b");
  expect((await state(page)).cycling).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu")).toBeVisible();
  const stopped = await state(page);
  await hold(page, "w", 300);
  expect((await state(page)).position).toEqual(stopped.position);
  await page.locator("#evening").click();
  await page.locator("#night").click();
  await expect(page.locator("#night")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#evening")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.locator("#fog").click();
  await page.locator("#pixel").click();
  expect(await state(page)).toMatchObject({
    light: "night",
    fog: true,
    pixel: true,
  });
  expect(errors).toEqual([]);
});

test("the first car drives off freely and lets the player out", async ({
  page,
}) => {
  const errors = await start(page);
  await enterCar(page);
  const from = (await state(page)).position;
  await hold(page, "w", 2000);
  const driving = await state(page);
  expect(gap(driving.position, from)).toBeGreaterThan(8);
  expect(driving.crashes).toBe(0);
  await page.keyboard.press("f");
  await page.keyboard.down("Space");
  await expect.poll(async () => (await state(page)).speed).toBe(0);
  await page.keyboard.up("Space");
  if ((await state(page)).vehicle) await page.keyboard.press("f");
  expect(await state(page)).toMatchObject({
    vehicle: null,
    clearOfBuildings: true,
    insideBoundary: true,
  });
  expect(errors).toEqual([]);
});

test("a car drinks fuel and fills up only with money", async ({ page }) => {
  const errors = await start(page);
  const { mine } = await state(page);
  await place(
    page,
    [
      mine.position[0] + Math.cos(mine.heading) * 1.6,
      mine.position[1] - Math.sin(mine.heading) * 1.6,
    ],
    mine.heading,
  );
  await page.keyboard.press("f");
  await expect(page.locator("#dash")).toBeVisible();
  const stock = (euros: number, share: number) =>
    page.evaluate(
      ([e, s]) =>
        (window as unknown as { __gambaraDev: Dev }).__gambaraDev.stock(e, s),
      [euros, share],
    );
  await stock(0, 0.1);
  const pump = await page.evaluate(
    () =>
      (
        window as unknown as { __gambaraDev: Dev }
      ).__gambaraDev.fuel.stations()[0],
  );
  await place(page, [pump[0] + 2, pump[1]], 0);
  const hint = page.locator("#hint");
  await expect(hint).toContainText("Ti servono soldi");
  await page.keyboard.press("r");
  expect((await state(page)).fuel).toBeLessThan(0.11);
  await stock(500, 0.1);
  await expect(hint).toContainText("Fai il pieno");
  await page.keyboard.press("r");
  await expect.poll(async () => (await state(page)).fuel).toBeGreaterThan(0.99);
  expect((await state(page)).money).toBeLessThan(500);
  await expect(hint).not.toContainText("Fai il pieno");
  // Dry, it can only be pushed.
  await stock(0, 0);
  await hold(page, "s", 1500);
  expect(Math.abs((await state(page)).speed)).toBeLessThan(2);
  // The tank belongs to the car: it stays behind, and is found as it was.
  await stock(0, 0.4);
  await page.keyboard.down("Space");
  await expect.poll(async () => (await state(page)).speed).toBe(0);
  await page.keyboard.up("Space");
  await page.keyboard.press("f");
  await expect.poll(async () => (await state(page)).fuel).toBeNull();
  await expect(page.locator("#dash")).toBeHidden();
  await page.keyboard.press("f");
  await expect.poll(async () => (await state(page)).fuel).toBeCloseTo(0.4, 1);
  expect(errors).toEqual([]);
});

test("the helicopter flies from the market square and lands again", async ({
  page,
}) => {
  const errors = await start(page, "/?data=2026-12-26T09:45");
  const pad = (await state(page)).helicopter;
  await place(page, [pad[0], pad[1] + 1.6], Math.PI);
  await expect(page.locator("#hint")).toContainText("Elicottero");
  expect(await state(page)).toMatchObject({ market: true, mass: true });
  await expect
    .poll(async () => (await state(page)).crowd.length)
    .toBeGreaterThan(40);
  await page.keyboard.press("f");
  expect((await state(page)).flying).toBe(true);
  await hold(page, "Space", 5000);
  expect((await state(page)).height).toBeGreaterThan(12);
  await page.screenshot({ path: "test-results/flight.png" });
  await page.keyboard.press("f");
  expect((await state(page)).flying).toBe(true);
  await hold(page, "w", 550);
  await page.waitForTimeout(2500);
  expect(gap((await state(page)).position, pad)).toBeGreaterThan(4);
  await page.keyboard.down("Shift");
  await expect
    .poll(async () => (await state(page)).height, { timeout: 15000 })
    .toBeLessThan(0.05);
  await page.keyboard.up("Shift");
  await page.keyboard.press("f");
  expect(await state(page)).toMatchObject({
    flying: false,
    clearOfBuildings: true,
  });
  expect(errors).toEqual([]);
});

test("a jet takes off from the air base of Ghedi and is lost in a crash", async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors = await start(page);
  const home = (await state(page)).planes[0];
  await place(page, [home[0] + 1.6, home[1] + 1.2], 0);
  await expect(page.locator("#hint")).toContainText("Tornado");
  await page.keyboard.press("f");
  expect((await state(page)).craft).toContain("Tornado");
  type Flight = {
    position: Point;
    heading: number;
    speed: number;
    y: number;
    climb: number;
  };
  const flight = (changes: Partial<Flight> = {}) =>
    page.evaluate((changes) => {
      const { flight } = (
        window as unknown as { __gambaraDev: { planes: { flight: Flight }[] } }
      ).__gambaraDev.planes[0];
      return { ...Object.assign(flight, changes) };
    }, changes);
  // The start of the main runway.
  await flight({ position: [-3000, -20664], heading: Math.PI / 4 });
  await page.waitForTimeout(200);
  const above = (await state(page)).height;
  await flight({ y: (await flight()).y - above });
  // Too slow: it stays on the wheels.
  await hold(page, "Space", 800);
  expect((await state(page)).height).toBeLessThan(0.1);
  await page.keyboard.down("w");
  await expect
    .poll(async () => (await flight()).speed, { timeout: 20000 })
    .toBeGreaterThan(65);
  await page.keyboard.down("Space");
  await expect
    .poll(async () => (await state(page)).height, { timeout: 20000 })
    .toBeGreaterThan(40);
  await page.keyboard.up("Space");
  await page.keyboard.up("w");
  await page.keyboard.press("f");
  expect((await state(page)).flying).toBe(true);
  const { height } = await state(page);
  await flight({ climb: -60, y: (await flight()).y - height + 4 });
  await expect
    .poll(async () => (await state(page)).flying, { timeout: 15000 })
    .toBe(false);
  expect(gap((await state(page)).planes[0], home)).toBeLessThan(1);
  expect(errors).toEqual([]);
});

test("a working day has neither market nor mass", async ({ page }) => {
  await start(page, "/?data=2026-12-23T11:15");
  await place(page, [-90, 154], 0);
  await page.waitForTimeout(500);
  const now = await state(page);
  expect(now).toMatchObject({ market: false, mass: false });
  // The bars have their customers, but the square is empty.
  expect(
    now.crowd.filter(([x, z]) => Math.hypot(x + 90, z - 154) < 60),
  ).toEqual([]);
});

test("traffic keeps flowing through the town", async ({ page }) => {
  await start(page);
  const before = (await state(page)).cars;
  expect(before.length).toBeGreaterThan(5);
  await page.waitForTimeout(8000);
  const after = (await state(page)).cars;
  const moved = after.filter((c) =>
    before.every((b) => gap(b.position, c.position) > 3),
  );
  expect(moved.length).toBeGreaterThan(after.length / 2);
});

test("map destination, fast travel and a paid delivery", async ({ page }) => {
  const errors = await start(page);
  const from = (await state(page)).position;
  await page.keyboard.press("m");
  await page.selectOption("#destinations", { label: "Corvione" });
  expect((await state(page)).routeLength).toBeGreaterThan(1500);
  await page.locator("#travel").click();
  await expect(page.locator("#map-dialog")).toBeHidden();
  expect(gap((await state(page)).position, from)).toBeGreaterThan(1500);

  await expect.poll(async () => (await state(page)).paused).toBe(false);
  await page.keyboard.press("t");
  const job = (await state(page)).goal!;
  expect(job.delivery).toBe(true);
  await page.keyboard.press("m");
  await expect(page.locator("#travel")).toBeDisabled();
  await page.keyboard.press("m");
  await expect(page.locator("#map-dialog")).toBeHidden();
  await place(page, job.point, 0);
  await expect.poll(async () => (await state(page)).delivered).toBe(1);
  expect((await state(page)).money).toBeGreaterThan(10);
  expect(errors).toEqual([]);
});

test("Gottolengo has a connected route and can be visited", async ({
  page,
}) => {
  const errors = await start(page);
  const from = (await state(page)).position;
  await page.keyboard.press("m");
  await page.selectOption("#destinations", { label: "Gottolengo" });
  expect((await state(page)).routeLength).toBeGreaterThan(3000);
  await page.locator("#travel").click();
  await expect(page.locator("#map-dialog")).toBeHidden();
  await expect.poll(async () => (await state(page)).paused).toBe(false);
  const arrived = await state(page);
  expect(gap(arrived.position, [-1848, -3984])).toBeLessThan(60);
  expect(arrived.insideBoundary).toBe(true);
  expect(arrived.clearOfBuildings).toBe(true);
  expect(gap(arrived.position, from)).toBeGreaterThan(3000);
  await hold(page, "w", 900);
  expect(gap((await state(page)).position, arrived.position)).toBeGreaterThan(
    1,
  );
  await page.screenshot({ path: "test-results/gottolengo.png" });
  expect(errors).toEqual([]);
});

test("Gottolengo dealer cars can be entered, driven out and left; new sites can be visited", async ({
  page,
}) => {
  const errors = await start(page);
  for (const name of [
    "Automobili Pacetti Opel",
    "Bar Brescia",
    "Piazzetta di Via Roma",
    "Tamoil di Gottolengo",
    "Costantin di Gottolengo",
  ]) {
    await page.keyboard.press("m");
    await expect(page.locator("#map-dialog")).toBeVisible();
    await page.selectOption("#destinations", { label: name });
    await page.locator("#travel").click();
    await expect(page.locator("#map-dialog")).toBeHidden();
    await expect.poll(async () => (await state(page)).paused).toBe(false);
    expect((await state(page)).clearOfBuildings).toBe(true);
  }
  const stock = await page.evaluate(() =>
    (window as unknown as { __gambaraDev: Dev }).__gambaraDev.traffic.vehicles
      .filter(
        (v) => Math.hypot(v.position[0] + 1842, v.position[1] + 3174) < 10,
      )
      .map((v) => [...v.position] as Point),
  );
  expect(stock).toHaveLength(4);
  const car = stock.find((p) => Math.abs(p[0] + 1846.5) < 0.1)!;
  await place(
    page,
    [car[0] + Math.cos(0.195) * 1.6, car[1] - Math.sin(0.195) * 1.6],
    0.195,
  );
  await expect(page.locator("#hint")).toContainText("Sali");
  await page.keyboard.press("f");
  expect((await state(page)).vehicle).toBe("utilitaria");
  await hold(page, "w", 3500);
  expect((await state(page)).position[1]).toBeGreaterThan(car[1] + 18);
  expect((await state(page)).clearOfBuildings).toBe(true);
  await hold(page, "Space", 2000);
  await page.keyboard.press("f");
  expect((await state(page)).vehicle).toBe(null);
  expect((await state(page)).clearOfBuildings).toBe(true);
  expect(errors).toEqual([]);
});

test("Gottolengo school, forecourt and operating bus stops can be visited", async ({
  page,
}) => {
  const errors = await start(page);
  await page.keyboard.press("m");
  await page.selectOption("#destinations", {
    label: "Scuola Media Don Luigi Sturzo",
  });
  expect((await state(page)).routeLength).toBeGreaterThan(3000);
  await page.locator("#travel").click();
  await expect(page.locator("#map-dialog")).toBeHidden();
  expect((await state(page)).clearOfBuildings).toBe(true);
  expect((await state(page)).insideBoundary).toBe(true);
  await place(page, [-2000, -3708], Math.PI / 2);
  await page.evaluate(() =>
    (window as unknown as { __gambaraDev: Dev }).__gambaraDev.look(
      Math.PI / 2,
      0.22,
    ),
  );
  await page.waitForTimeout(500);
  await page.screenshot({ path: "test-results/gottolengo-school.png" });
  await place(page, [-2013, -3708], Math.PI / 2);
  await page.waitForTimeout(300);
  await page.screenshot({ path: "test-results/gottolengo-school-wide.png" });
  await place(page, [-1990, -3708], Math.PI / 2);
  await page.keyboard.down("w");
  try {
    await expect
      .poll(async () => (await state(page)).position[0], { timeout: 3000 })
      .toBeGreaterThan(-1988.5);
  } finally {
    await page.keyboard.up("w");
  }
  expect((await state(page)).position[0]).toBeGreaterThan(-1988.5);
  expect((await state(page)).clearOfBuildings).toBe(true);
  await place(page, [-1994, -3775], Math.PI / 2);
  await page.waitForTimeout(300);
  await page.screenshot({ path: "test-results/gottolengo-square.png" });
  for (const [p, destination] of [
    [[-2018.68, -3784.22], "Gambara"],
    [[-1998.1, -3819.77], "Gottolengo"],
  ] as const) {
    await place(page, [...p], Math.PI / 2);
    expect((await state(page)).clearOfBuildings).toBe(true);
    await expect(page.locator("#hint")).toContainText(`Bus per ${destination}`);
  }
  await place(page, [-2017.69, -3784.12], 1.47 + Math.PI);
  await page.keyboard.down("w");
  try {
    await expect
      .poll(async () => (await state(page)).position[0], { timeout: 3000 })
      .toBeLessThan(-2019.1);
  } finally {
    await page.keyboard.up("w");
  }
  expect((await state(page)).clearOfBuildings).toBe(true);
  await expect(page.locator("#hint")).toContainText("Bus per Gambara");
  await place(page, [-2023, -3798], Math.PI / 2);
  await page.waitForTimeout(300);
  await page.screenshot({ path: "test-results/gottolengo-bus.png" });
  await place(page, [-2015, -3781], -2.29);
  await page.evaluate(() =>
    (window as unknown as { __gambaraDev: Dev }).__gambaraDev.look(-2.29, 0.1),
  );
  await expect(page.locator("#hint")).toContainText("Bus per Gambara");
  await page.waitForTimeout(300);
  await page.screenshot({ path: "test-results/gottolengo-bus-close.png" });
  expect(errors).toEqual([]);
});

test("Gottolengo cemetery can be reached from the map and entered from its actual public gate", async ({
  page,
}) => {
  const errors = await start(page);
  await page.keyboard.press("m");
  await page.selectOption("#destinations", { label: "Cimitero di Gottolengo" });
  await expect
    .poll(async () => (await state(page)).routeLength)
    .toBeGreaterThan(1000);
  await page.locator("#travel").click();
  await expect(page.locator("#map-dialog")).toBeHidden();
  await expect.poll(async () => (await state(page)).paused).toBe(false);
  expect(gap((await state(page)).position, [-1795, -3013.1])).toBeLessThan(2);
  expect((await state(page)).clearOfBuildings).toBe(true);
  await page.evaluate(() =>
    (window as unknown as { __gambaraDev: Dev }).__gambaraDev.look(1.394, 0.05),
  );
  await page.waitForTimeout(300);
  await page.screenshot({ path: "test-results/gottolengo-cemetery-gate.png" });
  await hold(page, "w", 4500);
  expect((await state(page)).position[0]).toBeGreaterThan(-1785);
  expect((await state(page)).clearOfBuildings).toBe(true);
  await page.screenshot({ path: "test-results/gottolengo-cemetery-court.png" });
  expect(errors).toEqual([]);
});

test("Fiesse cemetery and Gottolengo supermarkets, memorial and parish can be visited", async ({
  page,
}) => {
  const errors = await start(page);
  for (const name of [
    "Cimitero di Fiesse",
    "IN's Mercato di Gottolengo",
    "Coop di Gottolengo",
    "Monumento ai Caduti di Gottolengo",
    "Chiesa dei Santi Pietro e Paolo, Gottolengo",
  ]) {
    await page.keyboard.press("m");
    await expect(page.locator("#map-dialog")).toBeVisible();
    await page.selectOption("#destinations", { label: name });
    await expect
      .poll(async () => (await state(page)).routeLength)
      .toBeGreaterThan(30);
    await page.locator("#travel").click();
    await expect(page.locator("#map-dialog")).toBeHidden();
    await expect.poll(async () => (await state(page)).paused).toBe(false);
    expect((await state(page)).clearOfBuildings).toBe(true);
  }
  const look = (heading: number, pitch: number) =>
    page.evaluate(
      ([h, p]) =>
        (window as unknown as { __gambaraDev: Dev }).__gambaraDev.look(h, p),
      [heading, pitch],
    );
  await expect(page.locator("#toast")).not.toHaveClass(/visible/);
  await place(page, [2972, 2841], Math.PI / 2);
  await look(Math.PI / 2, 0.1);
  await page.waitForTimeout(300);
  await page.screenshot({ path: "test-results/fiesse-cemetery.png" });
  await place(page, [2978, 2841], Math.atan2(13.3, 2.4));
  await hold(page, "w", 4000);
  expect((await state(page)).position[0]).toBeGreaterThan(2988);
  expect((await state(page)).clearOfBuildings).toBe(true);
  await place(page, [2991, 2843.4], 2.12);
  await look(2.12, 0.1);
  await page.waitForTimeout(300);
  await page.screenshot({ path: "test-results/fiesse-cemetery-court.png" });
  const fronts = await page.evaluate(
    () => (window as unknown as { __gambaraDev: Dev }).__gambaraDev.fronts,
  );
  for (const [name, file] of [
    ["IN's Mercato di Gottolengo", "ins"],
    ["Coop di Gottolengo", "coop"],
  ]) {
    const f = fronts.find((f) => f.place.name === name)!;
    expect(f).toBeTruthy();
    const L = gap(f.a, f.b),
      out: Point = [(f.b[1] - f.a[1]) / L, -(f.b[0] - f.a[0]) / L];
    const h = Math.atan2(-out[0], -out[1]);
    await place(page, [f.p[0] + out[0] * 12, f.p[1] + out[1] * 12], h);
    await look(h, 0.12);
    expect((await state(page)).clearOfBuildings).toBe(true);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `test-results/gottolengo-${file}.png` });
  }
  for (const [p, h, pitch, file] of [
    [[-2005, -3902], Math.PI, -0.3, "memorial"],
    [[-1864, -3858], Math.PI / 2, -0.3, "church"],
  ] as [Point, number, number, string][]) {
    await place(page, p, h);
    await look(h, pitch);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `test-results/gottolengo-${file}.png` });
  }
  expect(errors).toEqual([]);
});

test("Asola shops, fruit displays and Mangeri parking can be visited", async ({
  page,
}) => {
  const errors = await start(page);
  const fronts = await page.evaluate(
    () => (window as unknown as { __gambaraDev: Dev }).__gambaraDev.fronts,
  );
  for (const [name, file] of [
    ["Italmark", "italmark"],
    ["Dion", "dion"],
    ["Pakminimarket Ortofrutta", "fruit"],
  ] as const) {
    const front = fronts.find((f) => f.place.name === name)!;
    expect(front).toBeTruthy();
    const length = gap(front.a, front.b);
    const out: Point = [
      (front.b[1] - front.a[1]) / length,
      -(front.b[0] - front.a[0]) / length,
    ];
    const heading = Math.atan2(-out[0], -out[1]);
    await place(
      page,
      [front.p[0] + out[0] * 6, front.p[1] + out[1] * 6],
      heading,
    );
    await page.waitForTimeout(300);
    await page.screenshot({ path: `test-results/${file}-front.png` });
    await place(page, [front.p[0] + out[0], front.p[1] + out[1]], heading);
    expect((await state(page)).clearOfBuildings).toBe(true);
    expect((await state(page)).insideBoundary).toBe(true);
  }
  await place(page, [9175, 3717.5], Math.PI);
  await page.waitForTimeout(300);
  const parked = await page.evaluate(
    () =>
      (
        window as unknown as { __gambaraDev: Dev }
      ).__gambaraDev.traffic.vehicles.filter(
        (v) =>
          v.position[0] > 9150 &&
          v.position[0] < 9205 &&
          v.position[1] > 3708 &&
          v.position[1] < 3742,
      ).length,
  );
  expect(parked).toBeGreaterThan(5);
  const before = (await state(page)).position;
  await hold(page, "d", 500);
  expect(gap((await state(page)).position, before)).toBeGreaterThan(0.5);
  await page.screenshot({ path: "test-results/mangeri-parking.png" });
  expect(errors).toEqual([]);
});

test("Torre Mangeri, the bridge hut and roadside fixtures are present", async ({
  page,
}) => {
  const errors = await start(page);
  await place(page, [9317, 3466], 0);
  await page.keyboard.press("m");
  await page.selectOption("#destinations", { label: "Torre Mangeri" });
  expect((await state(page)).routeLength).toBeGreaterThan(3000);
  await page.locator("#travel").click();
  await expect(page.locator("#map-dialog")).toBeHidden();
  const arrived = await state(page);
  expect(gap(arrived.position, [9290, 184])).toBeLessThan(30);
  expect(arrived.insideBoundary && arrived.clearOfBuildings).toBe(true);
  await place(page, [9291, 197], Math.PI);
  await page.evaluate(() =>
    (window as unknown as { __gambaraDev: Dev }).__gambaraDev.look(
      Math.PI,
      -0.14,
    ),
  );
  await page.waitForTimeout(300);
  await page.screenshot({ path: "test-results/torre-mangeri.png" });
  await place(page, [1772, 2594], -0.99);
  await page.evaluate(() =>
    (window as unknown as { __gambaraDev: Dev }).__gambaraDev.look(-0.99, 0.12),
  );
  await page.waitForTimeout(300);
  await page.screenshot({ path: "test-results/fiesse-bridge-hut.png" });
  const fixtures = await page.evaluate(
    () => (window as unknown as { __gambaraDev: Dev }).__gambaraDev.roadside,
  );
  for (const kind of ["camera", "stop", "give_way"]) {
    const fixture = fixtures.find((f) => f.kind === kind)!;
    expect(fixture).toBeTruthy();
    await place(
      page,
      [
        fixture.point[0] +
          Math.sin(fixture.heading) * 7 +
          Math.cos(fixture.heading) * 2.7,
        fixture.point[1] +
          Math.cos(fixture.heading) * 7 -
          Math.sin(fixture.heading) * 2.7,
      ],
      fixture.heading + Math.PI,
    );
    await page.evaluate(
      (heading) =>
        (window as unknown as { __gambaraDev: Dev }).__gambaraDev.look(
          heading,
          0.12,
        ),
      fixture.heading + Math.PI,
    );
    await page.waitForTimeout(300);
    await page.screenshot({ path: `test-results/roadside-${kind}.png` });
  }
  expect(errors).toEqual([]);
});

test("the cannon can be driven off and fired, with consequences", async ({
  page,
}) => {
  const errors = await start(page);
  await place(page, [230.6, 363.6], 1.6);
  await expect(page.locator("#hint")).toContainText("Cannone");
  await page.keyboard.press("f");
  await hold(page, "w", 2500);
  const { position } = await state(page);
  expect(gap(position, [232.7, 364.7])).toBeGreaterThan(8);
  await place(page, [243, 352], 2.2);
  for (let shot = 1; shot <= 4; shot++) {
    await page.keyboard.press("Space");
    await expect.poll(async () => (await state(page)).shots.landed).toBe(shot);
    await page.waitForTimeout(900);
  }
  const after = await state(page);
  expect(after.holes).toBeGreaterThan(0);
  expect(after.wanted).toBeGreaterThan(0);
  await expect(page.locator("#wanted")).toHaveText(/★/);
  expect(errors).toEqual([]);
});

test("the cannon of Piazza Roma in Isorella can be driven off too", async ({
  page,
}) => {
  const errors = await start(page);
  await place(page, [2247.6, -5986.2], Math.PI);
  await expect(page.locator("#hint")).toContainText("Cannone");
  await page.keyboard.press("f");
  await hold(page, "w", 2500);
  const { position } = await state(page);
  expect(gap(position, [2247.6, -5988.6])).toBeGreaterThan(8);
  await page.keyboard.press("Space");
  await expect.poll(async () => (await state(page)).shots.landed).toBe(1);
  expect(errors).toEqual([]);
});

test.describe("mobile", () => {
  test.use({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  });
  test("thumbs walk with the stick, look around and drive", async ({
    page,
  }) => {
    const errors = await start(page);
    const session = await page.context().newCDPSession(page);
    const touch = (
      type: "touchStart" | "touchMove" | "touchEnd",
      ...points: Point[]
    ) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      });
    const middle = async (selector: string): Promise<Point> => {
      const box = (await page.locator(selector).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(844);
      expect(box.y + box.height).toBeLessThanOrEqual(390);
      return [box.x + box.width / 2, box.y + box.height / 2];
    };
    await expect(page.locator("#simple")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const before = await state(page);
    const [x, y] = await middle("#stick");
    await touch("touchStart", [x, y], [420, 150]);
    await touch("touchMove", [x, y - 45], [520, 150]);
    await expect
      .poll(async () => (await state(page)).distance)
      .toBeGreaterThan(before.distance + 1);
    expect((await state(page)).camYaw).not.toBeCloseTo(before.camYaw, 1);
    await touch("touchEnd");
    await expect.poll(async () => (await state(page)).speed).toBeLessThan(0.1);

    const { mine } = await state(page);
    await place(
      page,
      [
        mine.position[0] - Math.cos(mine.heading) * 1.3,
        mine.position[1] + Math.sin(mine.heading) * 1.3,
      ],
      mine.heading,
    );
    await touch("touchStart", await middle('[data-press="KeyF"]'));
    await touch("touchEnd");
    await expect.poll(async () => (await state(page)).vehicle).not.toBeNull();
    const road = await page.evaluate(() =>
      (window as unknown as { __gambaraDev: Dev }).__gambaraDev.lane([500, 60]),
    );
    await place(page, road.point, road.heading);
    // Both thumbs at once: accelerating and steering.
    await touch(
      "touchStart",
      await middle('[data-hold="KeyW"]'),
      await middle('[data-hold="KeyA"]'),
    );
    await expect.poll(async () => (await state(page)).speed).toBeGreaterThan(2);
    await touch("touchEnd");
    expect(
      Math.abs((await state(page)).heading - road.heading),
    ).toBeGreaterThan(0.05);
    expect(errors).toEqual([]);
  });
});

test("the river can be swum, for as long as the breath lasts", async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors = await start(page);
  await place(page, [829, -181], -2.09);
  await page.keyboard.down("KeyW");
  await expect.poll(async () => (await state(page)).swimming).toBe(true);
  await page.waitForTimeout(700);
  await page.keyboard.up("KeyW");
  await expect(page.locator("#hint")).toContainText("Fiato");
  await expect
    .poll(async () => (await state(page)).swimming, { timeout: 30000 })
    .toBe(false);
  await expect(page.locator("#toast")).toContainText("annegato");
  const after = await state(page);
  expect(after.breath).toBeGreaterThan(14);
  expect(gap(after.position, [829, -181])).toBeLessThan(40);
  expect(errors).toEqual([]);
});

test("missing local data shows an actionable error", async ({ page }) => {
  await page.route("**/data/world.json", (route) =>
    route.fulfill({ status: 503, body: "Unavailable" }),
  );
  await page.goto("/");
  await expect(page.locator("#loading-text")).toContainText("npm run data");
  await expect(page.locator("#loading h2")).toHaveText(
    "Il paese non si è caricato.",
  );
});

test("the sign of a bus stop says when the next bus comes", async ({
  page,
}) => {
  const errors = await start(page);
  const hint = page.locator("#hint");
  await place(page, [573.5, 9.5], 0);
  await expect(hint).toContainText(/Bus per (Mantova|Brescia) · tra circa \d+/);
  await place(page, [500, 60], 0);
  await expect(hint).not.toContainText("Bus");
  expect(errors).toEqual([]);
});

test("in by the post office of one town, out by that of the other", async ({
  page,
}) => {
  const errors = await start(page);
  const hint = page.locator("#hint");
  const dialog = page.getByRole("dialog", { name: "Poste di" });
  await place(page, [555, 26.8], 0);
  await expect(hint).toContainText("Entra: Poste Italiane");
  await page.keyboard.press("f");
  await expect(dialog).toBeVisible();
  expect((await state(page)).paused).toBe(true);
  await page.screenshot({ path: "test-results/post.png" });
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect
    .poll(async () => gap((await state(page)).position, [2286.5, 2584]))
    .toBeLessThan(3);
  await expect.poll(async () => (await state(page)).paused).toBe(false);
  await expect(hint).toContainText("Entra: Poste Italiane");
  await page.keyboard.press("f");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(gap((await state(page)).position, [2286.5, 2584])).toBeLessThan(3);
  await expect.poll(async () => (await state(page)).paused).toBe(false);
  await page.keyboard.press("f");
  await dialog.getByRole("button", { name: "Gambara" }).click();
  await expect
    .poll(async () => gap((await state(page)).position, [555.2, 28.2]))
    .toBeLessThan(3);
  await expect.poll(async () => (await state(page)).paused).toBe(false);
  expect(errors).toEqual([]);
});

test("all seven post offices have visible fronts and working return journeys", async ({
  page,
}) => {
  const errors = await start(page);
  const offices = await page.evaluate(
    () => (window as unknown as { __gambaraDev: Dev }).__gambaraDev.offices,
  );
  expect(offices.map((o) => o.town)).toEqual([
    "Gambara",
    "Fiesse",
    "Asola",
    "Gottolengo",
    "Remedello",
    "Isorella",
    "Ghedi",
  ]);
  const dialog = page.locator("#post");
  for (const office of offices) {
    const front: Point = [
      office.door[0] + Math.sin(office.heading) * 6,
      office.door[1] + Math.cos(office.heading) * 6,
    ];
    await place(page, front, office.heading + Math.PI);
    await page.waitForTimeout(300);
    await page.screenshot({
      path: `test-results/post-front-${office.town}.png`,
    });
    await place(page, office.step, office.heading + Math.PI);
    await expect(page.locator("#hint")).toContainText("Entra: Poste Italiane");
    await page.keyboard.press("f");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button")).toHaveCount(7);
    await expect(dialog).toHaveAccessibleName(`Poste di ${office.town}`);
    const next = offices[(offices.indexOf(office) + 1) % offices.length];
    await dialog.getByRole("button", { name: next.town, exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect
      .poll(async () => gap((await state(page)).position, next.step))
      .toBeLessThan(0.5);
    await expect.poll(async () => (await state(page)).paused).toBe(false);
    expect((await state(page)).clearOfBuildings).toBe(true);
  }
  expect(errors).toEqual([]);
});

test("the train can be viewed from a seat and from outside", async ({
  page,
}) => {
  const errors = await start(page);
  await page.evaluate(() => {
    const d = (window as unknown as { __gambaraDev: Dev }).__gambaraDev;
    const r = d.railway;
    r.timetable = [];
    for (let i = 0; i < 6000; i++) {
      r.update(0.05, [8542, 3888], () => false);
      if (r.run && r.speed === 0) break;
    }
    if (!r.run || r.speed !== 0) throw new Error("Train did not stop");
    r.run.wait = 3600;
    d.place(r.doors()[0], r.heading);
  });
  await expect(page.locator("#hint")).toContainText("Sali: Treno");
  await page.keyboard.press("f");
  await expect.poll(async () => (await state(page)).aboard).toBe(true);
  expect((await state(page)).seated).toBe(true);
  await page.screenshot({ path: "test-results/train-interior.png" });
  await page.evaluate(() => {
    const d = (window as unknown as { __gambaraDev: Dev }).__gambaraDev;
    d.look(d.railway.heading, -0.9);
  });
  await page.waitForTimeout(100);
  await page.screenshot({ path: "test-results/train-ceiling.png" });
  await page.keyboard.press("v");
  expect((await state(page)).seated).toBe(false);
  await page.keyboard.press("v");
  expect((await state(page)).seated).toBe(true);
  await page.keyboard.press("f");
  await expect.poll(async () => (await state(page)).aboard).toBe(false);
  expect((await state(page)).clearOfBuildings).toBe(true);
  expect(errors).toEqual([]);
});

test("a real crash into a fuel pump causes an explosion and vehicle damage", async ({
  page,
}) => {
  const errors = await start(page);
  await enterCar(page);
  await page.evaluate(() => {
    const d = (window as unknown as { __gambaraDev: Dev }).__gambaraDev;
    const pump = d.fuel.pumps.find(
      ({ point: [x, z] }) => x > -250 && x < -180 && z > -320 && z < -250,
    )!;
    const heading = Math.atan2(0.6, -0.8) + Math.PI;
    const point: Point = [
      pump.point[0] - Math.sin(heading) * 4,
      pump.point[1] - Math.cos(heading) * 4,
    ];
    d.place(point, heading);
    const vehicle = d.traffic.vehicles.find(
      (v) =>
        Math.hypot(v.position[0] - point[0], v.position[1] - point[1]) < 0.1,
    )!;
    vehicle.motion.speed = 15;
  });
  await page.keyboard.down("w");
  await expect
    .poll(() =>
      page.evaluate(() =>
        (
          window as unknown as { __gambaraDev: Dev }
        ).__gambaraDev.fuel.pumps.some((p) => p.spent),
      ),
    )
    .toBe(true);
  await page.keyboard.up("w");
  expect((await state(page)).damage).toBeGreaterThan(0.3);
  await page.screenshot({ path: "test-results/fuel-explosion.png" });
  expect(errors).toEqual([]);
});

test("the natural mode follows the weather, and does without it", async ({
  page,
}) => {
  let asked = 0;
  await page.route("https://api.open-meteo.com/**", (route) => {
    asked++;
    return route.fulfill({
      json: {
        current: {
          temperature_2m: 6.4,
          weather_code: 63,
          cloud_cover: 100,
          visibility: 9000,
          wind_speed_10m: 4,
          wind_direction_10m: 90,
        },
      },
    });
  });
  const errors = await start(page, "/?data=2026-12-27T22:15");
  const weather = page.locator("#weather");
  await expect(weather).toBeEmpty();
  expect(asked).toBe(0);
  await page.keyboard.press("Escape");
  await page.locator("#night").click();
  await page.locator("#natural").click();
  await expect(page.locator("#natural")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#night")).toHaveAttribute("aria-pressed", "false");
  await page.locator("#play").click();
  await expect(weather).toHaveText(/^\d\d:\d\d · 6° · Pioggia$/);
  expect(asked).toBe(1);
  await expect.poll(async () => (await state(page)).paused).toBe(false);
  await page.keyboard.press("Escape");
  await page.locator("#fog").click();
  expect(await state(page)).toMatchObject({ real: false, fog: true });
  await expect(weather).toBeEmpty();
  expect(errors).toEqual([]);

  await page.route("https://api.open-meteo.com/**", (route) => route.abort());
  await start(page);
  await page.keyboard.press("Escape");
  await page.locator("#natural").click();
  await page.locator("#play").click();
  await expect(page.locator("#toast")).toContainText("Meteo non disponibile");
  await expect(weather).toHaveText(/^\d\d:\d\d$/);
});
