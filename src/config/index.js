require("dotenv").config({ quiet: true });

const fs = require("node:fs");
const path = require("node:path");

const required = (name) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

const readPrivateKey = () => {
  const keyPath = path.resolve(process.cwd(), required("GITHUB_PRIVATE_KEY"));
  try {
    return fs.readFileSync(keyPath, "utf8");
  } catch (error) {
    throw new Error(`Could not read GitHub private key at ${keyPath}: ${error.message}`);
  }
};

const LOG_LEVELS = ["fatal", "error", "warn", "info", "debug", "trace", "silent"];

const nodeEnv = process.env.NODE_ENV || "development";

const readLogLevel = () => {
  const level = (process.env.LOG_LEVEL || "info").toLowerCase();
  if (!LOG_LEVELS.includes(level)) {
    throw new Error(`Invalid LOG_LEVEL "${level}". Use one of: ${LOG_LEVELS.join(", ")}`);
  }
  return level;
};

const readBoolean = (name, fallback) => {
  const value = process.env[name];
  if (value === undefined || value === "") return fallback;
  if (["true", "1"].includes(value.toLowerCase())) return true;
  if (["false", "0"].includes(value.toLowerCase())) return false;
  throw new Error(`Invalid ${name} "${value}". Use true or false`);
};

const config = Object.freeze({
  port: Number(process.env.PORT) || 3000,
  nodeEnv,
  log: Object.freeze({
    level: readLogLevel(),
    // Human-readable logs for local development; JSON everywhere else.
    pretty: readBoolean("LOG_PRETTY", nodeEnv === "development"),
  }),
  github: Object.freeze({
    appId: required("GITHUB_APP_ID"),
    webhookSecret: required("GITHUB_WEBHOOK_SECRET"),
    privateKey: readPrivateKey(),
  }),
});

module.exports = config;
