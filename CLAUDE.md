# Rules for working on this project

These rules come from the project owner and always apply.

## Git

- **Never run `git commit` or `git push` without the owner's explicit permission** for that specific commit or push. Make the code changes, leave them uncommitted, and ask. Approving a plan is not permission to commit.
- **No AI attribution anywhere.** No `Co-Authored-By: Claude` trailer, no "Generated with Claude Code" line, in commits or PR descriptions. The owner is the sole contributor.
- Never commit secrets: `.env`, `*.pem` and similar stay in `.gitignore`. Check `git status` before any commit the owner has approved.

## Quality bar

- This is a **production-grade** application. Design for failure cases, limits, observability and tests, not only the happy path.
- Before calling a change done, run `npm run check` (lint, format check and tests) and report the result honestly.
- New logic comes with tests (`node:test`, files in `test/**/*.test.js`).

## Project docs

- `PROJECT.MD`: architecture and roadmap. `PROGRESS.md`: what is built and how to run it. Keep both up to date when a step finishes.
