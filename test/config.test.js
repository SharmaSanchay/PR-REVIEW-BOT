require("./helpers/testEnv");

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const path = require("node:path");

const CONFIG_PATH = path.resolve(__dirname, "../src/config");

// Loads config in a fresh process so each case gets a clean environment.
const loadConfig = (env) =>
  execFileSync(
    process.execPath,
    ["-e", `console.log(JSON.stringify(require(${JSON.stringify(CONFIG_PATH)}).log))`],
    {
      env: { ...process.env, ...env },
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    },
  );

test("accepts a valid LOG_LEVEL", () => {
  assert.deepEqual(JSON.parse(loadConfig({ LOG_LEVEL: "DEBUG", LOG_PRETTY: "false" })), {
    level: "debug",
    pretty: false,
  });
});

test("rejects an invalid LOG_LEVEL at startup", () => {
  assert.throws(() => loadConfig({ LOG_LEVEL: "verbose" }), /Invalid LOG_LEVEL/);
});

test("rejects an invalid LOG_PRETTY at startup", () => {
  assert.throws(() => loadConfig({ LOG_PRETTY: "yes" }), /Invalid LOG_PRETTY/);
});
