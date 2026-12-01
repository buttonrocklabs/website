// BRL-75: the unpublished partner showcase must not ship in the public build.
// Run after `npm run build` (the test script is `npm run build && npm test` in CI/by hand).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const file = (path) => new URL(path, root);
const read = (path) => readFileSync(file(path), "utf8");
const showcasePath = /sf-[a-f0-9]{32}/;
const contributorLabels = /SM host|SM member story|SM founder|AI lip-synced|CPRC/;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

test("source, router and header rules exclude the retired showcase", () => {
  assert.doesNotMatch(read("src/App.tsx"), /SignalFire/);
  assert.doesNotMatch(read("src/App.tsx"), showcasePath);
  assert.equal(existsSync(file("src/pages/SignalFire.tsx")), false);
  assert.equal(existsSync(file("src/components/ClipPlayer.tsx")), false);
  assert.equal(readdirSync(file("public")).some((e) => showcasePath.test(e)), false);
  assert.doesNotMatch(read("public/_headers"), showcasePath);
  assert.match(read("public/_headers"), /^\/assets\/\*\n  Cache-Control: .*immutable$/m);
});

test("the global CSP blocks inline scripts", () => {
  const csp = read("public/_headers").match(/^  Content-Security-Policy: (.+)$/m)?.[1];
  assert.ok(csp, "Expected a global Content-Security-Policy");
  const scriptSrc = csp.split(";").map((i) => i.trim()).find((i) => i.startsWith("script-src "));
  assert.equal(scriptSrc, "script-src 'self'");
});

test("built dist/ holds no showcase media, path or contributor labels", (t) => {
  if (!existsSync(file("dist"))) return t.skip("dist/ not built; run npm run build first");
  const files = walk(fileURLToPath(file("dist")));
  assert.ok(files.length > 0);
  const media = files.filter((f) => /\.(mp4|mov|webm)$/i.test(f) || showcasePath.test(f));
  assert.deepEqual(media, []);
  const textFiles = files.filter((f) => /\.(html|js|css|json|txt|xml|map)$|_headers$|_redirects$/.test(f));
  for (const f of textFiles) {
    const body = readFileSync(f, "utf8");
    assert.doesNotMatch(body, showcasePath, `${f} references the showcase path`);
    assert.doesNotMatch(body, contributorLabels, `${f} carries contributor labels`);
  }
});
