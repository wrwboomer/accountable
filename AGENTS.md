# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the whole product as it stands today. Read this first
- `docs/changes/<branch name>/`: one folder for each change, with its `intent.md` and `plan.md`. Read only the current change's folder, never the others
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: how code is written in this repo. Read it before writing code
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm run check` from the repo root before calling any work finished, and fix every failure it reports without weakening a rule. If a rule doesn't suit the code, ask first. It runs:

- gitleaks, for secrets in the git history and in the files on disk (the git-ignored `.env` is allowed)
- Prettier and ESLint for the frontend, with a complexity limit of 15 per function
- ruff format, ruff check and ty for the backend, with the same complexity limit
- `npm test`:
  - the frontend type check and unit tests (Vitest), with at least 25% coverage for now
  - the backend unit tests (pytest), with at least 80% coverage
  - the end-to-end tests (Playwright, in the installed Google Chrome)

It runs every check even when one fails, prints which passed and which failed, and exits with an error if any failed. A test left as `.only` fails the run. `npm run check:quick` leaves out the end-to-end tests, for use while working. `npm run format` fixes the formatting. The end-to-end tests use their own servers and database, so they never touch `data/accountable.db` and can run while the app is open.
