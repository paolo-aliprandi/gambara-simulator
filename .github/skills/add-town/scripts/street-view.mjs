// Street View of a place, to look at only: never publish or commit the images.
// npx tsx .github/skills/add-town/scripts/street-view.mjs <folder> name,x,z,heading[,pitch,fov] …
// x and z in metres as in the game (north is -z); heading 0 north, 90 east.
// Wants the dev server running: the embedded map needs a page around it.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { ORIGIN, project } from "../../../../src/geo.ts";

const [folder, ...views] = process.argv.slice(2);
await mkdir(folder, { recursive: true });
const [east, north] = project(ORIGIN[0] + 1, ORIGIN[1] + 1);
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--use-angle=metal"],
});
const page = await browser.newPage({
  viewport: { width: 1200, height: 800 },
  locale: "it-IT",
});
for (const view of views) {
  const [name, x, z, heading = 0, pitch = 5, fov = 90] = view.split(",");
  const lat = ORIGIN[1] + z / north,
    lon = ORIGIN[0] + x / east;
  await page.goto(process.env.URL ?? "http://127.0.0.1:5173/README.md");
  await page.setContent(
    `<body style="margin:0"><iframe width=1200 height=800 style="border:0" src="https://www.google.com/maps/embed?origin=mfe&pb=!6m7!1m6!2m2!1d${lat}!2d${lon}!3f${heading}!4f${pitch}!5f${fov / 90}"></iframe>`,
  );
  await page.waitForTimeout(7000);
  const path = resolve(folder, `${name}.png`);
  await page.screenshot({ path });
  console.log(path);
}
await browser.close();
console.log("Now open each image and look at it.");
