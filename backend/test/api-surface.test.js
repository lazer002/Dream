// Guards "no endpoint changes": the list of routes and where they are mounted must match the
// snapshot. If you add/remove/rename an endpoint ON PURPOSE, regenerate test/fixtures/api-surface.json.
import "./helpers/env.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const snapshot = JSON.parse(fs.readFileSync(path.join(root, "test/fixtures/api-surface.json"), "utf8"));

const current = () => {
  const routes = [];
  for (const file of fs.readdirSync(path.join(root, "src/routes")).sort()) {
    const src = fs.readFileSync(path.join(root, "src/routes", file), "utf8");
    for (const m of src.matchAll(/router\.(get|post|put|patch|delete)\(\s*(['"`])([^'"`]*)\2/g)) {
      routes.push(`${file} ${m[1].toUpperCase()} ${m[3]}`);
    }
  }
  const mounts = [];
  for (const m of fs.readFileSync(path.join(root, "src/app.js"), "utf8").matchAll(/app\.(use|get)\(\s*['"]([^'"]+)['"]/g)) {
    if (m[2].startsWith("/api")) mounts.push(`${m[1]} ${m[2]}`);
  }
  return { routes: routes.sort(), mounts };
};

test("every route and mount point is exactly what it was (no endpoint added, removed or renamed)", () => {
  const now = current();
  assert.deepEqual(now.routes, snapshot.routes);
  assert.deepEqual(now.mounts, snapshot.mounts);
});
