const crypto = require("node:crypto");
const pinoHttp = require("pino-http");
const { logger } = require("../utils/logger");

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;

/**
 * Uses GitHub's delivery ID as the request ID for webhooks, so a delivery can be traced end to end.
 * Client-supplied IDs are accepted only if they look safe.
 */
const getRequestId = (req, res) => {
  const candidate = req.headers["x-github-delivery"] || req.headers["x-request-id"];
  const id =
    typeof candidate === "string" && REQUEST_ID_PATTERN.test(candidate) ? candidate : crypto.randomUUID();
  res.setHeader("x-request-id", id);
  return id;
};

const requestLogger = pinoHttp({
  logger,
  genReqId: getRequestId,
  autoLogging: { ignore: (req) => req.url === "/health" },
  customLogLevel: (req, res, err) => {
    if (err || res.statusCode >= 500) return "error";
    if (res.statusCode >= 400) return "warn";
    return "info";
  },
  // Log what matters, not every header.
  serializers: {
    req: (req) => ({
      id: req.id,
      method: req.method,
      url: req.url,
      githubEvent: req.headers?.["x-github-event"],
    }),
    res: (res) => ({ statusCode: res.statusCode }),
  },
});

module.exports = requestLogger;
