import { readFile, writeFile } from "node:fs/promises";
import { assemble } from "../src/towns";
import { Navigation } from "../src/navigation";
import { nearestOnLine, type Point } from "../src/geo";
import { roadsideDitches } from "./roadside";
import { canalsOf, lengthOf, links, streams, Waters } from "./waters";

// Takes too long to be done every time the game starts.
const target = new URL("../public/data/", import.meta.url);
const load = async (name: string) =>
  JSON.parse(await readFile(new URL(name, target), "utf8"));
const data = assemble(
  await load("world.json"),
  await load("fiesse.json"),
  await load("asola.json"),
  await load("gottolengo.json"),
  await load("remedello.json"),
  await load("scenery.json"),
);
const nav = new Navigation(data);
const rails = data.features
  .filter((f) => f.kind === "railway")
  .flatMap((f) => f.lines ?? []);
const joints = links(canalsOf(data), nav, (p) =>
  Math.min(Infinity, ...rails.map((line) => nearestOnLine(p, line).distance)),
);
const waters = new Waters([...canalsOf(data), ...joints.map((ring) => [ring])]);
const surveyed = streams(data, waters);
const roadside = roadsideDitches(data, nav, waters);
const round = (line: Point[]) =>
  line.map((p) => p.map((v) => Math.round(v * 10) / 10) as Point);
await writeFile(
  new URL("ditches.json", target),
  JSON.stringify({
    links: joints.map((ring) =>
      ring.map((p) => p.map((v) => Math.round(v * 100) / 100)),
    ),
    streams: surveyed.map((s) => ({ ...s, lines: s.lines.map(round) })),
    roadside: roadside.map(round),
  }),
);
const km = (lines: Point[][]) =>
  (lines.reduce((s, line) => s + lengthOf(line), 0) / 1000).toFixed(0);
console.log(
  `${joints.length} raccordi, ${km(surveyed.flatMap((s) => s.lines))} km di fossi rilevati, ${roadside.length} fossi (${km(roadside)} km) lungo i campi`,
);
