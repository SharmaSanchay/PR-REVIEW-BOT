require("../helpers/testEnv");

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Writable } = require("node:stream");
const { createLogger, serializeError } = require("../../src/utils/logger");

const captureLogger = () => {
  const lines = [];
  const destination = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(JSON.parse(chunk.toString()));
      callback();
    },
  });
  return { log: createLogger({ level: "info", destination }), lines };
};

test("writes JSON with service, env, level and ISO time", () => {
  const { log, lines } = captureLogger();
  log.info({ pr: 7 }, "hello");

  assert.equal(lines.length, 1);
  assert.equal(lines[0].service, "pr-review-bot");
  assert.equal(lines[0].env, "test");
  assert.equal(lines[0].msg, "hello");
  assert.equal(lines[0].pr, 7);
  assert.match(lines[0].time, /^\d{4}-\d{2}-\d{2}T/);
});

test("redacts tokens, secrets and webhook signatures", () => {
  const { log, lines } = captureLogger();
  log.info({
    auth: { token: "ghs_secret", privateKey: "-----BEGIN" },
    req: { headers: { authorization: "token abc", "x-hub-signature-256": "sha256=abc" } },
  });

  const [line] = lines;
  assert.equal(line.auth.token, "[REDACTED]");
  assert.equal(line.auth.privateKey, "[REDACTED]");
  assert.equal(line.req.headers.authorization, "[REDACTED]");
  assert.equal(line.req.headers["x-hub-signature-256"], "[REDACTED]");
});

test("respects the log level", () => {
  const { log, lines } = captureLogger();
  log.debug("hidden");
  assert.equal(lines.length, 0);
});

test("serializeError keeps status and request line but drops the response body and headers", () => {
  const err = Object.assign(new Error("Not Found"), {
    status: 404,
    request: {
      method: "GET",
      url: "https://api.github.com/repos/a/b",
      headers: { authorization: "token x" },
    },
    response: { data: { documentation_url: "https://docs.github.com/x", huge: "payload" }, headers: {} },
  });

  const out = serializeError(err);
  assert.equal(out.message, "Not Found");
  assert.equal(out.status, 404);
  assert.deepEqual(out.request, { method: "GET", url: "https://api.github.com/repos/a/b" });
  assert.equal(out.documentationUrl, "https://docs.github.com/x");
  assert.equal(out.response, undefined);
  assert.ok(out.stack);
});

test("serializeError passes non-errors through", () => {
  assert.equal(serializeError("plain"), "plain");
});
