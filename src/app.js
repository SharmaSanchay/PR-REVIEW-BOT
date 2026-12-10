const express = require("express");
const githubWebhookRoutes = require("./routes/githubWebhookRoutes");

const app = express();

// Mounted before express.json() so the webhook keeps its raw body.
app.use("/webhooks/github", githubWebhookRoutes);
app.use(express.json());

app.get("/health", (req, res) => {
  res.status(200).json({ success: true, message: "AI PR Reviewer is running" });
});

app.use((req, res) => {
  res.status(404).json({ success: false, message: "Not found" });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ success: false, message: "Internal server error" });
});

module.exports = app;
