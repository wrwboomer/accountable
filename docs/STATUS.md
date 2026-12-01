# Status

## Done

- Plan: `docs/intent.md` agreed, with the rules for deleting linked records, required links, stage probabilities, won and lost deals, timelines, follow-ups, sample data, scale and browser support.
- Design: `docs/spec.md` written, with the data model, business rules, API, screens, visual design, sample data, performance targets and tests. Its Decisions section settles the open points in the intent and the brand.
- Design: three mockups of the dashboard and pipeline in `docs/mockups/` (Option A: Calm, Option B: Midnight band, Option C: Workspace), each with a screenshot beside it. They share the sample data in `docs/mockups/shared.js`.
- Design: Option B (Midnight band) chosen and recorded in `docs/spec.md`, with its won and lost chart (won above the line, lost below), a flowing sales funnel, and dashboard drill-down into a filtered Deals table (Decision 12).
- Build: `docs/plan.md` written, with the files that change, nine phases of work, the risks, and the proof (unit, end-to-end and by-hand checks mapped to each success criterion).
- Build: every requirement in `docs/spec.md` has an ID (96 in all). Each phase in `docs/plan.md` lists the IDs it delivers, and a table at the end of the plan traces every ID to its phases and the tests that prove it.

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

## Still to check by hand

These need a person or another computer, and are what's left before the MVP is called done (TS-4):

- The walk-through in the latest Edge, Safari and Firefox: use every section and action as a salesperson would, with the browser console open and showing no errors. This Mac has Chrome and Safari; Edge and Firefox aren't installed. The whole walk-through in Chrome is covered by the end-to-end tests, but hasn't been done by hand.
- `npm run dev` on Windows and on Linux.

## Running it

Install Node.js 24 or later and uv. The tests also need Google Chrome. Then, from the repo root:

- `npm run dev` installs what's missing on the first run (this needs an internet connection), starts Accountable at http://localhost:5173 and opens it in the browser on the dashboard. Ctrl+C stops it.
- The data is kept in `data/accountable.db`. The first start fills it with the sample data.
- To reset: `npm run seed` replaces all data with the sample data, after asking (`npm run seed -- --yes` skips the question). Start fresh, in the app's Settings menu, deletes everything instead.
- `npm test` runs every test: the frontend type check and unit tests, the backend tests, and the end-to-end tests in Chrome. The end-to-end tests use their own servers and database, so they can run while the app is open.
