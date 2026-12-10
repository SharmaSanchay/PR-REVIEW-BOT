require("dotenv").config();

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

const config = Object.freeze({
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || "development",
  github: Object.freeze({
    appId: required("GITHUB_APP_ID"),
    webhookSecret: required("GITHUB_WEBHOOK_SECRET"),
    privateKey: readPrivateKey(),
  }),
});

module.exports = config;
