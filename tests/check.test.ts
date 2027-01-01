import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { checkTown, digest, unlooked } from "../scripts/town-checks";
import { addDitches } from "../src/ditches";
import { TRACK } from "../src/earthworks";
import type { Point } from "../src/geo";
import { Navigation } from "../src/navigation";
import { loadTerrain } from "../src/terrain";
import { TOWN_CODE } from "../src/town-code";
import { fileOf, TOWN_LIST } from "../src/town-list";
import { assemble } from "../src/towns";
import type { Feature } from "../src/types";

const read = (path: string) =>
  JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const data = assemble(
  TOWN_LIST.map((t) => read(`public/data/${fileOf(t.id)}.json`)),
  read("public/data/scenery.json"),
);
addDitches(data, read("public/data/ditches.json"));
loadTerrain(data.terrain);

test("no town has defects that nobody has looked at", () => {
  const reviewed = read("scripts/town-reviewed.json");
  const nav = new Navigation(data);
  for (const { id } of TOWN_LIST)
    assert.deepEqual(
      checkTown(data, nav, id, [], read("scripts/town-seen.json"))
        .filter((f) => f.error && !reviewed[id]?.[`${f.check}:${f.id}`])
        .map((f) => `${f.check}:${f.id} ${f.text}`),
      [],
      `npm run town:check -- ${id}`,
    );
});

test("the check of a town finds what usually goes wrong", () => {
  const { features, places } = data;
  const square = (x: number, z: number, r: number): Point[] => [
    [x - r, z - r],
    [x + r, z - r],
    [x + r, z + r],
    [x - r, z + r],
    [x - r, z - r],
  ];
  const street = features.find(
    (f) =>
      f.id.startsWith("re-") &&
      f.kind === "road" &&
      f.tags.highway === "residential" &&
      f.lines![0].length > 2,
  )!;
  const [x, z] = street.lines![0][1];
  const rail = TRACK.filter(([rx, rz]) => rx > 6600 && rz > -2500 && rz < -800);
  const [tx, tz] = rail[rail.length >> 1];
  const patches = features.filter((f) => f.id.startsWith("road-gap-"));
  assert.ok(patches.length);
  const added: Feature[] = [
    {
      id: "re-shed",
      kind: "building",
      tags: { building: "house", height: "20" },
      polygons: [[square(x, z, 3)]],
    },
    {
      id: "re-fence",
      kind: "wall",
      tags: {},
      lines: [
        [
          [tx - 8, tz],
          [tx + 8, tz],
        ],
      ],
    },
  ];
  const { handmade } = TOWN_CODE.remedello;
  handmade!["re-gone"] = { wall: "#ffffff" };
  try {
    const broken = {
      ...data,
      features: [...features.filter((f) => !patches.includes(f)), ...added],
      places: [
        ...places.filter((p) => p.name !== "IP di Remedello"),
        places.find((p) => p.name === "Municipio di Remedello")!,
      ],
    };
    const found = checkTown(broken, new Navigation(broken), "remedello");
    const ids = (check: string, error = true) =>
      found
        .filter((f) => f.check === check && f.error === error)
        .map((f) => f.id);
    assert.ok(ids("blocked").includes(street.id), "a house in the street");
    assert.deepEqual(ids("rails"), ["re-fence"]);
    assert.deepEqual(ids("handmade"), ["re-gone"]);
    assert.ok(ids("grass").length > 3, "streets without asphalt");
    assert.ok(ids("tall", false).includes("re-shed"));
    assert.ok(ids("service", false).includes("fuel"), "no fuel station left");
    assert.ok(!ids("service", false).includes("pharmacy"));
    assert.ok(ids("name").length, "two places with one name");
  } finally {
    delete handmade!["re-gone"];
  }
});

test("a building made by hand in a new town has to have been looked at", () => {
  const text = "two storeys, orange walls, five windows in a row, green band";
  const unseen = (saw?: string, other = "", differs = "DEF: nothing") =>
    unlooked(
      "new",
      ["n-1"],
      saw === undefined
        ? {}
        : {
            new: {
              "n-9": {
                parts: ["n-9"],
                saw: other,
                code: digest("n-9", "XYZ"),
              },
              "n-0": {
                parts: ["n-0", "n-1"],
                saw,
                code: digest("n-0", "ABC"),
                again: { saw: differs, code: digest("n-0", "DEF") },
              },
            },
          },
    ).length;
  assert.ok(unseen());
  assert.ok(unseen(text));
  assert.ok(unseen(`ABD: ${text}`), "a code that was not on the picture");
  assert.ok(unseen(`ABC: ${text}`, `XYZ: ${text}`), "the same note twice");
  assert.ok(unseen(`ABC: ${text}`, "", ""), "not looked at once modelled");
  assert.equal(unseen(`ABC: ${text}`), 0);
});
