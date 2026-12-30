import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { loadJson } from "../src/load";

test("data that stops arriving is asked for again, slow data is not", async () => {
  const asked: Record<string, number> = {};
  const server = createServer((request, response) => {
    const url = request.url!;
    asked[url] = (asked[url] ?? 0) + 1;
    if (url === "/missing") return void response.writeHead(404).end();
    if (url === "/silent" && asked[url] === 1) return;
    response.write('{"a":');
    if (url === "/halfway" && asked[url] === 1) return;
    if (url !== "/slow") return void response.end("1}");
    let spaces = 0;
    const drip = setInterval(() => {
      if (++spaces < 8) return void response.write(" ");
      clearInterval(drip);
      response.end("1}");
    }, 100);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    for (const path of ["/silent", "/halfway", "/slow"])
      assert.deepEqual(await loadJson(base + path, 400), { a: 1 }, path);
    await assert.rejects(loadJson(`${base}/missing`, 400), /Dati OSM/);
    assert.deepEqual(asked, {
      "/silent": 2,
      "/halfway": 2,
      "/slow": 1,
      "/missing": 1,
    });
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
