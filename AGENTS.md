# Repository Guidelines

## Beacon-QA

Beacon-QA is a runbook quality assurance and incident rehearsal platform. Its planned features include

- JWT user authentication and role management
- Runbook creation, management, quality analysis, and version comparison
- Interactive incident simulations with decision-based troubleshooting workflows
- Execution history, performance tracking, and an analytics dashboard

## Development Rules

Keep the React + Vite frontend separate from the Node.js + Express backend. Use Mongoose for MongoDB access. Organize features into maintainable modules so tests can exercise simulation and scoring logic independently of HTTP requests and database connections.

Preserve working code and limit edits to the task. Validate all inputs, handle failures explicitly, and return actionable errors without exposing secrets. Load secrets from server-side environment variables. Explain significant architectural changes and their trade-offs in the pull request.

## Project Structure

The Node.js package lives in `server/`. Its `package.json` declares Express, Mongoose, CORS, and dotenv. The lockfile pins dependency versions. Keep generated dependencies in `server/node_modules/` out of version control.

Both launch scripts expect `server/server.js`, while the package's `main` field points to `server/index.js`. Neither file is present. When implementing startup, use `server.js` for the launch scripts and review whether the package needs a separate import entry point.

## Development Commands

Run these commands from `server/` with Node.js and npm installed.

- `npm ci` installs dependencies from `package-lock.json` and replaces the existing dependency directory.
- `npm run dev` starts the server with nodemon and restarts it when files change.
- `npm start` runs the server directly with Node.js.

Both launch commands require `server.js`. No build script is configured.

## Coding Style and Naming

Use ES modules (`import` and `export`) and include file extensions in relative imports. Follow the manifest's two-space indentation. For new code, use camelCase for functions and variables and PascalCase for Mongoose models. No formatter or linter is configured.

## Testing

`npm test` currently runs a placeholder that exits with an error. There is no configured test framework or coverage threshold. For the first tests, use Node's built-in test runner, place files under `server/test/` with names such as `startup.test.js`, and run `node --test` from `server/`. Update the npm test script when adding the suite. Use an isolated database for integration tests.

## Commits and Pull Requests

This checkout has no Git history to establish a commit convention. Use short imperative subjects such as `Add Express startup checks`. In pull requests, describe the behavior change, link related issues, and list verification commands and results. For API changes, include an example request and expected response. Document required environment variables without sharing credentials.