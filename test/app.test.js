const { sign } = require("./helpers/testEnv");

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../src/app");

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

const postWebhook = (body, headers = {}) =>
  fetch(`${baseUrl}/webhooks/github`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-github-event": "ping", ...headers },
    body,
  });

test("GET /health returns 200", async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).success, true);
});

test("unknown route returns 404", async () => {
  const res = await fetch(`${baseUrl}/nope`);
  assert.equal(res.status, 404);
});

test("webhook without signature is rejected with 401", async () => {
  const res = await postWebhook("{}");
  assert.equal(res.status, 401);
});

test("webhook with wrong signature is rejected with 401", async () => {
  const res = await postWebhook("{}", { "x-hub-signature-256": sign("something else") });
  assert.equal(res.status, 401);
});

test("webhook with malformed signature header is rejected with 401", async () => {
  const res = await postWebhook("{}", { "x-hub-signature-256": "sha256=short" });
  assert.equal(res.status, 401);
});

test("signed webhook with invalid JSON returns 400", async () => {
  const body = "{not json";
  const res = await postWebhook(body, { "x-hub-signature-256": sign(body) });
  assert.equal(res.status, 400);
});

test("signed webhook for an unhandled event returns 202", async () => {
  const body = JSON.stringify({ zen: "Keep it logically awesome." });
  const res = await postWebhook(body, { "x-hub-signature-256": sign(body) });
  assert.equal(res.status, 202);
});

test("signed pull_request with an unsupported action returns 202 without processing", async () => {
  const body = JSON.stringify({ action: "closed" });
  const res = await postWebhook(body, {
    "x-hub-signature-256": sign(body),
    "x-github-event": "pull_request",
  });
  assert.equal(res.status, 202);
});

test("uses the GitHub delivery ID as the request ID", async () => {
  const body = JSON.stringify({});
  const res = await postWebhook(body, { "x-hub-signature-256": sign(body), "x-github-delivery": "abc-123" });
  assert.equal(res.headers.get("x-request-id"), "abc-123");
});

for (const [label, value] of [
  ["spaces and markup", "bad id <script>"],
  ["an over-long value", "a".repeat(129)],
]) {
  test(`ignores an unsafe request ID (${label}) and generates a UUID`, async () => {
    const res = await fetch(`${baseUrl}/health`, { headers: { "x-request-id": value } });
    assert.match(res.headers.get("x-request-id"), /^[0-9a-f-]{36}$/);
  });
}

test("does not expose the x-powered-by header", async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.headers.get("x-powered-by"), null);
});
