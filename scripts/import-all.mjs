import { spawnSync } from "node:child_process";
import { TOWN_LIST } from "../src/town-list.ts";

// One after the other: each is joined to those before it.
for (const { id } of TOWN_LIST) {
  const { status } = spawnSync("npx", ["tsx", "scripts/import-osm.mjs", id], {
    stdio: "inherit",
  });
  if (status) process.exit(status);
}
