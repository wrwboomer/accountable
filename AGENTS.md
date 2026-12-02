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

Run `npm test` from the repo root before calling any work finished, and fix every failure it reports. It runs:

- the frontend type check and unit tests (Vitest)
- the backend unit tests (pytest)
- the end-to-end tests (Playwright, in the installed Google Chrome)

It runs all three even when one fails, prints which passed and which failed, and exits with an error if any test failed. A test left as `.only` fails the run. The end-to-end tests use their own servers and database, so they never touch `data/accountable.db` and can run while the app is open.
