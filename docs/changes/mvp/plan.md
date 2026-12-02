# Plan: building the Accountable MVP

This plan builds what `docs/spec.md` describes, within the constraints in `docs/intent.md` and the stack in `docs/TECH_STACK.md`. Where this plan and the spec disagree, the spec wins. If the build shows the spec is wrong, the spec is fixed first and the build follows it.

The work runs in nine phases. Each phase ends with `npm test` passing and a commit point. At each commit point the builder proposes a commit and waits for approval before committing.

Every requirement in the spec has an ID, such as [BR-2]. Each phase lists the IDs it builds under **Delivers**, and the table at the end of Proof traces every ID to its phases and the tests that prove it.

## 1. Files that change

Nothing exists yet apart from the docs, so almost every file is new. `README.md` stays as it is.

### Repo root

| File | New or changed | What it holds |
|---|---|---|
| `package.json` | New | npm workspaces (`frontend`), `@playwright/test` as a dev dependency, and the scripts: `dev`, `test`, `seed`, plus `test:frontend`, `test:backend` and `test:e2e`, which `test` runs in that order. It runs all three even when one fails, then exits with an error if any test failed. |
| `package-lock.json` | New | Locked npm versions |
| `pyproject.toml` | New | Python 3.12 project: FastAPI, Uvicorn, SQLAlchemy, email-validator; dev dependencies pytest, HTTPX and Ruff; pytest settings (tests in `backend/tests`, repo root on the import path); Ruff settings |
| `uv.lock` | New | Locked Python versions |
| `.python-version` | New | `3.12` |
| `.gitignore` | Changed | Adds `data/`. Database files are already ignored. |
| `scripts/dev.mjs` | New | The one-command start described under "Running it" in the spec. Node built-ins only. |

The npm scripts:

| Script | Runs |
|---|---|
| `npm run dev` | `node scripts/dev.mjs` |
| `npm run seed` | `uv run python -m backend.seed`. `npm run seed -- --yes` passes `--yes` through. |
| `npm run test:frontend` | Type check, then Vitest, in the frontend workspace |
| `npm run test:backend` | `uv run pytest` |
| `npm run test:e2e` | `playwright test -c e2e` |
| `npm test` | The three above, in order |

### Backend: `backend/`

`backend` is a Python package imported as `backend.*` from the repo root.

| File | What it holds |
|---|---|
| `__init__.py` | Empty |
| `config.py` | Reads `ACCOUNTABLE_DB_PATH`, `ACCOUNTABLE_TODAY` and `ACCOUNTABLE_TEST_MODE`. Provides `today()`, and `now()`, which uses today's date from `ACCOUNTABLE_TODAY` when it's set, so every timestamp agrees with "today" in tests. |
| `tables.py` | SQLAlchemy Core tables, check constraints and indexes from the spec's Data model |
| `db.py` | Creates the engine, turns on foreign keys, WAL mode and a busy timeout on every connection, and on startup creates the tables and loads the sample data only if `app_meta` doesn't exist yet |
| `rules.py` | The six stages, their order, usual probabilities, and which are open or closed: the backend's single source for stage facts. Also pure functions with no database access: the effects of a stage change (probability, close date, saved date, contact status, whether to record a change), the defaults for a new deal, and the late and follow-up tests |
| `schemas.py` | Pydantic request models. Responses are plain dictionaries built in the repos, and `frontend/src/lib/types.ts` describes them. |
| `repos/organizations.py`, `repos/contacts.py`, `repos/deals.py`, `repos/activities.py` | Reads and writes for each record type, including search, sort, paging, filters, delete checks and deletes, each write in one transaction. `repos/deals.py` also holds the "reached a stage" query, which the Deals `reached` filter and the dashboard funnel share, so the two always agree. |
| `repos/timeline.py` | The deal, contact and organization timelines and the dashboard's recent activity, with cursor paging |
| `repos/pipeline.py` | Board cards by stage in position order, and card moves with position renumbering |
| `repos/dashboard.py` | Every dashboard figure: band figures, monthly won and lost value and counts, open pipeline by stage, funnel, follow-ups, recent activity |
| `routes/meta.py`, `routes/organizations.py`, `routes/contacts.py`, `routes/deals.py`, `routes/activities.py`, `routes/pipeline.py`, `routes/dashboard.py`, `routes/data.py` | The endpoints in the spec's API table |
| `routes/test_support.py` | `POST /api/test/reset`, mounted only when `ACCOUNTABLE_TEST_MODE=1` |
| `main.py` | The FastAPI app: routers, the handler that turns validation errors into the spec's `{"detail": [{"field", "message"}]}` shape, and database setup on startup. Routes raise FastAPI's own `HTTPException` for 404 and 409. |
| `sample_data.py` | The sample data, generated from a fixed random seed with dates counted from `today()` |
| `large_data.py` | The large data set: 5,000 of each record, with stage histories |
| `seed.py` | The `npm run seed` command: the warning, the `yes` prompt, `--yes`, and the replacement in one transaction |
| `tests/` | The backend tests listed under Proof |

### Frontend: `frontend/`

| File or folder | What it holds |
|---|---|
| `package.json`, `tsconfig.json`, `index.html` | The Vite React TypeScript app |
| `vite.config.ts` | React and Tailwind plugins; port from `ACCOUNTABLE_WEB_PORT` (default 5173, strict); `/api` forwarded to `ACCOUNTABLE_API_PORT` (default 8000); Vitest settings |
| `src/main.tsx`, `src/App.tsx` | Start-up, React Router routes, TanStack Query provider, toasts |
| `src/index.css` | Tailwind, the brand tokens from the spec's Colors, Type and Shape tables, and the `@fontsource` imports |
| `src/lib/api.ts` | Fetch wrapper: JSON, field errors, 404 and 409 |
| `src/lib/types.ts` | TypeScript types for the API's requests and responses, written by hand to match the API |
| `src/lib/queries.ts` | Query keys and hooks, and which queries each change refreshes. `/api/meta` is loaded once at start-up. |
| `src/lib/format.ts` | Money (`$125,000`, `$1.2M`), percentages, dates (`Dec 4, 2026`, `November 30, 2026`), relative times, follow-up due labels |
| `src/lib/stages.ts` | Stage and status colors: the one place for Decision 1. Their names, order and usual probabilities come from `/api/meta`, so the backend stays the only source for those. |
| `src/lib/tableState.ts` | Table search, sort, page and filters to and from the address |
| `src/components/ui/` | shadcn/ui components, restyled to the brand: button, input, textarea, label, select, checkbox, dialog, alert dialog, dropdown menu, popover, calendar, command (for pickers), tooltip, toaster |
| `src/components/layout/` | `TopBar`, `SettingsMenu` (Start fresh), `PageHeader`, `NotFound`, loading placeholders |
| `src/components/` | `DataTable.tsx` (the table, with TanStack Table, and its search box), `Pagination.tsx`, `FilterChips.tsx` (which words each chip itself), `EmptyState.tsx`, `chips.tsx` (`StageChip`, `StatusChip`, `LateChip`), `Timeline.tsx` (the timeline and its entries), `DeleteDialog.tsx` (every delete dialog, including the organization one that moves or deletes its deals), and `deleteWording.ts` (the dialog sentences from the delete-check counts) |
| `src/components/forms/` | `OrganizationForm`, `ContactForm`, `DealForm`, `ActivityForm`, `OrganizationPicker`, `ContactPicker`, `DatePicker`, and `dealFormRules.ts`: what the deal form fills in when the stage or organization changes (Decision 9) |
| `src/pages/` | `DashboardPage`, `OrganizationsPage`, `OrganizationPage`, `ContactsPage`, `ContactPage`, `DealsPage`, `DealPage`, `PipelinePage` |
| `src/features/dashboard/` | `MidnightBand`, `RevenueChart` and `WonLostChart` (Recharts), `PipelineByStage`, `SalesFunnel` (drawn by hand, since Recharts has no funnel of this shape), `FollowUps`, `RecentActivity`, `GetStarted`, and `drilldown.ts`: the Deals table address for each dashboard click |
| `src/features/pipeline/` | `BoardBand`, `Board`, `Column` (TanStack Virtual), `DealCard`, `useBoardDragDrop` (Pragmatic drag and drop: drop targets, the drop line, auto-scroll, and turning a drop into a move), and `pipelineTotals.ts`: board and column totals from the cards in memory |
| `src/**/*.test.ts(x)` | The frontend tests listed under Proof |

### End-to-end tests: `e2e/`

| File | What it holds |
|---|---|
| `playwright.config.ts` | Installed Google Chrome (`channel: 'chrome'`), one worker, and two web servers: the backend on port 8001 and the frontend on port 5174, with `ACCOUNTABLE_DB_PATH` pointing at a file in the system temp folder, `ACCOUNTABLE_TODAY=2026-11-30` and `ACCOUNTABLE_TEST_MODE=1` |
| `fixtures.ts` | Resets the test database through `/api/test/reset` before each test, with the sample data unless a test asks for the empty or large data set, sets the browser clock to the same fixed date, and fails any test that logs a browser console error |
| `*.spec.ts` | The end-to-end tests listed under Proof |

### Docs

| File | Change |
|---|---|
| `docs/STATUS.md` | Updated at the end of each phase. At the end it says how to install, run, reset and test the app. |
| `docs/spec.md` | Unchanged, unless the build finds a mistake in it |

## 2. Order of work

The phases build from the bottom up: commands, then data, then rules, then screens. The riskiest piece, drag and drop on a long virtualized column, is tried out at the start of Phase 5, before the screens that depend on it.

### Phase 1: Skeleton and the three commands

1. Create `pyproject.toml` with `uv init --bare`, set Python 3.12, and add packages with `uv add` and `uv add --dev`.
2. Create the Vite React TypeScript app in `frontend/`, the root `package.json` with the workspace and scripts, and add `data/` to `.gitignore`.
3. Backend: `main.py`, `config.py` and `rules.py` (only the stage facts for now), with `GET /api/meta` returning today's date, the stages with their usual probabilities, the statuses and the activity types.
4. Frontend: a placeholder page that shows today's date from `/api/meta`, using the brand fonts.
5. Write `scripts/dev.mjs`:
   - check Node 24 or later and `uv`, with clear messages if either is missing
   - run `npm install` when needed
   - check that ports 8000 and 5173 are free
   - start both servers, wait for `/api/meta` to answer, then print the address and open the browser (`open` on Mac, `start` on Windows, `xdg-open` on Linux)
   - stop both servers on Ctrl+C
6. Set up the three test runners and the Playwright config and fixtures. The first tests are `test_meta.py` for the backend and one smoke test each for the frontend and end to end.

**Delivers:** D3, D4, D11, RUN-1, RUN-3 to RUN-5, BR-1, API-4, TS-1 to TS-3, LIB

**Done when:** a fresh clone runs `npm run dev`, the browser opens on the placeholder showing today's date, Ctrl+C stops both servers, a busy port gives a clear message, and `npm test` runs all three suites and passes.

**Commit point:** "Add project skeleton and commands".

### Phase 2: Database, sample data, seed and Start fresh

1. `tables.py` and `db.py`: every table, constraint and index; foreign keys, WAL and busy timeout on every connection; tables and sample data created only for a new database.
2. `sample_data.py`: the spec's counts and rules, from a fixed seed, with dates counted from `today()`.
3. `large_data.py`: 5,000 of each record.
4. `seed.py` and `npm run seed`: prompt, `yes`, `--yes`, and the replacement in one transaction.
5. `POST /api/data/clear` (Start fresh) and `POST /api/test/reset` (test mode only).
6. Backend tests for sample data, the seed command (including while the app is running), Start fresh, first start, and restarts, plus `test_portability.py`, which checks from here on that the code only uses queries Postgres can also run.

**Delivers:** SCOPE, RUN-2, RUN-4, RUN-5, DM-1 to DM-8, BR-10, API-12, API-13, SD-1, SD-2, TS-1

**Done when:** the new tests pass; deleting `data/` and starting the app recreates the sample data; `npm run seed` asks first and works.

**Commit point:** "Add database, sample data and seed command".

### Phase 3: Business rules and the record API

1. The stage-change rules in `rules.py`, with table-driven tests written first, one row per kind of stage change.
2. `schemas.py`, and the validation error handler in `main.py`.
3. Organizations: create, read (with the figures: open pipeline, expected revenue and revenue won to date), update, unique names, delete check, delete (refused with 409 while deals remain).
4. Contacts: create, read, update (status changes recorded; main contact cleared on an organization change), delete check, delete.
5. Deals: create (defaults; created as Won or Lost), read, update (stage rules, with a stage change putting the deal at the top of its new column; main contact rules), delete check, delete.
6. `POST /api/deals/{id}/move`, with position renumbering in the affected columns.
7. Activities: create, update (including done, and clearing done when the follow-up date is removed), delete.
8. Backend tests for all of the above.

**Delivers:** D5, D6, D9, D10, SCOPE, DM-1 to DM-6, BR-2 to BR-7, BR-9, API-1, API-5, API-9, TS-1

**Done when:** every rule in the spec's Business rules section has a passing test.

**Commit point:** "Add business rules and record API".

### Phase 4: Lists, timelines, pipeline and dashboard API

1. List endpoints: search, sort (case-insensitive, stage order, stable by id), paging, the contacts status counts, and the Deals filters (`stage`, `close_from`, `close_to`, `reached`, `stopped_at`). The `reached` and `stopped_at` filters use one query in `repos/deals.py`, which the dashboard funnel also uses.
2. `GET /api/industries`.
3. Timelines for deals, contacts and organizations, following Decision 7, with cursor paging.
4. `GET /api/pipeline`: open deals, plus Won and Lost closed in the past 90 days, with card fields only.
5. `GET /api/dashboard`: every figure the dashboard shows, in one response.
6. Performance tests against the large data set. Fix slow queries now, before any screen depends on them.

**Delivers:** D7, D8, D12, SCOPE, BR-6 to BR-8, API-2, API-3, API-6 to API-8, API-10, API-11, SCR-20 to SCR-26, PF-1, PF-4, TS-1

**Done when:** every endpoint in the spec's API table exists and is tested, and every response time target is met.

**Commit point:** "Add lists, timelines, pipeline and dashboard API".

### Phase 5: Frontend foundation

1. **Drag-and-drop trial.** Build one virtualized column with Pragmatic drag and drop, add a Playwright test that drags a card to a chosen place, and confirm the drop position is right when the column holds 1,000 cards. If this fails, stop and settle the approach before going further (see Risks).
2. Brand tokens in `index.css` from the spec's Colors, Type and Shape tables; fonts from `@fontsource`.
3. Add and restyle the shadcn/ui components.
4. App shell: top bar, routes, Settings menu with Start fresh, Not found page, toasts, loading placeholders.
5. `lib/`: api, types, queries, format, stages, tableState.
6. Shared components: `DataTable`, `Pagination`, `FilterChips`, `EmptyState`, chips, `DeleteDialog` with `deleteWording.ts`, `Timeline`, `TimelineEntry`.
7. Forms and pickers, with field errors from the API shown under each field, and `dealFormRules.ts` beside `DealForm`.
8. Frontend unit tests for `lib/`, the shared components and the deal form.

**Delivers:** D1, D2, D3, D6, D9, BR-1, BR-8 to BR-10, SCR-1, SCR-2, SCR-9, SCR-10, SCR-13, SCR-18, SCR-28, VD-1 to VD-4, PF-3, TS-2, TS-3, LIB

**Done when:** the shell and shared parts render correctly with the brand look, and their tests pass.

**Commit point:** "Add frontend foundation".

### Phase 6: Tables and record pages

1. Organizations table and page, including the delete dialog that moves or deletes the remaining deals.
2. Contacts table with the status filter, and the contact page.
3. Deals table with the Stage menu, the Close date range and filter chips, and the deal page with its stage track.
4. Logging, editing and deleting activities from contact and deal pages; marking follow-ups done in timelines.
5. Empty states: each table with no records, the Deals table with no organizations, and empty timelines and lists on record pages.
6. End-to-end tests for organizations, contacts, deals and activities.

**Delivers:** D5, D7, D12, BR-7 to BR-9, SCR-2 to SCR-10, SCR-30, TS-3

**Done when:** the e2e tests for criteria 2, 3 and 5 pass.

**Commit point:** "Add tables, record pages and activities".

### Phase 7: Pipeline board

1. The figures band, six columns, card design from mockup B, and virtualized columns.
2. Dragging: the drop line, the column tint, reordering within a column, moving across columns, and auto-scroll.
3. Saving on drop with an optimistic update. On failure, put the card back and show an error. Show the "now a customer" message on Won.
4. Board and column totals worked out in the browser from the cards in memory, in `features/pipeline/pipelineTotals.ts` with its unit tests.
5. Clicking a card without dragging opens the deal's page.
6. Adding a deal from a column.
7. Empty states: no organizations, and organizations but no deals.
8. End-to-end tests for the pipeline.

**Delivers:** D1, D6, BR-3, SCR-11 to SCR-18, SCR-30, VD-1, PF-3, TS-2, TS-3

**Done when:** the e2e tests for criterion 4 pass.

**Commit point:** "Add pipeline board".

### Phase 8: Dashboard and drill-down

1. The Midnight band with its figures and the revenue chart.
2. Follow-ups, Open pipeline by stage, Won and lost by month, Sales funnel and Recent activity.
3. Drill-down: every figure and chart part opens the Deals table with filters set (`features/dashboard/drilldown.ts`, with its unit tests), and can be reached with Tab and opened with Enter, with a label for screen readers.
4. The Get started panel and empty chart states.
5. End-to-end tests for the dashboard and drill-down.

**Delivers:** D1, D8, D12, BR-7, SCR-19 to SCR-29, VD-1, VD-5, TS-2, TS-3, LIB

**Done when:** the e2e tests for criteria 1 and 6 pass, and the dashboard matches the mockup by eye.

**Commit point:** "Add dashboard and drill-down".

### Phase 9: Empty-state and speed tests, and the final check

1. End-to-end test for Start fresh and every screen with no data.
2. End-to-end performance test against the large data set; fix anything slow.
3. Screenshot each screen with Playwright and compare it with `docs/mockups/option-b-midnight.png` by eye.
4. Run `uv run ruff check .` and `uv run ruff format .`.
5. The by-hand walk-through under Proof, in Chrome, Edge, Safari and Firefox.
6. Update `docs/STATUS.md` with how to install, run, reset and test, and what's done.

**Delivers:** RUN-6, PF-2, TS-3, TS-4

**Done when:** every item under Proof passes.

**Commit point:** "Finish MVP: final tests and status".

## 3. Risks

Ordered from most to least likely to cause trouble.

1. **Drag and drop on long, virtualized columns (the riskiest step).**
   - **Why:** cards outside the visible area don't exist on the page, so working out "dropped above which card" needs care. The browser's own drag events also behave a little differently in each browser.
   - **Mitigation:**
     - Try it first, at the start of Phase 5, with a Playwright test.
     - Send `before_deal_id` (the card dropped above) rather than a row number, so cards that aren't drawn don't matter.
     - Playwright supports the browser's own drag events in Chrome, which keeps the board testable.
   - **Fallback:** if the trial fails, show the first 200 cards of a column with a "Show more" button, and get your approval for that change to the spec.

2. **Brand-new major versions.**
   - **Why:** the current releases include TypeScript 7, React Router 8, TanStack Table 9, Vite 8 and Vitest 5. Examples, shadcn/ui components and other tools may still expect the previous majors.
   - **Mitigation:**
     - The lock files pin exact versions.
     - Phase 1 proves the toolchain end to end.
     - If a new major blocks progress, drop that one package to its previous major and note it in `docs/STATUS.md`.

3. **Stage rules.**
   - **Why:** closing a deal saves its expected date and reopening restores it. Form edits and board moves differ, and deals created as Won or Lost have their own case. The rules are easy to get subtly wrong.
   - **Mitigation:**
     - All of this lives in pure functions in `rules.py`, tested row by row before any endpoint uses them.
     - The form's preview in `components/forms/dealFormRules.ts` has its own tests against the same cases.

4. **Dates, "today" and time zones.**
   - **Why:** "today" is a local date, timestamps are stored in UTC, and months are calendar months. Tests that pass today could fail near midnight or at a month end.
   - **Mitigation:**
     - One `today()` and one `now()` in `config.py` serve the whole backend.
     - The tests fix the date with `ACCOUNTABLE_TODAY`, and the e2e fixture sets the browser clock to the same date, so relative times ("2 hours ago") agree.
     - Unit tests cover month ends and the follow-up and late edges.

5. **Speed with 5,000 records.**
   - **Why:** several things could be slow: "contains" searches across joined names, timeline queries that combine several tables, a board with thousands of cards, and the funnel's stage-history count.
   - **Mitigation:**
     - The indexes from the spec.
     - Paging done by the database.
     - Card-only fields for the pipeline, and virtualized columns.
     - Response times measured in Phase 4, before any screen depends on them.

6. **The one command on Windows and Linux.**
   - **Why:**
     - Starting `npm` and `uv` from Node works differently on Windows.
     - Opening the browser needs a different command on each system.
     - Ctrl+C must stop both servers, including any processes they start.
   - **Mitigation:**
     - `scripts/dev.mjs` handles each system.
     - It uses no shell features.
     - It stops the whole process group.
   - **Gap:** this build runs on a Mac, so Windows and Linux need checking by hand on those systems before the MVP is called done.

7. **SQLite behavior.**
   - **Why:** SQLite ignores foreign keys unless every connection turns them on. If one connection doesn't, deletes leave orphan records with no error. Running the seed command while the app is open can also collide with the server's writes.
   - **Mitigation:**
     - The connection setup in `db.py` turns on foreign keys, WAL mode and a busy timeout for every connection.
     - A test checks that foreign keys are on.
     - The delete tests check that linked records were kept, cleared or deleted as the spec says.

8. **The funnel and the "reached" filter disagreeing.**
   - **Why:** if the dashboard and the Deals table count "reached" differently, clicking a funnel stage shows a different number of deals than the funnel did.
   - **Mitigation:**
     - Both use the one query in `repos/deals.py`.
     - A backend test checks that the filter's count equals the funnel's for every stage.
     - An e2e test checks the same on screen.

9. **Chart limits.**
   - **Why:**
     - Recharts draws won-above, lost-below bars only if lost values are sent as negative numbers.
     - It doesn't make chart parts reachable by keyboard.
     - It has no funnel of the shape the spec asks for.
   - **Mitigation:**
     - Lost values are passed as negatives, with axis labels showing positive amounts.
     - Each clickable chart part gets a focusable, labeled link.
     - The funnel is a small, tested component drawn by hand. It's the one place that doesn't use a library, because no popular library draws this shape.

10. **Tests touching real data.**
    - **Why:** a mistake in the test setup could reset `data/accountable.db`.
    - **Mitigation:**
      - The reset endpoint only exists when `ACCOUNTABLE_TEST_MODE=1`.
      - The e2e config always sets its own database path.
      - Backend tests use temporary files.
      - The seed command always asks unless `--yes` is given.

11. **Slow end-to-end suite.**
    - **Why:** the e2e tests share one test database, so they run one at a time.
    - **Mitigation:** none needed for the MVP. Running them in parallel, with a server and database per worker, is an optional later improvement.

12. **Drifting from the chosen look, or from the scope.**
    - **Why:** small differences in spacing, color or type add up. Each phase may also be tempted to add "small" extras.
    - **Mitigation:**
      - The brand tokens come straight from the spec's tables.
      - Phase 9 compares screenshots with mockup B.
      - Nothing outside the spec is built. Ideas go in `docs/STATUS.md` for later.

## 4. Proof

The MVP works when all of the following pass.

**Commands:**

- `npm test` passes. It runs the frontend type check and unit tests, the backend tests, and the end-to-end tests, and fails if any test fails.
- `uv run ruff check .` reports no problems, and `uv run ruff format .` changes nothing.

### Backend unit tests (`backend/tests/`, pytest)

Each test uses its own temporary database and a fixed "today".

| File | What it proves |
|---|---|
| `test_meta.py` | `GET /api/meta` returns today's date from `ACCOUNTABLE_TODAY`, the six stages in order with their usual probabilities, the three statuses and the three activity types |
| `test_rules.py` | Every kind of stage change, one row each: <ul><li>probability set to the stage's usual figure, or kept when given</li><li>a hand-set probability kept until the next move</li><li>close date saved on closing and restored on reopening</li><li>Won to Lost</li><li>reopening with no saved date</li><li>a deal created as Won or Lost</li><li>the late and follow-up tests at their edges: yesterday, today, 7 days and 8 days away</li></ul> |
| `test_organizations_api.py` | Create, read, update; unique names, ignoring case and spaces; field errors in the spec's shape; 404 for a missing record; the detail's open pipeline, expected revenue and revenue won to date; `GET /api/industries` lists each industry in use once |
| `test_contacts_api.py` | Create, update, status counts; a status change recorded on a hand change, and none on create; main contact cleared on the old organization's deals when the contact's organization changes |
| `test_deals_api.py` | Create defaults; a deal created as Won makes its contact a customer; stage rules through PATCH; a main contact from another organization refused; main contact cleared when the deal's organization changes; Won makes the contact a customer with one status entry, and none if already a customer; a stage change through PATCH puts the deal at the top of its new column; editing other fields leaves the stage, probability, close date and contact status as they were |
| `test_activities_api.py` | Exactly one of contact or deal required; marking done; removing the follow-up date clears done; an activity can't be moved to another record |
| `test_moves.py` | `POST /move` within a column and across columns, at the top, middle and bottom; positions stay in order after many moves; the stage rules applied once per move |
| `test_deletes.py` | An organization with deals refused (409); an organization's contacts kept with no organization; a contact's deals kept with no main contact; the contact's activities and status changes deleted, and activities on their deals kept; a deal's activities and stage changes deleted; foreign keys turned on |
| `test_lists.py` | Search, sort (case, stage order, ties by id) and paging on every list; contacts status filter; Deals filters with several stages, a close date range with both ends included, and `reached` |
| `test_timelines.py` | The entries for each record type per Decision 7, newest first with ties by id; deal activities on the main contact's and organization's timelines; activities following a change of main contact; cursor paging |
| `test_pipeline.py` | Open deals, plus only Won and Lost deals closed in the past 90 days; card order; card fields only |
| `test_dashboard.py` | Every figure against a small hand-built data set: revenue won, open pipeline, expected revenue, win rate (including none closed), monthly won and lost values and counts adding up to the totals, open pipeline by stage, follow-ups (overdue and next 7 days, sorted, done ones left out), and the 10 newest entries |
| `test_funnel.py` | Reached stages for open, Won and Lost deals, including a skipped stage; the funnel's past-12-months scope; each stage split into moved on, still open and lost; the `reached` and `stopped_at` filters' counts equal the funnel's for every stage |
| `test_start_fresh.py` | Start fresh empties every record table and keeps `app_meta`; a new app on that database stays empty; a new database gets the sample data; data written by one app instance is there when a second instance opens the same file |
| `test_seed_cli.py` | Run as `uv run python -m backend.seed`: `yes` (any case) replaces the data; anything else prints "Cancelled. Nothing was changed." and changes nothing; `--yes` skips the question; with an app instance open on the same database, as when the app is running, `--yes` succeeds and the app then serves the sample data |
| `test_sample_data.py` | The spec's counts and rules:<ul><li>15, 40, 35 and 80 records</li><li>stage and status mix</li><li>value range and spread</li><li>wins in at least 9 of 12 months</li><li>4 wins and 2 losses in the past 90 days</li><li>3 late deals</li><li>Won deals' contacts are customers</li><li>stage histories fit, with one deal that skipped a stage</li><li>3 open deals with a hand-set probability</li><li>all but 2 deals with a main contact</li><li>about 10 status changes</li><li>the activity mix: about 30 calls, 25 emails and 25 notes, about 45 on deals and 35 on contacts</li><li>follow-up mix</li><li>`.example` domains and 555-01xx numbers</li><li>the same data on every run</li></ul> |
| `test_performance.py` | With the large data set: each list request under 200 ms, the dashboard under 300 ms and the pipeline under 500 ms, measured as the median of several calls |
| `test_portability.py` | The code only uses what Postgres can also run: no raw SQL (`text()`) anywhere; SQLite-specific code (`PRAGMA` and connection settings) only in `db.py`; no SQLite-only functions such as `strftime`, `julianday`, `group_concat` or `ifnull` |

### Frontend unit tests (`frontend/src/`, Vitest)

| File | What it proves |
|---|---|
| `lib/format.test.ts` | `$125,000`, `$1.2M`, `$0`; percentages; `Dec 4, 2026` and `November 30, 2026`; relative times; due labels ("21 days overdue", "Due today", "Due tomorrow", "Due Wed, Dec 2") |
| `lib/stages.test.ts` | Every stage and status has its color from Decision 1 |
| `lib/tableState.test.ts` | Search, sort, page and filters survive a round trip through the address |
| `components/deleteWording.test.ts` | Every delete dialog sentence, with zero-count sentences left out |
| `components/FilterChips.test.tsx` | The wording of each chip, such as "Stage: Won", "Close date: Oct 1 to Oct 31, 2026" and "Reached Proposal, past 12 months"; removing one chip, and Clear filters |
| `components/forms/dealFormRules.test.ts` | What the form fills in for each stage change, matching the backend rules; organization change clears the main contact |
| `components/forms/DealForm.test.tsx` | Choosing a stage fills in probability and close date; the main contact picker is disabled until an organization is chosen |
| `features/pipeline/pipelineTotals.test.ts` | Board totals count open deals only; column totals, with Won at full value and Lost at $0; totals after a move |
| `features/dashboard/drilldown.test.ts` | The Deals address for every row of the spec's drill-down table |

### End-to-end tests (`e2e/`, Playwright Test in installed Google Chrome)

Every test fails on any browser console error.

| File | What it proves | Criterion |
|---|---|---|
| `dashboard.spec.ts` | The app opens on the dashboard, and every section shows sample data. Winning a deal and adding a follow-up change the dashboard. Marking a follow-up done removes it. | 1, 5, 6 |
| `organizations.spec.ts` | Add, search, sort, page, edit and delete organizations, each change still there after a refresh. Delete dialogs: contacts kept; an organization with deals blocked, one deal moved and one deleted from the dialog, then the organization deleted. The page shows its figures, contacts, deals and combined timeline. | 2, 3 |
| `contacts.spec.ts` | Add a lead and a customer, filter by status, search, sort, edit, delete (deals kept with no main contact). The contact page shows the organization and timeline. Moving a contact's organization shows the warning and clears the main contact. | 2, 3 |
| `deals.spec.ts` | Add, search, sort, edit and delete deals; the main contact picker lists only the organization's contacts; the late chip; the Stage menu and Close date range with chips; filters kept after a refresh. | 2, 3 |
| `activities.spec.ts` | Log a call on a contact and a note with a follow-up on a deal; timelines newest first; the deal's activity on the contact's and organization's timelines; stage and status entries; edit and delete an activity. | 5 |
| `pipeline.spec.ts` | <ul><li>Drag across columns, then check stage and probability in the Deals table.</li><li>Reorder within a column, still in place after a refresh.</li><li>Totals change as soon as the card drops.</li><li>Add a deal from a column.</li><li>Late cards stand out.</li><li>Won sets today's date and makes the contact a customer.</li><li>Moving back restores the expected close date.</li><li>Old Won and Lost deals don't show.</li><li>Clicking a card without dragging opens the deal's page.</li><li>When saving a move fails (the test makes the request fail), the card goes back and an error shows.</li></ul> | 4 |
| `drilldown.spec.ts` | Click each figure, a month on each chart, a stage row and a funnel stage. Each opens the Deals table with the right chips and the number of deals the dashboard showed. Removing a chip widens the list, and a refresh keeps the filters. Keyboard: Tab to a chart part and press Enter. | 6 |
| `start-fresh.spec.ts` | Start fresh asks first, then every screen shows its empty state. The first organization is added from an empty state, after which the Pipeline shows six empty columns with $0 totals; then the first contact, and the first deal from a pipeline column. | 2, 7 |
| `performance.spec.ts` | With the large data set, each screen is usable within 1 second, and a search shows results within 1 second of the last keystroke. | 8 |

### By hand

These can't be fully automated, and criterion 9 requires them.

1. **Fresh start,** following `docs/STATUS.md`:
   1. Delete `node_modules`, `.venv` and `data/`.
   2. Run `npm run dev`.
   3. Check that the browser opens on the dashboard with sample data.
2. **Offline:** turn off the network and check the app still loads, including its fonts.
3. **Walk-through:** use every section and every action the way a salesperson would, in the latest Chrome, Edge, Safari and Firefox, with the browser console open and showing no errors.
4. **Restart:** make some changes, stop and restart the app, and check they're all still there.
5. **Reset:** run `npm run seed`, answer `no`, then run it again and answer `yes`.
6. **Look:** compare each screen with mockup B and the brand, by eye, at 1440 × 900 and at 1,280 pixels wide. Then turn on reduced motion in the system settings and check that transitions stop.
7. **Other systems:** run `npm run dev` on Windows and Linux.

### Success criteria and their proof

| Criterion | Proof |
|---|---|
| 1. One command, lands on the dashboard with sample data | `dashboard.spec.ts`, Fresh start by hand |
| 2. Add, find, sort, edit, delete; persistence; delete rules; reset; Start fresh | `organizations`, `contacts`, `deals` and `start-fresh` specs; `test_deletes.py`, `test_start_fresh.py`, `test_seed_cli.py`; Restart and Reset by hand |
| 3. Status filter, linked records, main contact limited to the organization | `contacts`, `organizations` and `deals` specs; `test_deals_api.py` |
| 4. Pipeline moves, order, totals, Won and Lost rules, 90 days | `pipeline.spec.ts`; `test_rules.py`, `test_moves.py`, `test_pipeline.py`; `pipelineTotals.test.ts` |
| 5. Activities, timelines, follow-ups | `activities.spec.ts`, `dashboard.spec.ts`; `test_timelines.py`, `test_dashboard.py` |
| 6. Dashboard figures match the data and update | `dashboard.spec.ts`, `drilldown.spec.ts`; `test_dashboard.py`, `test_funnel.py` |
| 7. Sharp, on-brand, stunning dashboard | Look by hand; `start-fresh.spec.ts` for empty screens |
| 8. Under 1 second with 5,000 records | `performance.spec.ts`, `test_performance.py` |
| 9. Used end to end in four browsers, no console errors | Every e2e spec's console check; Walk-through by hand |

### Spec IDs, phases and proof

Every ID in `docs/spec.md` appears here once. Phases are where it's built, and each of those phases lists it under Delivers.

| ID | Spec item | Phases | Proof |
|---|---|---|---|
| D1 | Stage colors follow meaning | 5, 7, 8 | `stages.test.ts`; Look by hand |
| D2 | Darker shades for text | 5 | Look by hand |
| D3 | Fonts served by the app | 1, 5 | Offline by hand |
| D4 | One command installs and starts | 1 | Fresh start and Other systems by hand |
| D5 | A contact who changes organization stops being main contact at the old one | 3, 6 | `test_contacts_api.py`, `contacts.spec.ts` |
| D6 | Deals created as Won or Lost work like a move | 3, 5, 7 | `test_rules.py`, `test_deals_api.py`, `dealFormRules.test.ts` |
| D7 | What each timeline shows | 4, 6 | `test_timelines.py`, `activities.spec.ts` |
| D8 | The funnel counts from stage history | 4, 8 | `test_funnel.py`, `drilldown.spec.ts` |
| D9 | The deal form fills in automatic values | 3, 5 | `dealFormRules.test.ts`, `DealForm.test.tsx`, `test_deals_api.py` |
| D10 | Organization names are unique | 3 | `test_organizations_api.py` |
| D11 | "Today" is the computer's local date | 1 | `test_meta.py`; `ACCOUNTABLE_TODAY` in every test |
| D12 | Dashboard charts open a filtered Deals table | 4, 6, 8 | `test_lists.py`, `drilldown.test.ts`, `drilldown.spec.ts` |
| SCOPE | One database layer in SQLAlchemy Core, with no SQLite-only queries | 2, 3, 4 | `test_portability.py` |
| RUN-1 | `npm run dev` | 1 | Fresh start and Other systems by hand |
| RUN-2 | `npm run seed`, including while the app is running | 2 | `test_seed_cli.py`; Reset by hand |
| RUN-3 | `npm test`, with the e2e tests on their own ports and database | 1 | `npm test` itself, in every phase |
| RUN-4 | Data file in `data/`, filled with sample data only on first start | 1, 2 | `test_start_fresh.py` |
| RUN-5 | Environment variables | 1, 2 | `test_meta.py`; the e2e config |
| RUN-6 | `docs/STATUS.md` says how to run the app | 9 | Fresh start by hand |
| DM-1 | Conventions: ids, `_usd` and `_pct` columns, dates, UTC timestamps, foreign keys, WAL, one transaction per action | 2, 3 | `test_deletes.py` (foreign keys on), `test_seed_cli.py` (WAL) |
| DM-2 | organizations table | 2, 3 | `test_organizations_api.py` |
| DM-3 | contacts table | 2, 3 | `test_contacts_api.py` |
| DM-4 | deals table | 2, 3 | `test_deals_api.py` |
| DM-5 | activities table | 2, 3 | `test_activities_api.py` |
| DM-6 | changes table | 2, 3 | `test_timelines.py`, `test_deals_api.py` |
| DM-7 | app_meta table | 2 | `test_start_fresh.py` |
| DM-8 | Indexes | 2 | `test_performance.py` |
| BR-1 | Stages and their usual probabilities | 1, 5 | `test_meta.py`, `test_rules.py` |
| BR-2 | When a deal changes stage | 3 | `test_rules.py`, `test_moves.py`, `test_deals_api.py` |
| BR-3 | Creating a deal | 3, 7 | `test_deals_api.py`, `pipeline.spec.ts` |
| BR-4 | Main contact | 3 | `test_deals_api.py`, `test_contacts_api.py`, `deals.spec.ts` |
| BR-5 | Contact status | 3 | `test_contacts_api.py`, `test_deals_api.py` |
| BR-6 | Figures: expected revenue, late, rounding | 3, 4 | `test_rules.py`, `test_dashboard.py`, `test_organizations_api.py` |
| BR-7 | Follow-ups | 3, 4, 6, 8 | `test_rules.py`, `test_activities_api.py`, `test_dashboard.py`, `dashboard.spec.ts` |
| BR-8 | Timelines: order, links, 50 at a time | 4, 5, 6 | `test_timelines.py`, `activities.spec.ts` |
| BR-9 | Deleting and the delete dialogs | 3, 5, 6 | `test_deletes.py`, `deleteWording.test.ts`, `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` |
| BR-10 | Start fresh | 2, 5 | `test_start_fresh.py`, `start-fresh.spec.ts` |
| API-1 | Errors: 422 per field, 404, 409 | 3 | The `_api` tests |
| API-2 | List parameters, search, sort and paging | 4 | `test_lists.py` |
| API-3 | Timeline parameters | 4 | `test_timelines.py` |
| API-4 | `GET /api/meta` | 1 | `test_meta.py` |
| API-5 | Create, read, update, delete and delete-check for each record type | 3 | The `_api` tests, `test_deletes.py` |
| API-6 | Lists and `GET /api/industries` | 4 | `test_lists.py`, `test_organizations_api.py` |
| API-7 | Deals filters: `stage`, `close_from`, `close_to`, `reached`, `stopped_at` | 4 | `test_lists.py`, `test_funnel.py` |
| API-8 | Record timelines | 4 | `test_timelines.py` |
| API-9 | `POST /api/deals/{id}/move` | 3 | `test_moves.py` |
| API-10 | `GET /api/pipeline` | 4 | `test_pipeline.py` |
| API-11 | `GET /api/dashboard` | 4 | `test_dashboard.py` |
| API-12 | `POST /api/data/clear` | 2 | `test_start_fresh.py` |
| API-13 | `POST /api/test/reset` | 2 | Every e2e file, through `fixtures.ts` |
| SCR-1 | Layout: top bar, page header, sizes, addresses, messages, loading, missing record | 5 | `tableState.test.ts`; Walk-through and Look by hand |
| SCR-2 | Tables: search, sort, paging, row actions, number formats | 5, 6 | `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` |
| SCR-3 | Contacts status filter | 6 | `contacts.spec.ts` |
| SCR-4 | Late deals in the Deals table | 6 | `deals.spec.ts` |
| SCR-5 | Deals filters and chips | 6 | `deals.spec.ts`, `FilterChips.test.tsx` |
| SCR-6 | Organization page | 6 | `organizations.spec.ts`, `test_organizations_api.py` |
| SCR-7 | Contact page | 6 | `contacts.spec.ts` |
| SCR-8 | Deal page and stage track | 6 | `activities.spec.ts`; Look by hand |
| SCR-9 | Timeline entries | 5, 6 | `activities.spec.ts` |
| SCR-10 | Forms and pickers | 5, 6 | `DealForm.test.tsx`, `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` |
| SCR-11 | Pipeline header and figures band | 7 | `pipeline.spec.ts` |
| SCR-12 | Pipeline columns and cards | 7 | `pipeline.spec.ts`; Look by hand |
| SCR-13 | Dragging: drop line, column tint, auto-scroll | 5, 7 | `pipeline.spec.ts` |
| SCR-14 | On drop: instant totals, saving, the card put back on failure, the Won message | 7 | `pipeline.spec.ts`, `pipelineTotals.test.ts` |
| SCR-15 | Clicking a card opens the deal | 7 | `pipeline.spec.ts` |
| SCR-16 | Adding a deal from a column | 7 | `pipeline.spec.ts` |
| SCR-17 | Won and Lost column totals | 7 | `pipelineTotals.test.ts` |
| SCR-18 | Many cards, drawn only in view | 5, 7 | `performance.spec.ts` |
| SCR-19 | Dashboard header and arrangement | 8 | Look by hand |
| SCR-20 | Midnight band figures | 4, 8 | `test_dashboard.py`, `dashboard.spec.ts`, `drilldown.spec.ts` |
| SCR-21 | Revenue won by month | 4, 8 | `test_dashboard.py`, `drilldown.spec.ts` |
| SCR-22 | Won and lost by month | 4, 8 | `test_dashboard.py`, `drilldown.spec.ts` |
| SCR-23 | Open pipeline by stage | 4, 8 | `test_dashboard.py`, `drilldown.spec.ts` |
| SCR-24 | Sales funnel | 4, 8 | `test_funnel.py`, `drilldown.spec.ts` |
| SCR-25 | Follow-ups panel | 4, 8 | `test_dashboard.py`, `dashboard.spec.ts` |
| SCR-26 | Recent activity | 4, 8 | `test_dashboard.py`, `dashboard.spec.ts` |
| SCR-27 | Drilling in: clicks, keyboard, screen-reader labels | 8 | `drilldown.test.ts`, `drilldown.spec.ts` |
| SCR-28 | Fresh figures each time the dashboard opens | 5, 8 | `dashboard.spec.ts` |
| SCR-29 | Empty dashboard | 8 | `start-fresh.spec.ts` |
| SCR-30 | Empty tables, Pipeline and record pages | 6, 7 | `start-fresh.spec.ts` |
| VD-1 | Chosen design: Option B, Midnight band | 5, 7, 8 | Screenshot comparison in Phase 9; Look by hand |
| VD-2 | Colors | 5 | Look by hand |
| VD-3 | Type | 5 | Look by hand; Offline by hand |
| VD-4 | Shape and spacing, focus ring, icons, reduced motion | 5 | Look by hand |
| VD-5 | Chart style | 8 | Look by hand |
| SD-1 | Sample data | 2 | `test_sample_data.py` |
| SD-2 | Large data set | 2 | `test_performance.py`, `performance.spec.ts` |
| PF-1 | Response times for tables, dashboard and pipeline | 4 | `test_performance.py` |
| PF-2 | Screens and search within 1 second | 9 | `performance.spec.ts` |
| PF-3 | Smooth dragging | 5, 7 | Walk-through by hand |
| PF-4 | Pipeline returns card fields only | 4 | `test_pipeline.py` |
| TS-1 | Backend unit tests | 1, 2, 3, 4 | The backend tests under Proof |
| TS-2 | Frontend unit tests | 1, 5, 7, 8 | The frontend tests under Proof |
| TS-3 | End-to-end tests | 1, 5, 6, 7, 8, 9 | The end-to-end tests under Proof |
| TS-4 | By-hand walk-through in four browsers | 9 | The by-hand checks under Proof |
| LIB | Libraries | 1, 5, 8 | The lock files |
