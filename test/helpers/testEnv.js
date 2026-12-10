// Sets the env vars src/config requires, so tests never need real secrets.
// Must be required before anything under src/.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");

const WEBHOOK_SECRET = "test-webhook-secret";

const keyPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pr-review-bot-")), "test-key.pem");
const { privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
fs.writeFileSync(keyPath, privateKey.export({ type: "pkcs1", format: "pem" }));

process.env.GITHUB_APP_ID = "12345";
process.env.GITHUB_WEBHOOK_SECRET = WEBHOOK_SECRET;
process.env.GITHUB_PRIVATE_KEY = keyPath;
process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = process.env.LOG_LEVEL || "silent";
process.env.LOG_PRETTY = "false";

const sign = (body) => "sha256=" + crypto.createHmac("sha256", WEBHOOK_SECRET).update(body).digest("hex");

module.exports = { WEBHOOK_SECRET, sign };
