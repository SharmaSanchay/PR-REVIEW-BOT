// Usage: node src/scripts/testGithubAuth.js <installationId>
const { getInstallationAccessToken } = require("../services/githubAuthService");

const main = async () => {
  const [installationId] = process.argv.slice(2);
  if (!installationId) {
    console.error("Usage: node src/scripts/testGithubAuth.js <installationId>");
    process.exit(1);
  }

  try {
    const { expiresAt } = await getInstallationAccessToken(installationId);
    // Never print the token itself.
    console.log("GitHub App authentication successful. Token expires at:", expiresAt);
  } catch (error) {
    console.error("GitHub authentication failed:", error.message);
    process.exit(1);
  }
};

main();
