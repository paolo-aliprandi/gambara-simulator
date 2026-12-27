import { readFile, writeFile } from "node:fs/promises";
import { Navigation } from "../src/navigation";
import { withPlaces } from "../src/places";
import { retouch } from "../src/services";
import type { WorldData } from "../src/types";
import { roadsideDitches } from "./roadside";

// Takes too long to be done every time the game starts.
const target = new URL("../public/data/", import.meta.url);
const data: WorldData = JSON.parse(
  await readFile(new URL("world.json", target), "utf8"),
);
data.places = withPlaces(data.places);
retouch(data);
const lines = roadsideDitches(data, new Navigation(data));
await writeFile(new URL("ditches.json", target), JSON.stringify(lines));
console.log(`${lines.length} fossi lungo i campi`);
