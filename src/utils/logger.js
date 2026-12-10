const pino = require("pino");
const config = require("../config");

const SERVICE_NAME = "pr-review-bot";

// Never let credentials or signatures reach log storage.
const REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  'req.headers["x-hub-signature"]',
  'req.headers["x-hub-signature-256"]',
  "*.token",
  "*.accessToken",
  "*.privateKey",
  "*.webhookSecret",
  "*.password",
  "*.secret",
];

/**
 * Serializes errors without dumping whole HTTP responses.
 * Octokit errors carry the full response (and request headers); keep only what helps debugging.
 */
const serializeError = (err) => {
  if (!(err instanceof Error)) return err;

  const serialized = pino.stdSerializers.err(err);
  delete serialized.response;
  delete serialized.request;
  delete serialized.headers;

  if (err.status !== undefined) serialized.status = err.status;
  if (err.request) {
    serialized.request = { method: err.request.method, url: err.request.url };
  }
  if (err.response?.data?.documentation_url) {
    serialized.documentationUrl = err.response.data.documentation_url;
  }

  return serialized;
};

const canUsePretty = () => {
  try {
    require.resolve("pino-pretty");
    return true;
  } catch {
    return false; // dev dependency; absent in production installs
  }
};

/**
 * Builds a logger. `destination` is for tests; it disables pretty output.
 */
const createLogger = ({ level = config.log.level, pretty = config.log.pretty, destination } = {}) => {
  const options = {
    level,
    base: { service: SERVICE_NAME, env: config.nodeEnv },
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: { paths: REDACT_PATHS, censor: "[REDACTED]" },
    serializers: { err: serializeError, error: serializeError },
  };

  if (destination) return pino(options, destination);

  if (pretty && canUsePretty()) {
    options.transport = {
      target: "pino-pretty",
      options: { colorize: true, translateTime: "SYS:HH:MM:ss.l", ignore: "pid,hostname,service,env" },
    };
  }

  return pino(options);
};

const logger = createLogger();

module.exports = {
  logger,
  createLogger,
  serializeError,
};
