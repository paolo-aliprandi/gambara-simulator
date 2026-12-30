// Starts a town: npm run town:new -- <name of the municipality, or its OSM relation>
import { spawnSync } from "node:child_process";
import { access, readFile, writeFile } from "node:fs/promises";
import { TOWN_LIST } from "../src/town-list";

const asked = process.argv.slice(2).join(" ").trim();
if (!asked) throw new Error("Which town? npm run town:new -- Isorella");
const root = new URL("../", import.meta.url);
const file = (path: string) => new URL(path, root);

type Element = {
  type: string;
  id: number;
  lat: number;
  lon: number;
  tags?: Record<string, string>;
};
const download = async (url: string) => {
  const response = await fetch(url, {
    headers: { "User-Agent": "GambaraSimulator/0.1 (local prototype)" },
  });
  if (!response.ok) throw new Error(`OSM ${response.status}: ${url}`);
  return response.json();
};
const candidates: number[] = /^\d+$/.test(asked)
  ? [Number(asked)]
  : (
      await download(
        `https://nominatim.openstreetmap.org/search?${new URLSearchParams({ city: asked, country: "Italia", format: "json", limit: "20" })}`,
      )
    )
      .filter((r: { osm_type: string }) => r.osm_type === "relation")
      .map((r: { osm_id: number }) => r.osm_id);
if (!candidates.length)
  throw new Error(`OpenStreetMap has no municipality called ${asked}`);

/** Towns of the map with border nodes in common. */
async function neighbours(elements: Element[]) {
  const own = new Set(
    elements.filter((e) => e.type === "node").map((e) => e.id),
  );
  const touched: string[] = [];
  for (const t of TOWN_LIST) {
    const suffix = t.id === "gambara" ? "" : `-${t.id}`;
    for (const folder of ["public/data", "data"]) {
      const raw = await readFile(
        file(`${folder}/boundary${suffix}.osm.json`),
        "utf8",
      ).catch(() => null);
      if (!raw) continue;
      const near: Element[] = JSON.parse(raw).elements;
      if (near.some((e) => e.type === "node" && own.has(e.id)))
        touched.push(t.name);
      break;
    }
  }
  return touched;
}

// Names repeat across Italy: the right town is the one that touches the map.
const refused: string[] = [];
let relation = 0,
  name = "",
  elements: Element[] = [],
  touched: string[] = [];
for (const candidate of candidates) {
  if (TOWN_LIST.some((t) => t.relation === candidate))
    throw new Error("This town is on the map already");
  const full: Element[] = (
    await download(
      `https://www.openstreetmap.org/api/0.6/relation/${candidate}/full.json`,
    )
  ).elements;
  const tags = full.find(
    (e) => e.type === "relation" && e.id === candidate,
  )?.tags;
  if (tags?.boundary !== "administrative" || tags.admin_level !== "8") {
    refused.push(`${tags?.name ?? candidate} is not a municipality`);
    continue;
  }
  touched = await neighbours(full);
  if (touched.length) {
    [relation, name, elements] = [candidate, tags.name, full];
    break;
  }
  refused.push(
    `${tags.name} (${tags["ref:ISTAT"] ?? "?"}) does not touch the map: the wrong town, or one in between is missing`,
  );
}
if (!relation) throw new Error(refused.join("\n"));

const id = name
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "");
const used = new Set<string>(TOWN_LIST.map((t) => t.prefix));
const letters = id.replace(/[^a-z]/g, "");
const prefix = [...letters.slice(1)]
  .map((c) => `${letters[0]}${c}-`)
  .find((p) => !used.has(p));
if (!prefix) throw new Error("No free prefix");
const points = elements.filter((e) => e.type === "node");
const round = (v: number) => Math.round(v * 1e4) / 1e4;
const margin = 0.002;
const lon = points.map((p) => p.lon),
  lat = points.map((p) => p.lat);
const bbox = [
  Math.min(...lon) - margin,
  Math.min(...lat) - margin,
  Math.max(...lon) + margin,
  Math.max(...lat) + margin,
].map(round);
// OpenStreetMap refuses more than 50 000 nodes at a time.
const parts = (bbox[2] - bbox[0]) * (bbox[3] - bbox[1]) > 0.012 ? 2 : 1;

const pascal = id.replace(/(^|-)(.)/g, (_, _dash, c: string) =>
  c.toUpperCase(),
);
const camel = pascal[0].toLowerCase() + pascal.slice(1);
for (const path of [`src/${id}.ts`, `src/${id}-sites.ts`])
  if (
    await access(file(path)).then(
      () => true,
      () => false,
    )
  )
    throw new Error(`${path} exists already`);

await writeFile(
  file(`src/${id}.ts`),
  `import type { Style } from "./buildings";
import { clearTracks } from "./railway";
import type { WorldData } from "./types";

/** Names on OpenStreetMap that other towns have too, or that say too little. */
const NAMES: Record<string, string> = {};
const TYPES: Record<string, string> = {
  post_office: "post",
  cafe: "bar",
  pub: "bar",
  ice_cream: "bar",
};
/** Places of the map to leave out. */
const DROPPED = new Set<string>();
/** What OpenStreetMap lacks: name, x, z of a point outdoors, type. */
export const PLACES: [string, number, number, string][] = [];
/** Buildings dressed by hand in ${id}-sites.ts. */
export const HANDMADE: Record<string, Style> = {};
/** Eaves, where photographs give another height than the survey. */
const HEIGHTS: Record<string, string> = {};

export function retouch${pascal}(town: WorldData) {
  clearTracks(town);
  for (const f of town.features) f.tags.height = HEIGHTS[f.id] ?? f.tags.height;
  town.places = town.places
    .filter((p) => !DROPPED.has(p.name))
    .map((p) => {
      const name = NAMES[p.name] ?? p.name;
      return { ...p, name, type: TYPES[p.type] ?? p.type };
    });
}
`,
);
await writeFile(
  file(`src/${id}-sites.ts`),
  `import type { Works } from "./town-code";

/**
 * The landmarks: one function each, called from here, as in
 * function church({ data, at }: Works) { const site = new Site(data, at, "id"); … }
 * export function add${pascal}Sites(works: Works) { church(works); }
 * remedello-square.ts and remedello-sites.ts show how to draw them.
 */
export function add${pascal}Sites(_works: Works) {}
`,
);
const replace = async (path: string, changes: [string | RegExp, string][]) => {
  let text = await readFile(file(path), "utf8");
  for (const [from, to] of changes) {
    const next = text.replace(from, () => to);
    if (next === text) throw new Error(`Cannot add the town to ${path}`);
    text = next;
  }
  await writeFile(file(path), text);
};
await replace("src/town-list.ts", [
  [
    "\n] as const satisfies",
    `
  {
    id: ${JSON.stringify(id)},
    name: ${JSON.stringify(name)},
    relation: ${relation},
    bbox: [${bbox.join(", ")}],
    prefix: ${JSON.stringify(prefix)},${parts > 1 ? `\n    parts: ${parts},` : ""}
  },
] as const satisfies`,
  ],
]);
await replace("src/town-code.ts", [
  [
    "import type { Front, Signs }",
    `import * as ${camel} from "./${id}";
import { add${pascal}Sites } from "./${id}-sites";
import type { Front, Signs }`,
  ],
  [
    /\n};\n$/,
    `
  ${JSON.stringify(id)}: {
    places: ${camel}.PLACES,
    retouch: ${camel}.retouch${pascal},
    handmade: ${camel}.HANDMADE,
    add: add${pascal}Sites,
  },
};
`,
  ],
]);
console.log(`${name}: borders ${touched.join(", ")}; ids start with ${prefix}`);

const run = (command: string, ...args: string[]) => {
  console.log(`\n> ${command} ${args.join(" ")}`);
  const { status } = spawnSync(command, args, {
    stdio: "inherit",
    cwd: root,
  });
  return status === 0;
};
const redo = `npx tsx scripts/import-osm.mjs ${id} && npm run scenery && npm run ditches && npm run town:check -- ${id}`;
if (
  !run("npx", "prettier", "--write", "src/town-list.ts", "src/town-code.ts") ||
  !run("npx", "tsx", "scripts/import-osm.mjs", id) ||
  !run("npm", "run", "-s", "scenery") ||
  !run("npm", "run", "-s", "ditches")
) {
  console.log(`\nStopped. The town is listed; once solved:\n  ${redo}`);
  process.exit(1);
}
run("npm", "run", "-s", "town:check", "--", id);
console.log(
  `\n${name} is on the map as plain houses. Now fix or review each line above, then give it its landmarks: .github/skills/add-town/SKILL.md`,
);
