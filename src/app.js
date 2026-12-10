const express = require("express");
const requestLogger = require("./middleware/requestLogger");
const githubWebhookRoutes = require("./routes/githubWebhookRoutes");

const app = express();

app.disable("x-powered-by");
app.use(requestLogger);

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
  const status = err.status || err.statusCode || 500;
  req.log.error({ err }, "Unhandled request error");
  // Only http-errors marked `expose` (e.g. body-parser's 413) are safe to show to the client.
  const message = status < 500 && err.expose ? err.message : "Internal server error";
  res.status(status).json({ success: false, message });
});

module.exports = app;
