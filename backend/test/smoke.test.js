import { api, makeProduct, wipeDatabase, stopAll } from "./helpers/setup.js";
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

after(stopAll);
beforeEach(wipeDatabase);

test("health check reports mongo up", async () => {
  const res = await api("GET", "/api/health");
  assert.equal(res.status, 200);
  assert.equal(res.json.mongo, "up");
});

test("unknown api route is a JSON 404", async () => {
  const res = await api("GET", "/api/nope");
  assert.equal(res.status, 404);
  assert.deepEqual(res.json, { error: "Not found" });
});

test("a seeded product shows up in the public list", async () => {
  const { product } = await makeProduct({ title: "Smoke Tee" });
  const res = await api("GET", "/api/products?limit=24");
  assert.equal(res.status, 200);
  assert.ok(JSON.stringify(res.json).includes(product.publicId));
});
