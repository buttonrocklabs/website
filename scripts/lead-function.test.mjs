// BRL-74: the lead endpoint, driven directly with fetch stubbed. Nothing is ever sent.
import { test } from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/lead.ts";

const lead = { name: "Test Person", email: "test@example.com", message: "Test only", intent: "idea" };

function post(body, { host = "buttonrocklabs.com", headers = {} } = {}) {
  return onRequestPost({
    request: new Request(`https://${host}/api/lead`, { method: "POST", headers, body }),
    env: { BREVO_API_KEY: "test-only" },
  });
}

const stub = (t, status = 201) =>
  t.mock.method(globalThis, "fetch", async () => Response.json(status < 300 ? {} : { code: "invalid_parameter" }, { status }));

async function expect(res, status, body) {
  assert.equal(res.status, status);
  assert.deepEqual(await res.json(), body);
}

test("a body that is not a JSON object is a 400", async (t) => {
  const send = stub(t);
  for (const body of ["null", "[]", "5", '"x"', "{"]) await expect(await post(body), 400, { error: "bad_request" });
  assert.equal(send.mock.callCount(), 0);
});

test("honeypot pretends success and a foreign Origin is forbidden, neither sends", async (t) => {
  const send = stub(t);
  await expect(await post(JSON.stringify({ ...lead, website: "bot" })), 200, { ok: true });
  await expect(await post(JSON.stringify(lead), { headers: { Origin: "https://example.org" } }), 403, { error: "forbidden" });
  assert.equal(send.mock.callCount(), 0);
});

test("the bare pages.dev alias takes nothing; hash preview hosts still send", async (t) => {
  const send = stub(t);
  await expect(await post(JSON.stringify(lead), { host: "website-bd7.pages.dev" }), 403, { error: "forbidden" });
  assert.equal(send.mock.callCount(), 0);
  await expect(await post(JSON.stringify(lead), { host: "abc123.website-bd7.pages.dev" }), 200, { ok: true });
  assert.equal(send.mock.callCount(), 1);
});

test("a valid POST with no Origin header sends once", async (t) => {
  const send = stub(t);
  await expect(await post(JSON.stringify(lead)), 200, { ok: true });
  assert.equal(send.mock.callCount(), 1);
});

test("a Brevo rejection is a 502", async (t) => {
  stub(t, 400);
  t.mock.method(console, "error", () => {});
  await expect(await post(JSON.stringify(lead)), 502, { error: "send_failed", brevo: "400 invalid_parameter" });
});
