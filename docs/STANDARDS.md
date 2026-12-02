# Standards

How I want code written in this repo.

## What I like

- Plain names that say what a thing is, with the unit where there is one: `value_usd`, `probability_pct`, `close_date`.
- Small functions that do one job, with the business rules kept apart from the database and the screens.
- One source for each fact. The stages, for example, are defined once and everything else reads them from there.
- Type hints on every Python function in the app, and strict TypeScript with no `any`.
- Constants with a name, and a comment saying where the number comes from or what it assumes.
- Comments that say why, in plain English. The code already says what.
- Well-known libraries instead of custom code, when one does the job well.

## What I won't accept

- Errors hidden to make a failure go away: a broad `except`, an empty `catch`, a silenced warning, a retry that covers up a bug, or a skipped test.
- A fix made before the cause is known. Show the evidence first, then fix the cause.
- Features, dependencies, refactors or cleanup that the change didn't ask for.
- Numbers rounded before the final display, or mixed units inside a calculation.
- Raw SQL, or SQLite-only code outside `backend/db.py`.
- Passwords, keys or personal data in the code, the tests or the git history. The sample data is invented.
- Emojis, or symbols used as icons, in code, comments, messages or docs.
- Gradients, or a colored border on one side of an element.

## What good looks like

- Someone new can follow the code on the first read.
- Every change to a rule or a calculation comes with a test, and every bug fix comes with a test that failed first.
- Edge cases are handled on purpose: no data, zero values, the first and last day of a range, and a failed request.
- When something fails, the user sees a short message that says what happened and what to do next.
- The wording is plain American English, with dates like December 2, 2026 and money like $125,000.
- `docs/spec.md` matches what the code does.
