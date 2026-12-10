// Usage: node src/scripts/testPullRequest.js <installationId> <owner/repo> <pullNumber>
const { fetchPullRequestData } = require("../services/githubPullRequestService");

const USAGE = "Usage: node src/scripts/testPullRequest.js <installationId> <owner/repo> <pullNumber>";

const main = async () => {
  const [installationId, fullName, pullNumber] = process.argv.slice(2);
  const [owner, repo] = (fullName || "").split("/");

  if (!installationId || !owner || !repo || !pullNumber) {
    console.error(USAGE);
    process.exit(1);
  }

  try {
    const { pullRequest, changedFiles } = await fetchPullRequestData({
      installationId,
      owner,
      repo,
      pullNumber,
    });

    console.log("\nPULL REQUEST DETAILS");
    console.log(pullRequest);

    console.log(`\nCHANGED FILES (${changedFiles.length})`);
    console.table(
      changedFiles.map(({ filename, status, additions, deletions, patch }) => ({
        filename,
        status,
        additions,
        deletions,
        hasPatch: Boolean(patch),
      })),
    );
  } catch (error) {
    console.error("Failed to fetch PR data:", error.status || "", error.message);
    process.exit(1);
  }
};

main();
