// Shows a place as it is and as the game has it, side by side:
// npm run town:look -- <town> <name of a place | id of a building | x,z>
import { chromium } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createServer } from "vite";
import type { Layers, Wall } from "../src/buildings";
import { nearestOnLine, type Point, pointInPolygon } from "../src/geo";
import { buildingHeight, Navigation } from "../src/navigation";
import { Site } from "../src/site";
import { loadTerrain } from "../src/terrain";
import { fileOf, TOWN_LIST } from "../src/town-list";
import { assemble } from "../src/towns";
import type { Feature } from "../src/types";
import { lookCode, type Seen, TRUSTED } from "./town-checks";

const [id = "", ...words] = process.argv.slice(2);
const asked = words.join(" ").trim();
const ids = TOWN_LIST.map((t) => t.id as string);
const town = TOWN_LIST.find((t) => t.id === id);
if (!town || !asked)
  throw new Error(
    `npm run town:look -- <town> <place, building or x,z>; towns: ${ids.join(", ")}`,
  );
const root = fileURLToPath(new URL("../", import.meta.url));
const read = async (path: string) =>
  JSON.parse(await readFile(join(root, path), "utf8"));
const data = assemble(
  await Promise.all(ids.map((t) => read(`public/data/${fileOf(t)}.json`))),
  await read("public/data/scenery.json"),
);
loadTerrain(data.terrain);
const nav = new Navigation(data);

const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const ringOf = (f: Feature) => f.polygons![0][0];
const buildings = data.features.filter(
  (f) => f.kind === "building" && f.polygons?.length,
);
const away = (p: Point, f: Feature) =>
  pointInPolygon(p, f.polygons![0]) ? 0 : nearestOnLine(p, ringOf(f)).distance;

// What was asked for.
let main = buildings.find((f) => f.id === asked);
let point: Point | undefined;
if (/^-?[\d.]+,\s*-?[\d.]+$/.test(asked))
  point = asked.split(",").map(Number) as Point;
else if (!main) {
  const group = "title" in town ? town.title : town.name;
  const places = data.places.filter((p) =>
    id === "gambara" ? !p.group : p.group === group,
  );
  const wanted = asked.toLowerCase();
  const place =
    places.find((p) => p.name.toLowerCase() === wanted) ??
    places.find((p) => p.name.toLowerCase().includes(wanted));
  if (!place)
    throw new Error(
      `No "${asked}" in ${town.name}. Choose one of these, or give x,z:\n${places.map((p) => `  ${p.name}`).join("\n")}`,
    );
  point = place.point;
  main = buildings
    .filter((f) => f.tags.name && place.name.startsWith(f.tags.name))
    .filter((f) => away(point!, f) < 60)
    .sort((a, b) => away(point!, a) - away(point!, b))[0];
}
main ??= buildings.reduce((a, b) =>
  away(point!, b) < away(point!, a) ? b : a,
);
if (point && away(point, main) > 40)
  throw new Error("No building within 40 m of there");

// A church is surveyed in many pieces, with its bell tower apart.
const church = /church|chapel|campanile/.test(main.tags.building ?? "");
const parts = [main];
for (const part of parts)
  for (const f of buildings)
    if (
      !parts.includes(f) &&
      parts.length < 20 &&
      gap(ringOf(f)[0], ringOf(part)[0]) < 120 &&
      ((main.tags.group && f.tags.group === main.tags.group) ||
        (main.tags.name && f.tags.name === main.tags.name) ||
        (church &&
          f.tags.building === main.tags.building &&
          ringOf(f).some((p) => away(p, part) < 6)))
    )
      parts.push(f);

type Side = {
  wall: Wall;
  part: Feature;
  middle: Point;
  /** Compass direction the wall looks to. */
  faces: number;
  camera: Point;
  distance: number;
  score: number;
};
const roads = data.features
  .filter((f) => f.kind === "road")
  .flatMap((f) => f.lines ?? []);
const compass = (from: Point, to: Point) =>
  (Math.round((Math.atan2(to[0] - from[0], from[1] - to[1]) * 180) / Math.PI) +
    360) %
  360;
const sides: Side[] = [];
for (const part of parts)
  for (const wall of new Site(data, () => ({}) as Layers, part.id).walls()) {
    if (wall.length < 2.5) continue;
    const middle = wall.point(wall.length / 2, 0);
    // Free is a wall that no other building leans on.
    if (nav.heightAt(wall.point(wall.length / 2, 0.8))) continue;
    let best: Pick<Side, "camera" | "distance" | "score"> | undefined;
    for (const out of [8, 14, 22, 32])
      for (const line of roads) {
        const camera = nearestOnLine(
          wall.point(wall.length / 2, out),
          line,
        ).point;
        const distance = gap(camera, middle);
        if (distance < 4 || distance > 45) continue;
        const ahead = wall.point(wall.length / 2, 1);
        const frontal =
          ((ahead[0] - middle[0]) * (camera[0] - middle[0]) +
            (ahead[1] - middle[1]) * (camera[1] - middle[1])) /
          distance;
        if (frontal < 0.4) continue;
        const hidden = [0.2, 0.35, 0.5, 0.65, 0.8, 0.95].some((k) =>
          nav.heightAt([
            middle[0] + (camera[0] - middle[0]) * k,
            middle[1] + (camera[1] - middle[1]) * k,
          ]),
        );
        const score =
          (frontal * Math.min(wall.length, 25)) /
          (6 + Math.abs(distance - 20)) /
          (hidden ? 8 : 1);
        if (!best || score > best.score) best = { camera, distance, score };
      }
    sides.push({
      wall,
      part,
      middle,
      faces: compass(middle, wall.point(wall.length / 2, 1)),
      ...(best ?? { camera: middle, distance: 0, score: 0 }),
    });
  }
sides.sort((a, b) => b.score - a.score);
const turned = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
const shown: Side[] = [];
for (const s of sides)
  if (
    s.score > 0 &&
    shown.length < 3 &&
    shown.every((o) => turned(o.faces, s.faces) > 45)
  )
    shown.push(s);

const folder = join(root, "test-results/look", main.id);
await rm(folder, { recursive: true, force: true });
await mkdir(folder, { recursive: true });
const tools = join(root, ".github/skills/add-town/scripts");
const run = (command: string, args: string[], URL = "") => {
  const { status, stderr } = spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, URL },
  });
  if (status) console.log(`! ${args[0].split("/").at(-1)}: ${stderr.trim()}`);
  return !status;
};
const corners = parts.flatMap(ringOf);
const [xs, zs] = [corners.map((p) => p[0]), corners.map((p) => p[1])];
const [x0, x1, z0, z1] = [
  Math.min(...xs),
  Math.max(...xs),
  Math.min(...zs),
  Math.max(...zs),
];
const half = Math.max(x1 - x0, z1 - z0) / 2 + 12;
run("python3", [
  join(tools, "ortho.py"),
  id,
  join(folder, "ortho.png"),
  `${(x0 + x1) / 2},${(z0 + z1) / 2},${half}`,
]);
if (shown.length) {
  const server = await createServer({
    root,
    logLevel: "error",
    server: { host: "127.0.0.1", port: 5190 },
  });
  await server.listen();
  const url = server.resolvedUrls!.local[0];
  const views = shown.map((s, i) => {
    const height = buildingHeight(s.part);
    const heading = compass(s.camera, s.middle);
    const [x, z] = s.camera.map((v) => v.toFixed(1));
    const pitch = Math.round(
      (Math.atan2(height * 0.3, s.distance) * 180) / Math.PI,
    );
    return {
      real: `${i + 1},${x},${z},${heading},${pitch},100`,
      game: `${i + 1},${x},${z},${heading},2.5,${s.distance.toFixed(1)},${(height / 2).toFixed(1)}`,
    };
  });
  // The servers of vite live in this process: do not block it.
  const { spawn } = await import("node:child_process");
  const both = [
    ["street-view.mjs", "real", `${url}README.md`],
    ["shoot.mjs", "game", url],
  ] as const;
  for (const [script, kind, URL] of both) {
    const child = spawn(
      "npx",
      [
        "tsx",
        join(tools, script),
        join(folder, kind),
        ...views.map((v) => v[kind]),
      ],
      { cwd: root, env: { ...process.env, URL } },
    );
    let errors = "";
    child.stderr.on("data", (d) => (errors += d));
    child.stdout.resume();
    if (await new Promise((done) => child.on("close", done)))
      console.log(`! ${script}: ${errors.trim().slice(0, 600)}`);
  }
  await server.close();
}

// One sheet, with a code that only who opens it can read.
const sheet = join(folder, "sheet.png");
const page = join(folder, "sheet.html");
const letter = (i: number) => String.fromCharCode(65 + i);
await writeFile(
  page,
  `<body style="margin:0;width:1400px;font:bold 22px sans-serif;background:#fff">
<style>img{width:690px;height:460px;object-fit:cover;display:block;background:#ccc}td{padding:0 4px 6px}</style>
<div style="padding:8px;font-size:30px">${main.tags.name ?? main.id} — code ${lookCode(main.id)}</div>
<table cellspacing=0>${shown
    .map(
      (s, i) =>
        `<tr><td>${letter(i)}: the real one, wall of ${s.part.id}<img src="real/${i + 1}.png"><td>${letter(i)}: the game<img src="game/${i + 1}.png">`,
    )
    .join("")}</table>
<div style="padding:4px">From above, with ids</div><img style="width:640px;height:640px" src="ortho.png"></body>`,
);
const browser = await chromium.launch({ channel: "msedge" });
const tab = await browser.newPage({ viewport: { width: 1400, height: 900 } });
await tab.goto(pathToFileURL(page).href);
await tab.screenshot({ path: sheet, fullPage: true });
await browser.close();
await rm(page);

const recorded = !TRUSTED.includes(id);
if (recorded) {
  const seenFile = join(root, "scripts/town-seen.json");
  const seen: Seen = JSON.parse(await readFile(seenFile, "utf8"));
  const entry = (seen[id] ??= {});
  entry[main.id] = {
    parts: parts.map((f) => f.id),
    saw: entry[main.id]?.saw ?? "",
  };
  await writeFile(seenFile, `${JSON.stringify(seen, null, 2)}\n`);
}

const near = (p: Point) => `[${p.map((v) => v.toFixed(1)).join(", ")}]`;
console.log(`\n${main.tags.name ?? main.id}: ${parts.length} building(s)`);
for (const f of parts)
  console.log(
    `  ${f.id}  ${buildingHeight(f).toFixed(1)} m tall  ${f.tags.building ?? ""}`,
  );
console.log("\nIts walls, those towards a street first:");
for (const s of sides.slice(0, 12)) {
  const i = shown.indexOf(s);
  console.log(
    `  new Site(data, at, "${s.part.id}").wall(${near(s.middle)})  ${s.wall.length.toFixed(1)} m long, looks ${s.faces}°${i < 0 ? "" : `, picture ${letter(i)}`}`,
  );
}
if (!shown.length)
  console.log("\nNo street runs past it: only the view from above.");
console.log(`
NOW OPEN THIS IMAGE, before writing any code:
  ${sheet}`);
if (recorded)
  console.log(`Then write in scripts/town-seen.json, "${id}" > "${main.id}" > "saw", the code at
the top of the image and what the real one looks like: storeys, windows, colours,
door, roof. The check refuses buildings made by hand without it.`);
process.exit();
