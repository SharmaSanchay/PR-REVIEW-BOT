const { createAppAuth } = require("@octokit/auth-app");
const { Octokit } = require("@octokit/rest");
const { github } = require("../config");

const appAuth = createAppAuth({
  appId: github.appId,
  privateKey: github.privateKey,
});

const toInstallationId = (installationId) => {
  const id = Number(installationId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error("A valid installation ID is required");
  }
  return id;
};

/**
 * Returns a short-lived installation access token.
 * @octokit/auth-app caches tokens internally until they expire.
 */
const getInstallationAccessToken = async (installationId) => {
  const { token, expiresAt } = await appAuth({
    type: "installation",
    installationId: toInstallationId(installationId),
  });

  return { token, expiresAt };
};

/**
 * Returns an Octokit client authenticated as the given installation.
 * Tokens are fetched and refreshed automatically.
 */
const getInstallationOctokit = (installationId) =>
  new Octokit({
    authStrategy: createAppAuth,
    auth: {
      appId: github.appId,
      privateKey: github.privateKey,
      installationId: toInstallationId(installationId),
    },
  });

module.exports = {
  getInstallationAccessToken,
  getInstallationOctokit,
};
