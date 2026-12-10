# AI PR Reviewer

## 1. Project Overview

### Project Name
AI PR Reviewer

### Description
AI PR Reviewer is an AI-powered GitHub Pull Request (PR) review system that automatically analyzes code changes, identifies potential bugs, detects logical issues, and provides actionable feedback directly on GitHub pull requests.

Instead of sending an entire repository to an LLM, the system first analyzes the PR diff, identifies relevant code changes, retrieves the necessary surrounding context and dependencies, and then uses an LLM to perform an intelligent code review.

The primary objective is to provide meaningful, context-aware code reviews while minimizing unnecessary context, token consumption, and false-positive findings.

### Main Objectives

- Automatically review GitHub pull requests.
- Identify potential bugs and logical errors.
- Analyze both added and deleted code.
- Understand the impact of code changes on existing functionality.
- Retrieve relevant dependencies and function callers.
- Reduce unnecessary LLM context and token consumption.
- Generate actionable review comments.
- Improve code quality and developer productivity.

---

## 2. Technology Stack

| Component | Technology | Purpose |
|---|---|---|
| Backend | Node.js | Application runtime |
| Framework | Express.js | API and webhook handling |
| Language | JavaScript | Application development |
| Database | MongoDB | Persistent application data |
| ODM | Mongoose | MongoDB object modeling |
| Version Control | GitHub | Repository and PR integration |
| Integration | GitHub App | Authentication and GitHub API access |
| Code Analysis | Babel Parser / AST | JavaScript code structure analysis |
| AI | LLM API | Intelligent code review |
| Queue | BullMQ | Background job processing |
| Queue Storage | Redis | Job queue and processing coordination |
| Validation | Zod | Input and output validation |

---

## 3. Integrations

### 3.1 GitHub App

The system integrates with GitHub through a GitHub App.

Responsibilities:

- Receive pull request events.
- Authenticate with GitHub using App credentials.
- Generate installation access tokens.
- Retrieve pull request metadata.
- Fetch changed files and their patches.
- Retrieve repository source files when required.
- Post review comments on pull requests.

### 3.2 LLM Integration

The LLM will analyze the changed code along with relevant contextual information.

Responsibilities:

- Identify potential bugs.
- Detect logical errors.
- Identify incorrect assumptions.
- Analyze changes against existing behavior.
- Explain potential issues.
- Suggest improvements.
- Generate structured review findings.

The LLM should not receive the entire repository by default. Context will be selected before the review request is constructed.

### 3.3 MongoDB

MongoDB will store persistent application data.

Potential data:

- Repository information.
- Installation information.
- Pull request review history.
- Review findings.
- Review status.
- User and repository configuration.

### 3.4 Redis and BullMQ

Redis and BullMQ will handle asynchronous review processing.

Responsibilities:

- Add review jobs to a queue.
- Process multiple PRs asynchronously.
- Retry failed jobs.
- Prevent long-running review operations from blocking webhook responses.

---

## 4. How the System Works

### Step 1: Pull Request Creation

A developer creates or updates a pull request on GitHub.

GitHub sends a webhook event to our Express application.

Initially, we support these pull request actions:

- opened
- synchronize
- reopened

### Step 2: Webhook Verification

The backend receives the webhook.

It verifies the request using GitHub's webhook signature and the configured webhook secret.

Invalid requests are rejected.

### Step 3: Extract Pull Request Information

The system extracts:

- Repository owner.
- Repository name.
- Pull request number.
- Installation ID.
- Head commit SHA.
- Base commit SHA.
- Pull request action.

### Step 4: GitHub Authentication

The system authenticates as a GitHub App.

It generates an installation access token using:

- GitHub App ID.
- GitHub App private key.
- Installation ID.

The token is used to access the installed repository through GitHub's API.

### Step 5: Fetch Pull Request Data

The system retrieves:

- Pull request metadata.
- Changed file names.
- File status.
- Number of additions and deletions.
- Unified diff patches.

At this stage, we fetch the diff rather than downloading the entire repository.

### Step 6: Diff Parsing

The Diff Parser processes each changed file.

It extracts:

- Added lines.
- Deleted lines.
- Unchanged surrounding lines.
- Old and new line numbers.
- Diff hunk information.

The output is converted into a structured JavaScript object.

### Step 7: Change Analysis

The system analyzes the changed code to understand what has been modified.

It identifies:

- Changed functions.
- Changed classes.
- Modified imports.
- Modified variables.
- Potentially affected functionality.

### Step 8: Dependency and Impact Analysis

The system uses AST analysis to understand relationships within the codebase.

It identifies:

- Imported modules.
- Function definitions.
- Function calls.
- Relevant dependencies.
- Potential callers of changed functions.

It does not automatically retrieve every imported or calling file.

Instead, it filters relationships based on their relevance to the changed logic.

### Step 9: Context Retrieval

The system retrieves additional code only when required.

Possible context includes:

- The complete function containing the change.
- Relevant class definitions.
- Imported dependencies.
- Function callers.
- Related validation logic.
- Relevant surrounding code.

The goal is to provide sufficient context without unnecessarily increasing the LLM input size.

### Step 10: LLM Code Review

The system constructs a structured review request containing:

- Pull request information.
- Changed code.
- Added and deleted lines.
- Relevant surrounding context.
- Dependency information.
- Review instructions.

The LLM analyzes the changes and produces structured findings.

### Step 11: Finding Validation

Before posting comments, the system validates the generated findings.

It checks:

- Whether the finding refers to actual code.
- Whether the issue is supported by the available context.
- Whether the suggested line is valid.
- Whether the finding is actionable.
- Whether the issue is sufficiently relevant to report.

### Step 12: Post Review Comments

The system posts the validated findings on GitHub.

Comments should include:

- File name.
- Relevant line number.
- Issue description.
- Severity.
- Suggested improvement.

---

## 5. System Architecture

### High-Level Architecture

```mermaid
flowchart TD
    A[Developer creates Pull Request]
    B[GitHub App]
    C[Express Webhook Server]
    D[Webhook Signature Verification]
    E[Extract PR Information]
    F[GitHub Authentication]
    G[Fetch PR Metadata and Diff]
    H[Diff Parser]
    I[Change Analysis]
    J[Dependency and Impact Analysis]
    K[Context Retrieval]
    L[LLM Review Engine]
    M[Finding Validation]
    N[Post Review Comments]
    O[GitHub Pull Request]

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F --> G
    G --> H
    H --> I
    I --> J
    J --> K
    K --> L
    L --> M
    M --> N
    N --> O
```

### Planned Background Processing Architecture

As the application grows, we will separate webhook handling from review execution.

```mermaid
flowchart TD
    A[GitHub Webhook]
    B[Express API Server]
    C[Webhook Verification]
    D[BullMQ Job Queue]
    E[Review Worker]
    F[GitHub API]
    G[Diff Parser]
    H[AST and Context Analysis]
    I[LLM Review]
    J[Finding Validation]
    K[GitHub Review API]
    L[MongoDB]
    R[Redis]

    A --> B
    B --> C
    C --> D
    D --> E
    D <--> R
    E --> F
    F --> G
    G --> H
    H --> I
    I --> J
    J --> K
    E --> L
```

---

## 6. Core Modules

| Module | Responsibility |
|---|---|
| Webhook Controller | Handle incoming GitHub events |
| Webhook Verification Middleware | Verify webhook signatures |
| GitHub Auth Service | Generate installation access tokens |
| GitHub PR Service | Fetch PR metadata and changed files |
| Diff Parser Service | Parse unified diff patches |
| AST Analysis Service | Analyze JavaScript syntax and structure |
| Dependency Analysis Service | Discover imports and code relationships |
| Context Retrieval Service | Retrieve relevant code |
| Review Service | Coordinate the review process |
| LLM Service | Communicate with the LLM |
| Finding Validation Service | Validate review findings |
| GitHub Comment Service | Post review comments |

---

## 7. Important Architectural Decisions

### Decision 1: Do Not Send the Entire Repository to the LLM

**Reason:**

- Unnecessary token consumption.
- Increased processing cost.
- Too much irrelevant information.
- Reduced focus on actual changes.

**Approach:** Start with the diff and expand context only when needed.

### Decision 2: Analyze Added, Deleted and Surrounding Code

Reviewing only added lines can miss issues caused by removing existing logic or changing existing behavior.

**Approach:** Analyze the complete change while using surrounding code to understand its impact.

### Decision 3: Use AST Instead of Regex

Regex-based analysis can produce incorrect matches when code appears inside comments or strings.

**Approach:** Use AST parsing to understand JavaScript syntax and structural relationships.

### Decision 4: Use Relevance-Based Context Retrieval

Not every dependency or caller is relevant to every change.

**Approach:** Identify relationships, evaluate their relevance and retrieve only the required code.

### Decision 5: Separate Application Responsibilities

Diff parsing, dependency analysis, context retrieval and LLM review should be separate modules.

**Reason:** Better maintainability, testability and extensibility.

### Decision 6: Use MongoDB

MongoDB is the selected database for persistent application data.

---

## 8. Development Roadmap

| Phase | Description | Status |
|---|---|---|
| 1 | Project setup and Express server | Completed |
| 2 | GitHub App configuration | Completed |
| 3 | Webhook integration and signature verification | Completed |
| 4 | GitHub App authentication | Completed |
| 5 | Fetch PR metadata and changed files | Completed |
| 6 | Diff Parser | In progress |
| 7 | AST-based code analysis | Planned |
| 8 | Dependency and impact analysis | Planned |
| 9 | Context retrieval | Planned |
| 10 | LLM integration | Planned |
| 11 | Review finding validation | Planned |
| 12 | GitHub review comments | Planned |
| 13 | MongoDB persistence | Planned |
| 14 | Redis and BullMQ integration | Planned |
| 15 | Testing, optimization and deployment | Planned |

---

## 9. Initial Project Structure

```text
ai-pr-reviewer/
│
├── src/
│   ├── config/
│   │
│   ├── controllers/
│   │
│   ├── middlewares/
│   │   └── verifyGithubWebhook.js
│   │
│   ├── routes/
│   │   └── githubWebhookRoutes.js
│   │
│   ├── services/
│   │   ├── githubAuthService.js
│   │   ├── githubPullRequestService.js
│   │   └── diffParserService.js
│   │
│   ├── scripts/
│   │   ├── testGithubAuth.js
│   │   └── testPullRequest.js
│   │
│   ├── utils/
│   │
│   ├── app.js
│   └── server.js
│
├── .env
├── .gitignore
├── package.json
└── PROJECT.md
```

The structure will evolve as additional modules are implemented.

---

## 10. Future Enhancements

Potential improvements after the initial version:

- Support multiple programming languages.
- Add static analysis and security checks.
- Analyze test coverage and test failures.
- Improve dependency and call-graph analysis.
- Add review configuration per repository.
- Prevent duplicate review comments.
- Track review quality and false-positive rates.
- Introduce caching for repeated code context.
- Support incremental reviews when a PR receives new commits.

---

## 11. Project Success Criteria

The project will be considered successful when it can:

1. Receive GitHub pull request events reliably.
2. Authenticate securely with GitHub.
3. Fetch and parse changed files.
4. Understand the impact of code changes using relevant context.
5. Identify meaningful bugs and logical issues.
6. Minimize false-positive findings.
7. Post accurate, actionable comments on GitHub.
8. Process reviews reliably without blocking webhook requests.

**Core Design Principle:**

The AI PR Reviewer should not simply read code and generate comments. It should first understand what changed, why the change matters, and which parts of the existing codebase are affected before asking an LLM to review it.