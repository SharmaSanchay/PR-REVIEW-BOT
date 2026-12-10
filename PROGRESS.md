# AI PR Reviewer — Progress So Far

_Last updated: 2026-12-10_

A GitHub App + Express server that will receive pull request events, fetch the PR's changes, and (eventually) post AI-generated review comments. This document records what has been built so far, how to run it, and what is still left.

---

## 1. Status at a glance

| Area | Status |
|---|---|
| Express server + health check | ✅ Done |
| GitHub App created (App ID, private key, webhook secret) | ✅ Done |
| Local webhook forwarding via smee.io | ✅ Done |
| Webhook signature verification (HMAC SHA-256) | ✅ Done |
| Filtering `pull_request` events (`opened`, `synchronize`, `reopened`) | ✅ Done |
| GitHub App installation authentication | ✅ Done (tested via script) |
| Fetching PR metadata + changed files | ✅ Done (tested via script) |
| Wiring webhook → fetch PR data | ✅ Done (runs in background after a 202 reply) |
| Code cleanup / refactor | ✅ Done (2026-12-10, see section 7) |
| Tooling: ESLint, Prettier, `node:test`, GitHub Actions CI | ✅ Done (2026-12-10) |
| Structured logging (pino), request IDs, graceful shutdown | ✅ Done (2026-12-10, see section 3.8) |
| Parsing patches into added / deleted / context lines | ⏳ Planned (target shape designed) |
| AI review generation | ⏳ Not started |
| Posting review comments back to GitHub | ⏳ Not started |

---

## 2. Project structure

```
PR-REVIEW-BOT/
├── server.js                         # Entry point: loads .env, starts the app on PORT
├── instruction.txt                   # Personal notes: smee command, GitHub endpoints, diff structure
├── .env                              # Secrets (git-ignored)
├── ai-pr-reviewer-*.private-key.pem  # GitHub App private key (git-ignored)
├── .gitignore                        # Ignores .env, node_modules, *.pem
├── package.json
└── src/
    ├── app.js                        # Express app, routes, /health
    ├── config/
    │   └── index.js                  # Loads + validates .env once, reads the private key
    ├── routes/
    │   └── githubWebhookRoutes.js    # POST /webhooks/github (raw body → verify → controller)
    ├── controllers/
    │   └── githubWebhookController.js # Parses payload, replies 202, processes PR in background
    ├── middleware/
    │   └── verifyGithubWebhook.js    # Verifies X-Hub-Signature-256
    ├── services/
    │   ├── githubAuthService.js      # Installation token + auto-refreshing Octokit client
    │   └── githubPullRequestService.js # Fetch PR metadata + all changed files (paginated)
    ├── scripts/
    │   ├── testGithubAuth.js         # Manual test: installation auth
    │   └── testPullRequest.js        # Manual test: fetch a PR
    └── utils/
        └── index.js                  # SUPPORTED_PR_ACTIONS
```

### Dependencies

- `express` ^5 — HTTP server
- `@octokit/auth-app` — GitHub App JWT / installation token auth
- `@octokit/rest` — GitHub REST API client
- `dotenv` — loads `.env`
- `nodemon` (dev) — auto-restart

---

## 3. What each piece does

### 3.1 Config (`src/config/index.js`)
- Loads `.env` once and checks that `GITHUB_APP_ID`, `GITHUB_WEBHOOK_SECRET` and `GITHUB_PRIVATE_KEY` are set; the app fails fast at startup with a clear message if one is missing.
- Reads the `.pem` private key (path resolved from the current directory).
- Exports a frozen `config` object: `port`, `nodeEnv`, `github.{appId, webhookSecret, privateKey}`. No other file reads `process.env` directly.

### 3.2 Server (`server.js`, `src/app.js`)
- `server.js` starts the app on `config.port` (default `3000`).
- `app.js` mounts the webhook router at `/webhooks/github` **before** `express.json()`, because the webhook needs the **raw** body to verify the signature.
- `GET /health` → `{ success: true, message: "AI PR Reviewer is running" }`.
- Unknown routes → `404`; unhandled errors → `500` JSON (details only in server logs).

### 3.3 Webhook route + controller
`POST /webhooks/github` → `express.raw()` → `verifyGithubWebhook` → `handleGithubWebhook`:
1. Parses the JSON body; invalid JSON → `400`.
2. Replies `202 Webhook received` **immediately** (GitHub times out deliveries after 10 s).
3. If the event is `pull_request` and the action is `opened` / `synchronize` / `reopened`, it runs `handlePullRequest` in the background. That logs a one-line summary (delivery ID, action, PR number, repo, short head/base SHAs) and calls `fetchPullRequestData` with the payload's installation ID, owner, repo and PR number. Errors are caught and logged, so they can't crash the server.

### 3.4 Signature verification (`src/middleware/verifyGithubWebhook.js`)
- Computes `sha256=` + HMAC-SHA256(secret, rawBody) and compares it with `x-hub-signature-256` using `crypto.timingSafeEqual` (length checked first).
- `401` if the signature is missing, the body isn't raw, or the signature doesn't match. No debug logging.

### 3.5 GitHub App auth (`src/services/githubAuthService.js`)
- `getInstallationAccessToken(installationId)` → `{ token, expiresAt }` (used by the test script).
- `getInstallationOctokit(installationId)` → an `Octokit` client using `authStrategy: createAppAuth`, which fetches, caches and refreshes installation tokens automatically.
- Installation IDs are validated (must be a positive integer).

### 3.6 Fetching PR data (`src/services/githubPullRequestService.js`)
`fetchPullRequestData({ installationId, owner, repo, pullNumber })` fetches PR metadata and **all** changed files (`octokit.paginate`), running both requests in parallel. Returns:
```js
{
  pullRequest: { number, title, body, state, author, headBranch, baseBranch, headSha, baseSha },
  changedFiles: [{ filename, status, additions, deletions, changes, patch }]
}
```

### 3.7 Utils (`src/utils/index.js`)
`SUPPORTED_PR_ACTIONS = new Set(["opened", "synchronize", "reopened"])`.

### 3.8 Logging (`src/utils/logger.js`, `src/middleware/requestLogger.js`)
- pino writes JSON logs (`service`, `env`, ISO `time`) in production and readable output in development (`LOG_PRETTY`).
- Tokens, private keys, secrets, `authorization` and webhook signature headers are redacted.
- Errors are logged with message, stack, status and request line. Octokit response bodies and headers are dropped.
- Each request gets an ID: GitHub's `x-github-delivery` for webhooks, otherwise a safe `x-request-id` or a new UUID. It is returned as the `x-request-id` header and attached to every log line for that delivery, including the background PR processing.
- `/health` is not logged. 4xx responses log at `warn`, 5xx at `error`.
- `server.js` shuts down gracefully on SIGTERM/SIGINT (10 s limit) and logs `fatal` on uncaught exceptions or unhandled rejections before exiting.
- The CLI scripts in `src/scripts/` still print with `console`, since their output is meant for a person.

---

## 4. Configuration (`.env`)

| Variable | Purpose |
|---|---|
| `PORT` | Server port (default 3000) |
| `NODE_ENV` | Environment name |
| `GITHUB_APP_ID` | The GitHub App's ID |
| `GITHUB_WEBHOOK_SECRET` | Secret set on the GitHub App's webhook |
| `GITHUB_PRIVATE_KEY` | Path to the App's `.pem` private key |
| `LOG_LEVEL` | `fatal`, `error`, `warn`, `info` (default), `debug`, `trace` or `silent` |
| `LOG_PRETTY` | `true` / `false`; defaults to `true` only when `NODE_ENV=development` |

`.env` and `*.pem` are git-ignored. Never commit them.

---

## 5. How to run & test

```bash
npm install   # requires Node >= 22.12 (@octokit/rest v22 is ESM-only)

# 1. Start the server (from the project root)
npm start        # or: npm run dev  (auto-restart with nodemon)
# check: curl http://localhost:3000/health

# 2. Forward GitHub webhooks to localhost (separate terminal)
npx smee-client --url https://smee.io/<your-channel> --target http://localhost:3000/webhooks/github

# Lint, format check and tests (same as CI)
npm run check
npm run test:coverage

# 3. Test GitHub App authentication
npm run test:auth -- <installationId>

# 4. Test fetching a PR
npm run test:pr -- <installationId> <owner/repo> <pullNumber>
```

The installation ID is printed by the webhook handler when a PR event arrives. Run scripts from the project root, because the private key path is resolved relative to the current directory.

---

## 6. Design notes (from `instruction.txt`)

GitHub endpoints in use / planned:

| Endpoint | What we get |
|---|---|
| `GET /repos/{owner}/{repo}/pulls/{pull_number}` | PR metadata |
| `GET /repos/{owner}/{repo}/pulls/{pull_number}/files` | Changed files (with `patch`) |
| `GET /repos/{owner}/{repo}/pulls/{pull_number}` with diff media type | Full code diff |

Target shape for parsed per-file changes (next step):
```js
{
  filename: "taxcalculate.js",
  changes: {
    added:   [{ lineNumber: 11, content: "const total = price + tax;" }, ...],
    deleted: [{ lineNumber: 11, content: "return price - tax;" }]
  },
  context: { startLine: 10, endLine: 13, content: ["function calculateTotal(price, tax) {", "..."] }
}
```

---

## 7. Cleanup done on 2026-12-10

| Issue | Fix |
|---|---|
| `npm start` / `npm run dev` pointed to a missing `src/server.js` | Now `node server.js` / `nodemon server.js`; added `test:auth` and `test:pr` scripts |
| `utlis/index.js` used ESM `export` in a CommonJS project | Folder renamed to `utils/`, uses `module.exports` |
| `process.env` read in many files, no validation | Centralised in `src/config` with fail-fast checks |
| Debug logs in the signature middleware | Removed |
| `JSON.parse` could throw on bad payloads | Wrapped; returns `400` |
| Route handler logic inline in the route file | Moved to `controllers/githubWebhookController.js` |
| Webhook only logged the event | Now fetches PR data in the background after replying `202` |
| `listFiles` capped at 100 files | Uses `octokit.paginate`; metadata and files fetched in parallel |
| New token + Octokit on every call | `authStrategy: createAppAuth` caches and refreshes tokens |
| Test script hard-coded owner/repo, no usage message | Takes `<owner/repo>` as an argument, prints usage, sets exit codes |
| No 404 / error handler | Added |
| No Node version requirement | `engines.node >= 22.12` |

Checked by hand: `/health`, 404, missing signature (401), wrong signature (401), valid signature (202), invalid JSON (400), and the usage and validation errors in the test scripts.


---

## 8. Next steps

1. Write a patch parser that turns each file's `patch` into the added / deleted / context structure above.
2. Send the parsed changes to an LLM for review.
3. Post the results back with the Pull Request Reviews API (`pulls.createReview` with line comments).
