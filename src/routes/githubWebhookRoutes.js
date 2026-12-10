const express = require("express");
const verifyGithubWebhook = require("../middleware/verifyGithubWebhook");
const { handleGithubWebhook } = require("../controllers/githubWebhookController");

const router = express.Router();

// Raw body is required to verify the webhook signature.
router.post("/", express.raw({ type: "application/json" }), verifyGithubWebhook, handleGithubWebhook);

module.exports = router;
