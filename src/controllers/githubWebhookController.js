const { SUPPORTED_PR_ACTIONS } = require("../utils");
const { fetchPullRequestData } = require("../services/githubPullRequestService");

const parsePayload = (rawBody) => {
  try {
    return JSON.parse(rawBody.toString("utf8"));
  } catch {
    return null;
  }
};

const handlePullRequest = async (payload, log) => {
  const { pull_request: pr, repository, installation } = payload;

  log.info({ headSha: pr.head.sha, baseSha: pr.base.sha }, "Processing pull request");

  const { changedFiles } = await fetchPullRequestData({
    installationId: installation.id,
    owner: repository.owner.login,
    repo: repository.name,
    pullNumber: pr.number,
  });

  log.info({ changedFiles: changedFiles.length }, "Fetched pull request files");
  // Next: parse patches -> AI review -> post review comments.
};

const handleGithubWebhook = (req, res) => {
  const event = req.headers["x-github-event"];
  const payload = parsePayload(req.body);

  if (!payload) {
    return res.status(400).json({ success: false, message: "Invalid JSON payload" });
  }

  // Acknowledge right away: GitHub times out webhook deliveries after 10 seconds.
  res.status(202).json({ success: true, message: "Webhook received" });

  if (event === "pull_request" && SUPPORTED_PR_ACTIONS.has(payload.action)) {
    // req.log already carries the request ID (the GitHub delivery ID).
    const log = req.log.child({
      event,
      action: payload.action,
      repo: payload.repository?.full_name,
      pr: payload.pull_request?.number,
      installationId: payload.installation?.id,
    });

    handlePullRequest(payload, log).catch((err) => {
      log.error({ err }, "Failed to process pull request");
    });
  }
};

module.exports = {
  handleGithubWebhook,
};
