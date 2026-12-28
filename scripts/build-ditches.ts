import { readFile, writeFile } from "node:fs/promises";
import { assemble } from "../src/towns";
import { Navigation } from "../src/navigation";
import { roadsideDitches } from "./roadside";

// Takes too long to be done every time the game starts.
const target = new URL("../public/data/", import.meta.url);
const load = async (name: string) =>
  JSON.parse(await readFile(new URL(name, target), "utf8"));
const data = assemble(
  await load("world.json"),
  await load("fiesse.json"),
  await load("asola.json"),
);
const lines = roadsideDitches(data, new Navigation(data));
await writeFile(new URL("ditches.json", target), JSON.stringify(lines));
console.log(`${lines.length} fossi lungo i campi`);
