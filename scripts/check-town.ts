// Looks for the usual defects of a town. npm run town:check -- <id> [--all]
// With --places it lists what is there instead.
import { readFile } from "node:fs/promises";
import { addDitches } from "../src/ditches";
import { Navigation } from "../src/navigation";
import { loadTerrain } from "../src/terrain";
import { fileOf, TOWN_LIST } from "../src/town-list";
import { assemble } from "../src/towns";
import { checkTown, type Finding } from "./town-checks";

const [id = "", ...flags] = process.argv.slice(2);
const ids = TOWN_LIST.map((t) => t.id as string);
if (!ids.includes(id)) throw new Error(`Choose one of: ${ids.join(", ")}`);
const read = async (path: string) =>
  JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), "utf8"));
const data = assemble(
  await Promise.all(ids.map((t) => read(`public/data/${fileOf(t)}.json`))),
  await read("public/data/scenery.json"),
);
addDitches(data, await read("public/data/ditches.json"));
loadTerrain(data.terrain);

if (flags.includes("--places")) {
  const town = TOWN_LIST.find((t) => t.id === id)!;
  const group = "title" in town ? town.title : town.name;
  const own = data.places
    .filter((p) => (id === "gambara" ? !p.group : p.group === group))
    .sort((a, b) => a.type.localeCompare(b.type));
  for (const { type, name, point } of own)
    console.log(`${type}  ${name}  ${point.map(Math.round).join(",")}`);
  process.exit();
}

const suffix = id === "gambara" ? "" : `-${id}`;
let mapped = [];
for (const folder of ["public/data", "data"])
  try {
    mapped = (await read(`${folder}/map${suffix}.osm.json`)).elements;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
if (!mapped.length)
  console.log("! No OSM extract here: missing places cannot be looked for.\n");

const reviewed: Record<string, Record<string, string>> = await read(
  "scripts/town-reviewed.json",
);
const accepted = { ...reviewed[id] };
const found = checkTown(
  data,
  new Navigation(data),
  id,
  mapped,
  await read("scripts/town-seen.json"),
);
const open: Finding[] = [];
const used = new Set<string>();
for (const f of found) {
  const key = `${f.check}:${f.id}`;
  if (accepted[key]) used.add(key);
  else open.push(f);
}
const LIMIT = flags.includes("--all") ? Infinity : 25;
for (const [title, error] of [
  ["To fix", true],
  ["To look at", false],
] as const) {
  const list = open.filter((f) => f.error === error);
  console.log(`${title}: ${list.length}`);
  for (const f of list.slice(0, LIMIT))
    console.log(`  ${f.check}:${f.id}  [${f.at ?? "-"}]  ${f.text}`);
  if (list.length > LIMIT)
    console.log(`  … ${list.length - LIMIT} more, with --all`);
}
console.log(`Already reviewed: ${used.size}`);
// Only with the extract at hand is it known that a missing place was added.
const stale = Object.keys(accepted).filter(
  (key) => !used.has(key) && (mapped.length || !key.startsWith("missing:")),
);
if (stale.length) console.log(`Reviewed but gone: ${stale.join(", ")}`);
if (!open.length)
  console.log(
    "This says nothing of how it looks: run town:look on each landmark (add-town skill, step 3).",
  );
process.exitCode = open.length || stale.length ? 1 : 0;
