const { SUPPORTED_PR_ACTIONS } = require("../utils");
const { fetchPullRequestData } = require("../services/githubPullRequestService");

const parsePayload = (rawBody) => {
  try {
    return JSON.parse(rawBody.toString("utf8"));
  } catch {
    return null;
  }
};

const handlePullRequest = async (payload, deliveryId) => {
  const { action, pull_request: pr, repository, installation } = payload;

  console.log(
    `[${deliveryId}] pull_request.${action} #${pr.number} on ${repository.full_name} ` +
      `(head ${pr.head.sha.slice(0, 7)}, base ${pr.base.sha.slice(0, 7)})`,
  );

  const { changedFiles } = await fetchPullRequestData({
    installationId: installation.id,
    owner: repository.owner.login,
    repo: repository.name,
    pullNumber: pr.number,
  });

  console.log(`[${deliveryId}] Fetched ${changedFiles.length} changed file(s)`);
  // Next: parse patches -> AI review -> post review comments.
};

const handleGithubWebhook = (req, res) => {
  const event = req.headers["x-github-event"];
  const deliveryId = req.headers["x-github-delivery"];
  const payload = parsePayload(req.body);

  if (!payload) {
    return res.status(400).json({ success: false, message: "Invalid JSON payload" });
  }

  // Acknowledge right away: GitHub times out webhook deliveries after 10 seconds.
  res.status(202).json({ success: true, message: "Webhook received" });

  if (event === "pull_request" && SUPPORTED_PR_ACTIONS.has(payload.action)) {
    handlePullRequest(payload, deliveryId).catch((error) => {
      console.error(`[${deliveryId}] Failed to process pull request:`, error.status || "", error.message);
    });
  }
};

module.exports = {
  handleGithubWebhook,
};
