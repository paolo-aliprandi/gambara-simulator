// The same views in the game, with frame rate, draw calls and triangles.
// node .github/skills/add-town/scripts/shoot.mjs <folder> name,x,z,heading[,up,reach,target] …
// The camera is `up` metres above ground, looking `reach` metres ahead at
// `target` metres of height. Heading as in Street View. Wants the dev server.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const [folder, ...views] = process.argv.slice(2);
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--use-angle=metal", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on("pageerror", (e) => console.log("ERROR", e.message));
await page.route("**/src/main.ts*", async (route) => {
  const response = await route.fetch();
  const body = (await response.text()).replace(
    "camera.lookAt(pivot);",
    `camera.lookAt(pivot);
    if (window.__fly) {
      const [from, to] = window.__fly, ground = elevation(position);
      avatar.group.visible = false;
      camera.position.set(from[0], from[1] + ground, from[2]);
      camera.lookAt(to[0], to[1] + ground, to[2]);
    }`,
  );
  await route.fulfill({ response, body });
});
const began = Date.now();
await page.goto(process.env.URL ?? "http://127.0.0.1:5173/");
await page.locator("#loading").waitFor({ state: "hidden", timeout: 90_000 });
console.log("loaded in", Date.now() - began, "ms");
await page.click("#play");
for (const view of views) {
  const [name, ...rest] = view.split(",");
  const [x, z, heading, up = 4, reach = 25, target = 5] = rest.map(Number);
  // In the game 0 is south and 90° east.
  const h = Math.PI - (heading * Math.PI) / 180;
  await page.evaluate(
    ([x, z, h, up, reach, target]) => {
      window.__gambaraDev.place([x, z], h);
      window.__gambaraDev.look(h, -0.05);
      window.__fly = [
        [x, up, z],
        [x + Math.sin(h) * reach, target, z + Math.cos(h) * reach],
      ];
    },
    [x, z, h, up, reach, target],
  );
  await page.waitForTimeout(1500);
  const stats = () =>
    page.evaluate(() => {
      const { frames, calls, triangles } = window.__gambara;
      return { frames, calls, triangles, at: performance.now() };
    });
  const a = await stats();
  await page.waitForTimeout(1000);
  const b = await stats();
  const path = resolve(folder, `${name}.png`);
  await page.screenshot({ path });
  const fps = ((b.frames - a.frames) * 1000) / (b.at - a.at);
  console.log(path, fps.toFixed(0), "fps", b.calls, "calls", b.triangles);
}
await browser.close();
console.log("Now open each image and look at it.");
