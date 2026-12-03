# Status

## Done

- Plan: `docs/changes/mvp/intent.md` agreed, with the rules for deleting linked records, required links, stage probabilities, won and lost deals, timelines, follow-ups, sample data, scale and browser support.
- Design: `docs/spec.md` written, with the data model, business rules, API, screens, visual design, sample data, performance targets and tests. Its Decisions section settles the open points in the intent and the brand.
- Design: three mockups of the dashboard and pipeline in `docs/mockups/` (Option A: Calm, Option B: Midnight band, Option C: Workspace), each with a screenshot beside it. They share the sample data in `docs/mockups/shared.js`.
- Design: Option B (Midnight band) chosen and recorded in `docs/spec.md`, with its won and lost chart (won above the line, lost below), a flowing sales funnel, and dashboard drill-down into a filtered Deals table (Decision 12).
- Build: `docs/changes/mvp/plan.md` written, with the files that change, nine phases of work, the risks, and the proof (unit, end-to-end and by-hand checks mapped to each success criterion).
- Build: every requirement in `docs/spec.md` has an ID (96 in all). Each phase in `docs/changes/mvp/plan.md` lists the IDs it delivers, and a table at the end of the plan traces every ID to its phases and the tests that prove it.

- Build Phase 1: project skeleton and the three commands. `npm run dev` checks Node and uv, installs packages when needed, refuses a busy port, starts both servers, prints the address and opens the browser, and Ctrl+C stops both. `npm test` runs the frontend type check and Vitest, pytest, and Playwright in the installed Chrome. The backend's test client uses `httpx2`, the successor to HTTPX that Starlette now asks for.

- Build Phase 2: database, sample data, the seed command and Start fresh. The first start creates `data/accountable.db` with the sample data, which matches the spec's examples and the chosen mockup's figures (revenue won $1,080,000 from 10 deals; open pipeline $2,660,000; expected revenue $1,162,250). `npm run seed` asks first; `POST /api/data/clear` is Start fresh; `POST /api/test/reset` loads the sample, empty or large data set in test mode. The end-to-end tests reset their database before each test.

- Build Phase 3: business rules and the record API. `backend/rules.py` holds the stage rules as pure functions, tested case by case. Organizations, contacts, deals and activities can be created, read, updated and deleted through the API, with delete checks, field errors in the spec's shape, unique organization names, the main-contact rules, status changes, and board moves (`POST /api/deals/{id}/move`).

- Build Phase 4: lists, timelines, pipeline and dashboard API. Lists search, sort and page in the database, with the Deals filters (stage, close date range, and reached, which shares one query with the funnel). Timelines follow Decision 7. With the large data set every list answers in under 20 ms, the dashboard in about 20 ms and the pipeline in about 16 ms, far inside the targets.

- Build Phase 5: frontend foundation. The drag-and-drop trial passed first: with over 1,000 cards in a column, a card dropped deep in a virtualized column lands exactly where it was dropped, within a column and across columns, so the fallback in the plan isn't needed. Then the brand tokens, the app shell (top bar, Settings with Start fresh, loading and not-found states), the shared parts (table, pagination, filter chips, empty states, chips, delete dialogs, timeline) and the four forms with their pickers. The large data set now puts its first 1,000 deals in New, so the board tests have a column of over 1,000 cards.

- Build Phase 6: tables and record pages. Organizations, Contacts and Deals tables with search, sort, paging and their filters, all kept in the address; the organization, contact and deal pages with figures, linked records, the stage track and timelines; logging, editing and deleting activities and marking follow-ups done; the delete dialogs, including moving or deleting an organization's last deals; and the empty states. Two findings along the way: Vite 8 allows one dev server per project, so the end-to-end tests start theirs with `--bypass-lock` to run while the app is open; and form messages now have reserved space, because a message appearing on blur moved the fields below it and made the next click miss.

- Build Phase 7: pipeline board. The Midnight band shows the open pipeline, expected revenue and number of open deals. The band and column figures are worked out in the browser from the cards on the board, so they change as soon as a card drops. A card can be dropped anywhere in any column and is saved on drop; if saving fails, the card goes back and an error shows. Moving a deal to Won shows a message naming any contact who became a customer. Clicking a card opens the deal. Each column's Add deal button opens the deal form at that stage, and the new card goes to the top of the column. With no organizations the page asks for one first; with organizations but no deals it shows six empty columns with $0 totals. Column headers label the second figure "Expected", as the mockup does, so it fits in a column at 1,280 pixels wide; screen readers hear "Expected revenue".

- Build Phase 8: dashboard and drill-down. The app opens on the dashboard: the Midnight band with revenue won, open pipeline, expected revenue and win rate beside the Revenue won by month chart; Follow-ups, Open pipeline by stage, and Won and lost by month; then the sales funnel and recent activity. Every figure, month, stage row and funnel stage opens the Deals table with its filters set, and the table lists as many deals as the dashboard showed. Recharts draws the charts and the funnel is hand-drawn SVG. Each clickable chart part is a real link laid over the chart, so it can be reached with Tab, opened with Enter and read by a screen reader. A month or funnel stage with no deals shows its tooltip but isn't a link, so it isn't a Tab stop and never opens an empty table. Follow-ups can be marked done on the dashboard. With no data, a Get started panel offers the three first steps (Add a deal waits until there's an organization) and stays until there is at least one of each; the charts keep their axes with a note. The dashboard loads fresh figures each time it opens.

- Fixed while building Phase 8: a filtered table's summary said "1–1 of 1 deals" for a single match, which a drill-down into a one-deal month showed. It now says "1 deal".

- Build Phase 9: empty-state and speed tests, and the final check.
  - `e2e/start-fresh.spec.ts`: Start fresh asks first and Cancel changes nothing; then every screen shows its empty state, and the first organization, contact and deal are added from those empty states.
  - `e2e/performance.spec.ts`: with 5,000 of each record, every screen and search is timed against the 1-second target. On this Mac, each screen opens in under 160 ms from within the app and in about 0.7 s as a fresh page load, and search results appear 320 to 380 ms after the last keystroke, including the 250 ms pause.
  - Fixed: a missing record's page took 1.3 seconds to say so, because every failed load was retried after a 1-second wait. A 404 is no longer retried, and the message now shows in about 30 ms.
  - Every screen was screenshotted at 1440 × 900 and 1,280 pixels wide, with the sample data and with none, and checked by eye against mockup B and the brand.
  - Checked in a fresh clone of the repo: `npm run dev` installed everything and started from nothing; Ctrl+C stopped both servers; a change was still there after a restart; with the app running, `npm run seed` changed nothing when answered `no` and restored the sample data when answered `YES`; a second `npm run dev` refused the busy port.
  - Checked in Chrome with the network blocked: every screen loads with no request leaving the computer, the three brand fonts come from the app, and with reduced motion turned on, transitions stop.

- Compared with mockup B in Chrome at 1440 × 900 and fixed two things:
  - Scrolling past the end of the dashboard scrolled the whole window, taking the top bar with it and showing blank space below. Hidden screen-reader labels in Recent activity were placed outside the scrolling area. They now stay inside it, and `e2e/layout.spec.ts` checks that no screen lets the window scroll.
  - On computers whose scrollbars take up room (Windows, Linux, and Macs set to always show them), each scrolling pipeline column's scrollbar made its cards 15 px narrower than the mockup's, so most contact names were cut off. Columns now use a thin scrollbar in their right padding, and every column's cards are the mockup's width. The column's "+" button also has the mockup's gray square.
  - Differences left as they are: the stage values and monthly figures differ from the mockup's (the spec sets only the totals and counts), the top bar shows a plain wordmark and a gear icon as the spec says, and Recent activity says "Yesterday" for the day before.

- Reviewed the whole branch against `docs/REVIEW.md` on December 1, 2026, and fixed the five Important findings. Each fix has a test that failed first:
  - Pipeline: a card dropped in the gap between two cards, or beside them in the column's padding, went to the bottom of the column, and the drop line vanished in the gap. The whole column now takes a drop. Outside the cards, a drop lands by the pointer's height: between the cards around it, or at the bottom below the last card. The column draws the drop line in the gaps. (`e2e/pipeline.spec.ts`, `pipelineTotals.test.ts`)
  - Pipeline: a card dropped on a column's header didn't move. It now lands at the top of that column (SCR-13).
  - Search: a pause after typing a space removed the space, so `Bramblewood Air` became `BramblewoodAir` and found nothing. The box now keeps the space. (`SearchBox.test.tsx`)
  - Deal form: changing between two open stages replaced a close date the user had just chosen with the saved date, or with 30 days out for a new deal. The date now stays. Moving to or from Won or Lost still fills it in, as Decision 9 says. (`dealFormRules.test.ts`)
  - Security: any website could empty the app, because a page on another site can make the browser post to `/api/data/clear` without asking. Start fresh now needs the JSON body `{"confirm": true}`, which a browser won't send to another site unless the server agrees. The spec's API-12 says so. (`test_start_fresh.py`)

- Dashboard: the sales funnel looked like a Pareto chart, and clicking a stage listed deals from later stages too, with nothing in the picture to say why. It is now drawn top to bottom (SCR-24):
  - Each band's solid middle is the value that moved on, directly above the next band. Its light ends are the value that went no further.
  - A "Stopped here" column splits that value into still open and lost. Each amount opens just those deals, through a new Deals filter, `stopped_at`, with the chip "Stopped at Proposal, past 12 months" (API-7, SCR-27).
  - The summary adds up: of the value that entered, how much was won, is still open and was lost.
  - Clicking a stage still opens every deal that reached it, and its tooltip says that includes the deals that moved on.
  - Tests: `test_funnel.py`, `funnelLayout.test.ts`, `drilldown.test.ts`, `FilterChips.test.tsx`, `dashboard.spec.ts`, `drilldown.spec.ts`.

- Harness: docs reorganized for future changes. The MVP's intent and plan are in `docs/changes/mvp/`. `docs/spec.md` now describes the whole product by itself, with the problem statement, the kinds of record and what's out of scope, and it matches the app where the build had settled details differently (such as chart parts with no deals not being links). Every requirement keeps its ID. `AGENTS.md` sends agents to the spec first and only to the current change's folder, and `docs/REVIEW.md` flags code the spec doesn't describe. No code changed.

- Harness: coding standards in `docs/STANDARDS.md`. `AGENTS.md` points to them and `docs/REVIEW.md` checks changes against them. No code changed.

- Harness: `npm run check` runs gitleaks, Prettier, ESLint, ruff, ty and everything `npm test` runs, and fails if any of them fails. `npm run check:quick` leaves out the end-to-end tests, and `npm run format` fixes the formatting (RUN-3, RUN-7).
  - The unit tests now fail below 80% coverage for the backend and 25% for the frontend. The frontend's figure is a starting point. Its pages are covered by the end-to-end tests, which the figure doesn't count.
  - What the checks found is fixed, with no rule turned off and no change to what the app does: long functions split up, missing types added, and the frontend formatted. The sample data loader was split too, and it writes exactly the same rows as before.
  - Opening a form puts the cursor in its first field with `FocusOnMount`, since the accessibility rules don't allow `autoFocus`.
  - Each check was proved by planting a fault it should catch.

## Known issues

Found in the same review and still open. None of them blocks the merge under `docs/REVIEW.md`.

Bugs:

- Failed loads other than a missing record are never shown. If the backend is down or answers with an error, the pipeline, dashboard and record pages show gray placeholders forever. Tables show no rows and no message, a failed timeline says "No activity yet.", and the delete dialog stays on "Checking what this affects". `/deals/abc` gets a 422 from the backend, so it never says "This deal doesn't exist" (SCR-1). The "Couldn't load…" message in `frontend/src/lib/api.ts` is never used.
- A table can get stuck on an empty page. With 26 organizations, deleting the only row on page 2 leaves an empty table, "26–25 of 25", and no page buttons, because there is only one page (`frontend/src/components/Pagination.tsx`).
- Organization names with a non-ASCII capital letter, such as "Österreich Air", break three things, because SQLite's `lower()` changes only A to Z (`backend/repos/organizations.py`, `backend/tables.py`):
  - Saving a duplicate gives a 500, and the user sees "Couldn't save. Check your connection" instead of Decision 10's message.
  - "österreich air" is accepted as a second organization.
  - Searches don't ignore case for those letters.
- A failed board move restores a snapshot of the whole board (`frontend/src/pages/PipelinePage.tsx`). With two moves still saving, the first one failing also undoes the second on screen, and the wrong board goes into the cache.
- With only $0 deals, the dashboard band says "2 deals won", but the revenue chart says "No deals won in the past 12 months". The funnel does the same (`RevenueChart.tsx`, `SalesFunnel.tsx`).
- Short dollar amounts from $999,500 to $999,999 show as "$1000K" (`usdShort` in `frontend/src/lib/format.ts`).

Security:

- The backend on port 8000 doesn't check the Host header, so a page using DNS rebinding could read the data. Not tested.

Differences from the spec and plan:

- SCR-13: a column isn't tinted while a card is reordered within it. The tint starts only when a card enters a column, and a drag that starts in the column never enters it.
- Decision 11: a new activity's "When" (`ActivityForm.tsx`) and Recent activity's "2 hours ago" times use the browser's clock instead of the backend's today. This shows only when `ACCOUNTABLE_TODAY` is set.
- TS-4: the by-hand console check will see the browser's 404, 409 and 422 network lines, for example after a duplicate organization name. The end-to-end tests let those lines through (TS-3).
- TS-4: the by-hand checks under "Still to check by hand" are still open, so Phase 9's proof isn't complete.

Nits (style and naming, not blocking):

- ESLint gives one warning, which doesn't fail the check: TanStack Virtual (`Column.tsx`) can't be used with the React Compiler, which this app doesn't use.
- The stage list is written out in several places: `rules.STAGES`, `Stage` in `backend/schemas.py`, a second `Stage` in `backend/routes/deals.py`, the check constraint in `backend/tables.py`, and the zod enum in `DealForm.tsx`. The plan names `rules.py` as the single source.
- Timelines return `next_cursor` as a string (`backend/repos/timeline.py`) but take `cursor` as a whole number.
- `GET /api/industries` lists industries that differ only in case, such as "Airline" and "airline", separately.
- `list_page` takes positional arguments in `backend/repos/contacts.py` and keyword-only arguments in `backend/repos/deals.py`.

## Still to check by hand

These need a person or another computer, and are what's left before the MVP is called done (TS-4):

- The walk-through in the latest Edge, Safari and Firefox: use every section and action as a salesperson would, with the browser console open and showing no errors. This Mac has Chrome and Safari; Edge and Firefox aren't installed. The whole walk-through in Chrome is covered by the end-to-end tests, but hasn't been done by hand.
- `npm run dev` on Windows and on Linux.

## Running it

Install Node.js 24 or later and uv. The tests also need Google Chrome, and `npm run check` needs gitleaks (`brew install gitleaks` on a Mac). Then, from the repo root:

- `npm run dev` installs what's missing on the first run (this needs an internet connection), starts Accountable at http://localhost:5173 and opens it in the browser on the dashboard. Ctrl+C stops it.
- The data is kept in `data/accountable.db`. The first start fills it with the sample data.
- To reset: `npm run seed` replaces all data with the sample data, after asking (`npm run seed -- --yes` skips the question). Start fresh, in the app's Settings menu, deletes everything instead.
- `npm test` runs every test: the frontend type check and unit tests, the backend tests, and the end-to-end tests in Chrome. The end-to-end tests use their own servers and database, so they can run while the app is open.
- `npm run check` runs every check: secrets, formatting, lint, types and all the tests. Run it before calling work finished. `npm run check:quick` leaves out the end-to-end tests, and `npm run format` fixes the formatting.
