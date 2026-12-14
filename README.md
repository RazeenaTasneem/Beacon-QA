# Beacon-QA

**Frigga Cloud Software Developer Intern technical assessment**

Beacon-QA is a MERN application for writing incident response runbooks, checking their completeness and rehearsing them step by step.

## Problem statement

During an incident, a responder needs to know what to do and how to tell whether it worked. Missing instructions or unclear outcomes can stall recovery. Beacon-QA lets teams inspect a procedure before use, record where a rehearsal gets blocked and revisit earlier versions after edits.

## Features

- Create, view, edit and delete runbooks. Record the service, category, description, draft or published status and ordered troubleshooting steps.
- Select **Analyze Quality** to score a saved runbook. Four checks earn 25 points each. The runbook needs at least three steps, every step needs a title, every step needs an instruction and every step needs an expected outcome. Empty runbooks score zero. Failed checks include suggestions.
- Expand previous versions to inspect their metadata and steps.
- Select **Start Simulation** on a runbook with steps. Record **Completed** or **Blocked** for each step. Any blocked step makes the overall result **Blocked**.
- Review saved simulation reports, completed and blocked counts, and recent activity.

## Architecture and technologies

| Directory | Role |
| --- | --- |
| [client](client/) | React application served by Vite during development. The browser sends requests to `/api`. |
| [dashboard](dashboard/) | Separate React and Vite workspace for staging frontend changes. Running the client does not require a second frontend process. |
| [server](server/) | Node.js and Express API. Mongoose handles MongoDB persistence. dotenv loads local configuration. |

Vite forwards `/api` to `http://127.0.0.1:5000`. The server connects to MongoDB before listening. Express mounts the runbook routes at `/api/runbooks`. [Quality scoring](server/quality.js) and [simulation summaries](server/simulation.js) are independent of HTTP and database access.

### Dashboard staging workflow

From the repository root, run `npm ci --prefix dashboard` and `npm --prefix dashboard run dev` to work on the staged UI. Stop the client first to reuse port 5173.

Run `node dashboard/apply.mjs` to list pending files without writing. Review the list and preserve any client-only edits. When ready, `node dashboard/apply.mjs --apply` copies changed files from the script’s fixed list into `client/`, overwriting their destinations. Run the preview again and inspect the Git diff.

## Local setup

Use Node.js with npm (Node 24 was used for the server checks) and a running local MongoDB instance or an accessible MongoDB Atlas development database. Run commands from the repository root unless indicated otherwise.

```sh
npm ci --prefix server
npm ci --prefix client
```

### Environment variables

Copy [server/.env.example](server/.env.example) to `server/.env` if you do not already have one. The example supplies only `PORT`. Add the required `MONGODB_URI`. For a local MongoDB instance, use the following settings.

```dotenv
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/beacon_qa
```

For Atlas, use your private development connection string in `server/.env`. Keep credentials out of Git and the browser. The server ignores `.env` in Git. Keep port 5000 to match the Vite proxy.

### Run locally

In one terminal, start the API with automatic restarts.

```sh
npm --prefix server run dev
```

For normal startup, use `npm --prefix server start`. Open [the health endpoint](http://localhost:5000/api/health) and check for `"status": "ok"`. If startup fails, check that MongoDB is reachable and the URI is set.

In a second terminal, start the frontend.

```sh
npm --prefix client run dev
```

Open [http://localhost:5173](http://localhost:5173) when Vite is ready.

## Testing

In PowerShell, run the server suite with the optional Atlas path disabled.

```powershell
$env:RUNBOOK_ATLAS_TEST='0'
npm.cmd --prefix server test
```

On macOS or Linux, use `RUNBOOK_ATLAS_TEST=0 npm --prefix server test`. Only enable `RUNBOOK_ATLAS_TEST=1` with an isolated test environment and a dedicated test connection.

The [Node test suite](server/test/) covers health and CORS, JSON errors, database startup and error sanitization, quality scores, input validation, runbook lifecycle, version conflicts, recent activity, simulation outcomes, history and reports.

| Check | Command from the repository root |
| --- | --- |
| Focused scoring and runbook tests | `node --test server/test/quality.test.js server/test/runbooks.test.js` |
| Client lint | `npm --prefix client run lint` |
| Client production build | `npm --prefix client run build` |

After installing dashboard dependencies, run the activity rendering test from its package directory.

```sh
cd dashboard
node --test activity.test.mjs
```

## Demonstration

1. Create a runbook with two steps. Give each a title, instruction and expected outcome. Save and select **Analyze Quality**. The expected score is 75/100.
2. Add a complete third step and save. Check the previous version and analyze again. The expected score is 100/100.
3. Start a simulation, mark one step **Blocked** and complete the others. Finish and open the saved report to review the blocked step.

## Screenshots

### Runbook Quality Analysis

Shows the runbook quality score of **100/100**, with all four quality checks passing.

![Runbook Quality Analysis](docs/screenshots/runbook-quality-check.png)

### Simulation History

Shows two saved simulation outcomes: one **Completed** and one **Blocked**.

![Simulation History](docs/screenshots/simulation-history.png)

## AI development experience

Code0 assisted with repository inspection, verification and README preparation. The following checks were performed during documentation work.

| Activity | What Code0 helped with | Independent check and outcome |
| --- | --- | --- |
| Startup configuration | Traced how the API starts. | Comparing the environment example with `server/config/db.js` revealed the required URI missing from the template. Setup now includes it. |
| Quality scoring | Identified the scoring rules. | Cross-checking the implementation against `quality.test.js` and the UI confirmed the four checks used in the demo. |
| Dashboard synchronization | Identified the copy direction and overwrite behavior. | Reading `dashboard/apply.mjs` and running its preview showed no pending files in the inspected checkout. |
| Backend verification | Located the test script and optional database flag. | Running the suite on `main` at `109e5e0` with Atlas disabled produced 24 passes and zero failures. This run did not verify live Atlas connectivity or browser behavior. |

## Known limitations

- The score measures structural completeness. It cannot establish that an instruction is safe or will resolve an incident.
- Rehearsals follow a fixed sequence and rely on user-reported outcomes. They do not execute commands against infrastructure.
- The API has no user authentication or role enforcement. Use an isolated development environment.
- Version history presents saved snapshots. Comparing changes requires manual inspection.
