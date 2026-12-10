const { getInstallationOctokit } = require("./githubAuthService");

const mapPullRequest = (pr) => ({
  number: pr.number,
  title: pr.title,
  body: pr.body,
  state: pr.state,
  author: pr.user?.login,
  headBranch: pr.head.ref,
  baseBranch: pr.base.ref,
  headSha: pr.head.sha,
  baseSha: pr.base.sha,
});

const mapChangedFile = (file) => ({
  filename: file.filename,
  status: file.status,
  additions: file.additions,
  deletions: file.deletions,
  changes: file.changes,
  patch: file.patch,
});

/**
 * Fetches PR metadata and every changed file (paginated).
 */
const fetchPullRequestData = async ({ installationId, owner, repo, pullNumber }) => {
  const octokit = getInstallationOctokit(installationId);
  const params = { owner, repo, pull_number: Number(pullNumber) };

  const [{ data: pullRequest }, files] = await Promise.all([
    octokit.rest.pulls.get(params),
    octokit.paginate(octokit.rest.pulls.listFiles, { ...params, per_page: 100 }),
  ]);

  return {
    pullRequest: mapPullRequest(pullRequest),
    changedFiles: files.map(mapChangedFile),
  };
};

module.exports = {
  fetchPullRequestData,
};
