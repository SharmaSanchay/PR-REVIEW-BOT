const crypto = require("node:crypto");
const { github } = require("../config");

const isValidSignature = (signature, rawBody) => {
  const expected = Buffer.from(
    "sha256=" + crypto.createHmac("sha256", github.webhookSecret).update(rawBody).digest("hex"),
  );
  const received = Buffer.from(signature);

  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
};

const verifyGithubWebhook = (req, res, next) => {
  const signature = req.headers["x-hub-signature-256"];

  if (!signature || !Buffer.isBuffer(req.body)) {
    return res.status(401).json({ success: false, message: "Missing webhook signature" });
  }

  if (!isValidSignature(signature, req.body)) {
    return res.status(401).json({ success: false, message: "Invalid webhook signature" });
  }

  return next();
};

module.exports = verifyGithubWebhook;
