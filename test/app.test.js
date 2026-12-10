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
