// LAB-443: deployKeys() decides which Forge items a main merge flips to Deployed.
// The first case replays the full squash message of the real incident (the PR #564 merge commit,
// whose body named two items that had no code) and must flip only the title's key.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { deployKeys, skippedKeys } from "./forge-deploy-keys.mjs";

// `git log -1 --pretty=%B` of commit 15d5bb2, verbatim.
const PR564_MESSAGE = `LAB-426: Signal Fire post status rules, slot cap, DST gap, diff-only saves (#564)

* LAB-426: pure status rules, slot_at cap and strict DST-gap conversion

signalfirePostStatus.ts holds the settable/locked status rules and the delete
guard; signalfireTime.ts gains SLOT_AT_MAX, validateSlotAt and
zonedTimeToUtcStrict. Tests wired into npm test.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>

* LAB-426: enforce post status rules, slot cap and DST gap on the Signal Fire routes

PATCH/create accept only draft, needs_approval, skipped; locked posts keep
their status (409 status_locked); published posts cannot be deleted (409
post_published). slot_at is capped, a spring-forward time returns 400
nonexistent_local_time, a stored out-of-range row reads as unscheduled.
Account and post DELETE run in db.batch; a brand-slug race returns 409.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>

* LAB-426: drawer saves only changed fields, locked posts show a read-only status

Status dropdown offers draft, needs approval and skipped; a post in a locked
status shows a pill. Diff-only PATCH with slot_date and slot_time sent
together; no diff closes without a request. Week header and drawer name the
zone for the instant shown (MDT/MST across a DST change). describeError shows
the server hint.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>

* LAB-426: Signal Fire copy says what is built

Tool blurb and tour stop claiming signup tracking and approval before
LAB-425 and LAB-422 ship; the seeded brand carries the 8 content rules.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>

* LAB-426: week list returns 400 for a week past year 9999; fix cap comment

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>

---------

Co-authored-by: Claude Sonnet 5.5 <noreply@anthropic.com>`;

test("PR #564 squash message flips only the key in its title", () => {
  assert.deepEqual(deployKeys(PR564_MESSAGE, "LAB"), ["LAB-426"]);
});

test("PR #564: the two body-only keys are reported as skipped", () => {
  assert.deepEqual(skippedKeys(PR564_MESSAGE, "LAB"), ["LAB-425", "LAB-422"]);
});

test("two keys in the title are both returned", () => {
  assert.deepEqual(deployKeys("LAB-10, LAB-11: shared fix (#1)\n\nbody", "LAB"), ["LAB-10", "LAB-11"]);
});

test("a key only in the body is ignored", () => {
  assert.deepEqual(deployKeys("LAB-1: title (#2)\n\nThis lands before LAB-2 ships.", "LAB"), ["LAB-1"]);
  assert.deepEqual(deployKeys("Tidy the docs (#2)\n\nSee LAB-3 for context.", "LAB"), []);
});

test("Closes with a list in the body returns every listed key", () => {
  assert.deepEqual(deployKeys("Tidy the docs (#2)\n\nCloses LAB-1, LAB-2", "LAB"), ["LAB-1", "LAB-2"]);
  assert.deepEqual(deployKeys("Tidy (#2)\n\nIntro line.\n\nDeploys: LAB-5 and LAB-6\n\nSee LAB-9.", "LAB"), ["LAB-5", "LAB-6"]);
});

test("the keyword is case-insensitive", () => {
  assert.deepEqual(deployKeys("Tidy (#2)\n\ncloses LAB-1, LAB-2", "LAB"), ["LAB-1", "LAB-2"]);
  assert.deepEqual(deployKeys("Tidy (#2)\n\nCLOSES LAB-4", "LAB"), ["LAB-4"]);
});

test("a key with another prefix is ignored", () => {
  assert.deepEqual(deployKeys("SM-12: other app (#3)\n\nCloses SM-13", "LAB"), []);
  assert.deepEqual(deployKeys("LAB-1: title (#3)\n\nCloses SM-12, LAB-2", "LAB"), ["LAB-1", "LAB-2"]);
});

test("a prefix that merely ends the same way is not a match", () => {
  assert.deepEqual(deployKeys("XLAB-7: other (#3)", "LAB"), []);
});

test("a message with no keys returns an empty list", () => {
  assert.deepEqual(deployKeys("Bump a dependency (#4)\n\nNo tickets here.", "LAB"), []);
  assert.deepEqual(deployKeys("", "LAB"), []);
});

test("Closes in prose without a key after it does not capture later keys", () => {
  assert.deepEqual(deployKeys("Tidy (#5)\n\nThis closes the gap that LAB-8 described.", "LAB"), []);
});

test("duplicate mentions collapse to one key, in first-seen order", () => {
  assert.deepEqual(deployKeys("LAB-2: a (#6)\n\nCloses LAB-2, LAB-1", "LAB"), ["LAB-2", "LAB-1"]);
});

test("CRLF line endings do not move the title boundary", () => {
  assert.deepEqual(deployKeys("LAB-1: a (#7)\r\n\r\nbefore LAB-2 ships", "LAB"), ["LAB-1"]);
});

test("CLI: stdin message and prefix in, shipped keys on stdout, skipped keys on stderr", () => {
  const script = fileURLToPath(new URL("./forge-deploy-keys.mjs", import.meta.url));
  const run = spawnSync(process.execPath, [script, "LAB"], { input: PR564_MESSAGE, encoding: "utf8" });
  assert.equal(run.status, 0);
  assert.equal(run.stdout, "LAB-426\n");
  assert.match(run.stderr, /skipped LAB-425: mentioned in body only/);
  assert.match(run.stderr, /skipped LAB-422: mentioned in body only/);
});

test("CLI: a missing prefix exits 2", () => {
  const script = fileURLToPath(new URL("./forge-deploy-keys.mjs", import.meta.url));
  assert.equal(spawnSync(process.execPath, [script], { input: "x", encoding: "utf8" }).status, 2);
});
