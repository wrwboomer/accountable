# Spec: Accountable

This spec describes the whole product as it stands today: what it's for, how it behaves and how it looks. It's the authority on all three, and each change updates it. The look follows the brand skill (`.claude/skills/brand/SKILL.md`) and `docs/BRAND.md`, and the stack follows `docs/TECH_STACK.md`. Where the app has a bug and doesn't yet do what this spec says, `docs/STATUS.md` lists it under Known issues.

Each requirement has an ID in square brackets, such as [BR-2]. The prefix names the section: D for Decisions, SCOPE for Scope, RUN for Running it, DM for Data model, BR for Business rules, API for the API, SCR for Screens, VD for Visual design, SD for Sample data, PF for Performance, TS for Testing and LIB for Libraries. The code, the tests and the plans refer to these IDs, and to the decisions by number, so an ID is never renumbered or reused.

## The product

### Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It's used every day by one salesperson at a small aviation consulting firm. No other systems are involved.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance.
- **Organizations**: the companies we do business with. Each one's page shows its contacts, its deals and a timeline combining everything that has happened with them.
- **Contacts**: the people we deal with, including leads and customers. Each one's page shows their organization, their deals and a timeline.
- **Deals**: the potential sales, with each one's stage, value and close date. Each one's page shows its details and its timeline.
- **Pipeline**: the deals as cards on a board, one column per stage, moved by dragging.

### Four kinds of record

- **Organization**: a company we do business with. It has many contacts and many deals.
- **Contact**: a person we deal with, who may belong to an organization, with a status of lead, qualified or customer. A lead is a contact with the lead status, so there's no separate list of leads, and a lead can be added before their company is known.
- **Deal**: a potential sale to an organization, with an optional main contact, a stage, a value in US dollars, a probability of close and a close date.
- **Activity**: a note, call or email logged on a contact or a deal, with an optional follow-up date.

## Decisions

These points were open or in conflict. Each one is settled as follows, and the rest of this spec follows these decisions.

1. **[D1] Stage colors follow meaning.** The brand says to color side-by-side things, "such as pipeline stages", in the order Sea Green, Marigold, Coral, Cerulean, Raspberry. There are six stages, and Raspberry is also the brand's alert color, which this app needs for late deals and overdue follow-ups. Following the order literally would make New green and Won red. Stages are colored by meaning instead: New Cerulean, Qualified Marigold, Proposal Coral, Negotiation Midnight, Won Sea Green, Lost gray (Sea Mist). Raspberry is only for alerts and deleting. Contact statuses match the stages: Lead Cerulean, Qualified Marigold, Customer Sea Green. Green means won everywhere, including the dashboard charts. The mapping is defined in one place in the code.
2. **[D2] Darker shades for text.** The brand pairs white text with Cerulean (3.96:1) and Raspberry (3.62:1). Both fall short of the 4.5:1 minimum for normal-size text (WCAG AA). Sea Green, Marigold and Coral are too light for text on white, as the brand itself says. Each color gets a darker shade for colored text, links, and fills that carry white text (see Colors). The brand colors stay as they are for chart fills, chips with Midnight text and the primary button.
3. **[D3] Fonts are served by the app.** The brand fonts come from Google Fonts, but the app must work offline. The same fonts are installed as `@fontsource` npm packages and served by the app, so nothing loads from Google.
4. **[D4] One command installs and starts.** `npm run dev` usually needs `npm install` first. Here `npm run dev` runs a small Node script with no dependencies of its own. On the first run it installs what's missing, then starts both servers and opens the browser. That first run needs an internet connection to download packages; after that, none is needed. Node 24 or later and uv must already be installed.
5. **[D5] A contact who changes organization stops being main contact at the old one.** A deal's main contact must work at the deal's organization. When a contact's organization changes, including to no organization, they're removed as main contact on their old organization's deals. The contact form warns before saving. Changing a deal's organization clears its main contact in the same way (BR-4).
6. **[D6] Deals created as Won or Lost work like a move.** Adding a deal in the Won or Lost column, or choosing Won or Lost in the new-deal form, sets the close date to today (which can be changed), and a Won deal makes its main contact a customer, with a status change entry. No stage change entry is recorded, since the deal didn't move. Such a deal has no earlier expected close date, so if it later moves to an open stage it keeps the close date it has.
7. **[D7] What each timeline shows:**
   - Deal: its activities and its stage changes.
   - Contact: activities logged on the contact, activities logged on deals where they're the main contact, and their status changes. It doesn't show those deals' stage changes; a won deal appears through the "Status changed from Qualified to Customer" entry.
   - Organization: everything on its contacts and its deals, including stage changes and status changes.

   A deal's activities follow its current main contact. If the main contact changes, those activities show on the new contact's timeline instead.
8. **[D8] The funnel counts from stage history.** "How much value reaches each stage" is counted from each deal's stage history, so a deal that skipped a stage still counts toward it, and the bands always narrow from New to Won. The exact rule is under Dashboard.
9. **[D9] The deal form fills in automatic values, and the user can change them.** Choosing a new stage in the deal form fills in that stage's usual probability and, for Won or Lost, today's date as the close date. The user can change those values before saving, and what the form shows is what gets saved. Moves on the pipeline board always use the automatic values.
10. **[D10] Organization names are unique.** Two organizations can't share a name (ignoring case and extra spaces), so the organization pickers are never ambiguous. Saving a name already in use shows "An organization with this name already exists."
11. **[D11] "Today" is the computer's local date.** Accountable runs on one computer. The backend decides the date, and the frontend uses the backend's answer. Tests can fix it with an environment variable.
12. **[D12] Dashboard charts open a filtered Deals table.** Every figure and chart part on the dashboard opens the Deals table filtered to the deals behind it. The Deals table has filters for this: stage, close date, stage reached and stage stopped at. They filter an existing table, so they don't count as reports beyond the dashboard, which are out of scope.

## Scope

**[SCOPE]** The product covers everything in this spec, within these limits:

- It runs locally with one documented command that works on Mac, Linux and Windows and that someone non-technical can use. Once it's installed, it needs no internet connection.
- Every change is kept. It's still there after a browser refresh and after a restart.
- It stays quick with about 5,000 records in each table (see Performance).
- It works in the latest Chrome, Edge, Safari and Firefox.
- All database access sits in one backend layer written with SQLAlchemy Core and no SQLite-only queries, so moving to Supabase's Postgres later mostly means changing the connection.

Not in the product today:

- sign-in, user accounts, several people sharing the same data, or a record of who did what
- hosting, or access from beyond the computer it runs on
- a dark mode or a layout for phones
- AI features
- email, calendar or phone integrations
- currencies other than US dollars
- reports beyond the dashboard
- tags or custom fields
- changing the pipeline stages
- importing or exporting data

## Running it

Prerequisites: Node.js 24 or later and uv. The tests also need Google Chrome, and `npm run check` needs gitleaks.

**[RUN-1] `npm run dev`** runs `scripts/dev.mjs`, a Node script with no dependencies, which:

1. Checks the Node version and that `uv` is on the path. If either is missing, it stops and says what to install.
2. Runs `npm install` if `node_modules` is missing or older than `package-lock.json`.
3. Starts the backend (FastAPI through `uv run`, which installs the Python packages itself) on port 8000, and the frontend (Vite) on port 5173. Vite forwards `/api` to the backend.
4. Prints `Accountable is running at http://localhost:5173` and opens that address in the default browser.
5. Stops both servers on Ctrl+C. If a port is already in use, it stops and says which one.

**[RUN-2] `npm run seed`** replaces all data with the sample data. It prints:

```
This replaces all data in Accountable with the sample data.
Everything in the app now will be deleted.
Type yes to continue:
```

Typing `yes` (any case) continues. Anything else prints `Cancelled. Nothing was changed.` and exits. `npm run seed -- --yes` skips the question. On success it prints `Done. Accountable now has the sample data. Refresh the browser to see it.` It works whether or not the app is running.

**[RUN-3] `npm test`** runs the frontend type check and unit tests, the backend unit tests and the end-to-end tests. It runs all three even when one fails, prints which passed and which failed, and exits with an error if any test failed. A test left as `.only` fails the run. The unit tests also fail when they cover too little of the code: less than 80% for the backend, or less than 25% for the frontend (statements, branches, functions and lines). The frontend's pages are covered by the end-to-end tests instead, which don't count toward the figure. The end-to-end tests start their own servers on ports 8001 and 5174 with their own database, so they can run while the app is open.

**[RUN-4] Data file.** The database is `data/accountable.db` at the repo root, and `data/` is git-ignored. The backend creates it and fills it with the sample data the first time it starts. After that it never refills it by itself, even when it's empty.

**[RUN-5] Environment variables**, all optional:

| Variable | Default | Use |
|---|---|---|
| `ACCOUNTABLE_DB_PATH` | `data/accountable.db` | Database file. The tests point this at their own file. |
| `ACCOUNTABLE_TODAY` | the computer's date | Fixes "today" as `YYYY-MM-DD`. Tests only. |
| `ACCOUNTABLE_TEST_MODE` | off | `1` turns on the test reset endpoint. Tests only. |
| `ACCOUNTABLE_WEB_PORT` | `5173` | The frontend's port. Tests only. |
| `ACCOUNTABLE_API_PORT` | `8000` | The backend port the frontend forwards `/api` to. Tests only. |

**[RUN-6]** `docs/STATUS.md` says how to run the app. `README.md` is the course's own guide and stays as it is.

**[RUN-7] `npm run check`** runs every check, even when one fails, prints which passed and which failed, and exits with an error if any failed:

1. gitleaks, over every commit and then over the files on disk. The git-ignored `.env` is allowed. A secret it finds is never printed.
2. Prettier and ESLint for the frontend, the end-to-end tests and the scripts, with the recommended JavaScript, TypeScript, React Hooks and accessibility rules. No function may have a cyclomatic complexity over 15.
3. ruff format, ruff check and ty for the backend, with the same complexity limit.
4. Everything `npm test` runs (RUN-3).

`npm run check:quick` leaves out the end-to-end tests. `npm run format` fixes the formatting.

## Data model

**[DM-1]** Tables are defined with SQLAlchemy Core in `backend/`. Conventions:

- Ids are integers.
- Money is whole US dollars in integer columns ending `_usd`. Percentages are integers ending `_pct`.
- Dates are stored as `YYYY-MM-DD`. Timestamps are stored in UTC, sent by the API as ISO 8601 and shown in local time.
- Every connection turns on foreign keys (`PRAGMA foreign_keys = ON`) and uses WAL mode with a 10-second busy timeout, so the seed command can run while the app is open. These SQLite settings live only in `backend/db.py`.
- Every write for one user action happens in a single transaction.

### [DM-2] organizations

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| name | text | required, 1 to 200 characters, unique ignoring case and leading or trailing spaces |
| website | text | optional, up to 300 characters; shown as a link, with `https://` added if it's missing |
| industry | text | optional, up to 100 characters; the form suggests industries already in use |
| notes | text | optional, up to 10,000 characters |
| created_at, updated_at | timestamp | set by the backend |

### [DM-3] contacts

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| name | text | required, 1 to 200 characters |
| email | text | optional, must look like an email address |
| phone | text | optional, up to 50 characters, any format |
| job_title | text | optional, up to 200 characters |
| organization_id | integer, nullable | organization; `ON DELETE SET NULL` |
| status | text | `lead`, `qualified` or `customer`; defaults to `lead` |
| created_at, updated_at | timestamp | set by the backend |

### [DM-4] deals

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| name | text | required, 1 to 200 characters |
| organization_id | integer | required; `ON DELETE RESTRICT` |
| contact_id | integer, nullable | the main contact; must belong to the deal's organization; `ON DELETE SET NULL` |
| stage | text | `new`, `qualified`, `proposal`, `negotiation`, `won` or `lost` |
| value_usd | integer | required, 0 to 1,000,000,000 |
| probability_pct | integer | 0 to 100 |
| close_date | date | required; the expected close date while open, the actual close date once Won or Lost |
| saved_expected_close_date | date, nullable | the expected close date held while the deal is Won or Lost, restored if it reopens |
| position | integer | the card's order in its stage column, lowest at the top |
| created_at, updated_at | timestamp | set by the backend |

### [DM-5] activities

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| type | text | `note`, `call` or `email` |
| contact_id | integer, nullable | `ON DELETE CASCADE` |
| deal_id | integer, nullable | `ON DELETE CASCADE` |
| description | text | required, up to 10,000 characters |
| occurred_at | timestamp | required; when it happened |
| follow_up_date | date, nullable | optional |
| follow_up_done | boolean | defaults to false |
| created_at, updated_at | timestamp | set by the backend |

A check constraint makes sure exactly one of `contact_id` and `deal_id` is set. An activity stays with the record it was logged on; editing it can't move it.

### [DM-6] changes

The entries the app writes by itself for stage and status changes.

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| kind | text | `stage` or `status` |
| deal_id | integer, nullable | set for `stage`; `ON DELETE CASCADE` |
| contact_id | integer, nullable | set for `status`; `ON DELETE CASCADE` |
| from_value, to_value | text | stage or status values |
| changed_at | timestamp | set by the backend |

### [DM-7] app_meta

Key and value pairs, holding `schema_version`. If this table exists, the database isn't new, so the backend doesn't fill it with sample data.

### [DM-8] Indexes

Every foreign key; `contacts(status)`; `deals(stage, position)`; `deals(close_date)`; `deals(stage, close_date)` for the Deals filters; `activities(follow_up_date, follow_up_done)`; `activities(occurred_at)`; `changes(changed_at)`; and the lowercased name on organizations, contacts and deals for sorting.

## Business rules

### [BR-1] Stages

| Stage | Usual probability | Open or closed | Color |
|---|---|---|---|
| New | 10% | open | Cerulean |
| Qualified | 25% | open | Marigold |
| Proposal | 50% | open | Coral |
| Negotiation | 75% | open | Midnight |
| Won | 100% | closed | Sea Green |
| Lost | 0% | closed | Sea Mist gray |

### [BR-2] When a deal changes stage

This applies to a drag on the board and to a stage change in the deal form. The backend does all of it in one transaction:

1. It records a stage change, shown as "Moved from Proposal to Negotiation".
2. **Probability:** the new stage's usual probability, unless the request includes one (the deal form always does, see Decision 9).
3. **Close date:**
   - Open to Won or Lost: the current close date is saved in `saved_expected_close_date`, and the close date becomes today.
   - Won to Lost, or Lost to Won: the close date becomes today. The saved date is kept.
   - Won or Lost to an open stage: the close date goes back to the saved date, and the saved date is cleared. If there's no saved date, the close date stays as it is.
   - Open to open: no change.
   - If the request includes a close date (the deal form), that date is used instead of today or the saved date.
4. **Contact status:** on a move to Won, a main contact who isn't a customer becomes one, and a status change is recorded. Moving away from Won never changes a contact's status.
5. **Position:** a card dropped on the board goes where it was dropped. A stage change made in the form puts the card at the top of its new column.

A probability set by hand stays until the next stage change. Editing other fields never changes the stage, probability, close date or contact status. Won and Lost deals can be edited like any other.

### [BR-3] Creating a deal

- It starts at the chosen stage: New by default, or the column's stage when added from the board. It goes to the top of that column.
- The probability defaults to the stage's usual probability.
- The close date defaults to 30 days from today for an open stage, and to today for Won or Lost.
- A deal created as Won makes its main contact a customer, as a move to Won would.
- Creating a deal doesn't record a stage change.

### [BR-4] Main contact

- Optional. It must be a contact at the deal's organization; the backend refuses anything else with a field error.
- Changing a deal's organization clears its main contact, unless the same change names a contact at the new organization.
- When a contact's organization changes, including to no organization, the contact is removed as main contact on deals at the old organization.

### [BR-5] Contact status

- It changes by hand in the contact form, or to Customer when a deal moves to Won.
- Every change records a status change, shown as "Status changed from Qualified to Customer". Adding a contact doesn't record one.

### [BR-6] Figures

- **Expected revenue** of a deal = value × probability ÷ 100.
- **Late:** an open deal whose close date is before today.
- Sums use exact values and are rounded to whole dollars only for display.

### [BR-7] Follow-ups

A follow-up is an activity with a follow-up date that isn't marked done.

- **Overdue:** the date is before today.
- **Upcoming:** the date is between today and 7 days from today, both included.
- Later follow-ups appear on the dashboard once they're within 7 days.
- A follow-up can be marked done on the dashboard, in a timeline or in the activity form. Done follow-ups leave the dashboard and show as done in timelines. Removing a follow-up date also clears done.

### [BR-8] Timelines

- Each timeline holds the entries listed in Decision 7, newest first by when they happened (`occurred_at` or `changed_at`). Ties go to the newest id first.
- An entry that comes from another record names it as a link, for example the deal's name on a contact's timeline.
- Timelines load 50 entries at a time, with a "Show older" button.

### [BR-9] Deleting

Every delete asks first. Before the dialog opens, the frontend asks the backend what the delete will affect (`GET .../delete-check`) and words the dialog from the answer. Sentences about zero records are left out. Deletes are permanent, and each one runs in one transaction.

| Deleting | What happens | Dialog |
|---|---|---|
| An organization with no deals | Its contacts are kept, with no organization. | "Delete Bramblewood Air? Its 4 contacts will be kept, with no organization. This can't be undone." Button: Delete organization. |
| An organization with deals | Refused (the backend answers `409`). | See below. |
| A contact | Their deals are kept, with no main contact. Activities logged on the contact and their status changes are deleted. Activities logged on their deals are kept. | "Delete Dana Whitfield? 6 activities logged on Dana Whitfield will be deleted. 2 deals will be kept, with no main contact. This can't be undone." Button: Delete contact. |
| A deal | Its activities and stage changes are deleted. | "Delete Fleet planning study? Its 5 activities will be deleted. This can't be undone." Button: Delete deal. |
| An activity | Just the activity. | "Delete this call from November 12, 2026? This can't be undone." Button: Delete. |

**An organization that still has deals.** The dialog says "Bramblewood Air still has 3 deals. Move each one to another organization or delete it, then you can delete Bramblewood Air." It lists the deals with their stage, value and close date. Each row has a "Move to" organization picker and a Delete button. Moving a deal clears its main contact, and the dialog says so. Deleting a deal from the list asks in the row: "Delete this deal and its 5 activities?" with Delete and Cancel. When the last deal is gone, the dialog turns into the normal confirmation.

### [BR-10] Start fresh

The Settings menu has one item, Start fresh. Its dialog says "Start fresh? This deletes every organization, contact, deal and activity, including the sample data. This can't be undone." The button is "Delete everything". The backend empties every record table and the changes table in one transaction and leaves `app_meta` alone, so a restart doesn't bring the sample data back. The app then shows the empty dashboard and an "All data deleted" message.

## API

The backend serves JSON under `/api` with FastAPI. Request and response bodies are Pydantic models, and field names match the data model.

- **[API-1] Errors:** `422` with a message per field, such as `{"detail": [{"field": "name", "message": "Enter a name"}]}`, which the form shows under each field. `404` for a missing record. `409` when a rule blocks the change, with a message.
- **[API-2] Lists** take `q`, `sort`, `dir` (`asc` or `desc`), `page` (from 1) and `page_size` (default 25, at most 100), and return `{items, total, page, page_size}`. Search, sorting and paging happen in the database. Search is case-insensitive "contains" on the fields listed under each table. Text sorts ignore case, empty values go last either way, stage sorts follow pipeline order, and ties go by id so paging is stable.
- **[API-3] Timelines** take `limit` and `cursor`, and return `{items, next_cursor}`.

| ID | Method and path | Purpose |
|---|---|---|
| [API-4] | `GET /api/meta` | Today's date, the stages with their usual probabilities, the statuses and the activity types |
| [API-6] | `GET /api/organizations` | List, with each one's contact count, open deal count and open pipeline value |
| [API-5] | `POST /api/organizations` | Create |
| [API-5] | `GET /api/organizations/{id}` | Detail, with its contacts, its deals, and its figures: open pipeline, expected revenue and revenue won to date |
| [API-5] | `PATCH /api/organizations/{id}` | Update |
| [API-5] | `DELETE /api/organizations/{id}` | Delete; `409` with its deals if it still has any |
| [API-5] | `GET /api/organizations/{id}/delete-check` | Contact count and the list of deals |
| [API-8] | `GET /api/organizations/{id}/timeline` | Timeline |
| [API-6] | `GET /api/industries` | Industries in use, for the form's suggestions |
| [API-6] | `GET /api/contacts` | List, with organization name and the count for each status; filters `status` and `organization_id` |
| [API-5] | `POST /api/contacts` | Create |
| [API-5] | `GET /api/contacts/{id}` | Detail, with the organization and the deals where they're the main contact |
| [API-5] | `PATCH /api/contacts/{id}` | Update, applying the main-contact and status rules |
| [API-5] | `DELETE /api/contacts/{id}` | Delete |
| [API-5] | `GET /api/contacts/{id}/delete-check` | Deal count and activity count |
| [API-8] | `GET /api/contacts/{id}/timeline` | Timeline |
| [API-6], [API-7] | `GET /api/deals` | List, with organization and contact names, expected revenue and `is_late`. Filters: `stage` (repeatable), `close_from` and `close_to` (close date range, both included), `reached` (a stage reached) and `stopped_at` (New to Negotiation: a stage reached and gone no further than). The last two are counted as in the sales funnel, among deals open now or closed in the past 12 months |
| [API-5] | `POST /api/deals` | Create |
| [API-5] | `GET /api/deals/{id}` | Detail, including `saved_expected_close_date` |
| [API-5] | `PATCH /api/deals/{id}` | Update, applying the stage rules |
| [API-5] | `DELETE /api/deals/{id}` | Delete |
| [API-5] | `GET /api/deals/{id}/delete-check` | Activity count |
| [API-8] | `GET /api/deals/{id}/timeline` | Timeline |
| [API-9] | `POST /api/deals/{id}/move` | Body `{stage, before_deal_id}`, where `before_deal_id` is the card it was dropped above, or null for the bottom. Applies the stage rules and returns the deal, plus any contact status change. |
| [API-5] | `POST /api/activities` | Create, with exactly one of `contact_id` and `deal_id` |
| [API-5] | `PATCH /api/activities/{id}` | Update, including `follow_up_done` |
| [API-5] | `DELETE /api/activities/{id}` | Delete |
| [API-10] | `GET /api/pipeline` | Open deals, plus Won and Lost deals closed in the past 90 days, as cards grouped by stage in position order |
| [API-11] | `GET /api/dashboard` | Every dashboard figure in one response |
| [API-12] | `POST /api/data/clear` | Start fresh. Body `{"confirm": true}`, required so that another website can't trigger it: a browser sends a JSON body to another site only if the server agrees, and this one never does. |
| [API-13] | `POST /api/test/reset` | Test mode only. Loads the sample data, an empty database or the large data set. |

## Screens

### [SCR-1] Layout

- Designed for 1440 × 900 and works down to 1280 pixels wide. Narrower windows scroll sideways. Light mode only.
- **Top bar:** a full-width Midnight band, 56 pixels tall. Left to right: the Accountable wordmark, the five sections (Dashboard, Organizations, Contacts, Deals, Pipeline), and a Settings button (gear icon) at the far right. The current section is a Sea Green pill with Midnight text; the others are Sea Mist text. A top bar leaves the full width of the screen for the pipeline's six columns.
- **Page header:** the page title, a short line under it (a record count or the date), and the main action on the right.
- **Content:** the page background with white, rounded panels on it, up to 1,440 pixels wide. The pipeline uses the full width.
- **Addresses:** `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id` and `/pipeline`. A table's search, sort, page and filter are kept in the address, so a refresh or the Back button keeps them.
- **Messages:** short confirmations and errors appear bottom right and fade after 4 seconds. Examples: "Organization added", "Deal deleted", "Couldn't save. Check your connection to the app and try again."
- **Loading:** gray placeholder shapes in the layout of the content while data loads.
- **Missing record:** "This deal doesn't exist. It may have been deleted." with a link back to the list. An address the app doesn't have says "This page doesn't exist." with a link back to the dashboard.

### [SCR-2] Tables: Organizations, Contacts and Deals

All three tables work the same way:

- A white panel with a toolbar: a search box ("Search organizations"), any filter, and the add button ("Add organization").
- Search runs 250 ms after typing stops and goes back to page 1. With no matches: `No organizations match "xyz".` and a Clear search button.
- Clicking a column heading sorts by it; clicking again reverses. An arrow shows the sorted column. The default is Name, A to Z.
- 25 rows per page. The footer shows "1–25 of 312" and, when there is more than one page, Previous, page numbers (up to seven, with gaps shown as "…") and Next.
- Clicking a row opens the record's page. Each row ends with Edit (pencil) and Delete (trash) icon buttons, with tooltips and labels for screen readers.
- Money, percentages and counts are right-aligned in JetBrains Mono. Dates are right-aligned in Instrument Sans. Money columns say "(USD)" in the heading and show values like `$125,000`.

| Table | Columns | Search covers |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Open deals, Open pipeline (USD) | name, industry, website |
| Contacts | Name, Status, Organization, Job title, Email, Phone | name, email, phone, job title, organization name |
| Deals | Deal, Organization, Main contact, Stage, Value (USD), Probability, Expected revenue (USD), Close date | deal name, organization name, main contact name |

- **[SCR-3] Contacts filter:** a segmented control with All, Leads, Qualified and Customers, each with its count. "Add contact" starts with the filter's status (Lead when All is selected), which is how the user adds a new lead or a new customer. A contact with no organization shows "No organization" in gray.
- **[SCR-4] Late deals:** the close date is in dark Raspberry with a "Late" chip beside it.
- **[SCR-5] Deals filters:** the toolbar has a Stage menu (any mix of the six stages) and a Close date range (from and to). Active filters show as chips above the table, such as "Stage: Won", "Close date: Oct 1 to Oct 31, 2026", "Reached Proposal, past 12 months" or "Stopped at Proposal, past 12 months". Each chip has a button to remove it, and a Clear filters button removes them all. The footer count reads "1–4 of 4 deals matching these filters", or "1–1 of 1 deal matching these filters". Filters live in the address, so a link from the dashboard opens the table already filtered. "Reached a stage" and "Stopped at a stage" can only be set from the sales funnel. With no matches: "No deals match these filters." and a Clear filters button.

### [SCR-6] Organization page

- Header: name, industry chip, website link, and Edit and Delete buttons.
- Figures: open pipeline, expected revenue, and revenue won to date.
- Left column: Details (website, industry, notes); Contacts (name, job title, status chip, and an "Add contact" button with this organization filled in); Deals (name, stage chip, value, close date with any Late chip, and an "Add deal" button with this organization filled in).
- Right column: the timeline. Activities are logged on contacts and deals, so the timeline has a note saying so instead of a Log activity button.

### [SCR-7] Contact page

- Header: name, job title and organization (a link), status chip, email (opens the mail app) and phone, with Log activity, Edit and Delete buttons.
- Left column: Details, the organization (name, industry, website), and the deals where they're the main contact.
- Right column: the timeline.

### [SCR-8] Deal page

- Header: name, stage chip, any Late chip, organization and main contact (links), with Log activity, Edit and Delete buttons.
- A stage track showing New, Qualified, Proposal and Negotiation as steps, then Won or Lost, with the current stage highlighted. It's for display only.
- Figures: value, probability, expected revenue, and the close date ("Expected close" while open, "Closed" once Won or Lost).
- The timeline.

### [SCR-9] Timeline entries

- Grouped under day headings ("Today", "Yesterday", "November 24, 2026").
- **Activity:** a type icon in a round tinted badge, the type ("Call"), the full description with its line breaks, the time, any link to the record it came from, and the follow-up if there is one: a checkbox to mark it done and "Follow up by Dec 4, 2026". An overdue follow-up shows in dark Raspberry; a done one is struck through with "Done". A menu holds Edit and Delete.
- **Stage or status change:** an icon and the text, such as "Moved from Proposal to Negotiation", with no menu.

### [SCR-10] Forms

Forms open as dialogs 560 pixels wide, titled "New deal" or "Edit deal". Required fields are marked. Errors show under the field when it loses focus and when the user saves, in space kept for them, so a message appearing never moves the fields below it. Save is disabled while saving. Organization and contact pickers are searchable lists that ask the backend as you type, so they stay quick with thousands of records.

- **Organization:** Name, Website, Industry (free text with suggestions from industries in use), Notes.
- **Contact:** Name, Email, Phone, Job title, Organization (optional, with "No organization"), Status (Lead, Qualified or Customer). If the organization changes and the contact is the main contact on deals at the old one, the form says "Dana Whitfield is the main contact on 2 deals at Bramblewood Air. Saving clears the main contact on those deals."
- **Deal:** Name; Organization (required); Main contact (lists only that organization's contacts, says "Choose an organization first" until one is chosen, and is cleared when the organization changes); Stage; Value (USD, whole dollars, with a `$` in the box); Probability (%, with a hint such as "Usual for Proposal: 50%"); Close date (labeled "Expected close date" for open stages and "Close date" for Won and Lost). Choosing a stage fills in the probability and close date as described in Decision 9.
- **Activity:** Type (Note, Call or Email), Description, When (date and time, starting at now), Follow-up date (optional, a date with no time), and Done (shown once a follow-up date is set). Titled "Log activity" or "Edit activity".

Dates use a calendar picker so they look the same in every browser.

### Pipeline

- **[SCR-11] Header:** the title, with the line "Drag a card to change its stage or its place in a column." under it.
- **[SCR-11] Figures band:** a Midnight band under the header, matching the dashboard's, with three figures for the deals still open: Open pipeline (`$2,660,000`), Expected revenue (`$1,162,250`) and Open deals (`19`). Labels are in Mist muted and figures in white JetBrains Mono. The "Add deal" button sits at the band's right end.
- **[SCR-12] Columns:** six white panels side by side, filling the width, each scrolling on its own and filling the window's height. Every column's cards are the same width, whether or not its scrollbar takes up room. Each column header shows a square in the stage's color, the stage name, the number of cards, and an "Add deal" button (a plus icon). Under that, a thin bar in the stage's color shows the column's value against the largest column, then the column's Value and Expected revenue side by side. The second is labeled "Expected" so that it fits a column at 1,280 pixels wide, and screen readers hear "Expected revenue". The Won and Lost columns add "Closed in the past 90 days".
- **[SCR-12] Cards:** light gray (Card gray), rounded, with no shadow at rest. Under the pointer a card turns white with a thin Cerulean outline and a soft shadow, to show it can be picked up. Each card shows:
  - the deal name, two lines at most
  - the organization
  - the value in JetBrains Mono and the probability, with a "Late" chip at the right if the deal is late
  - the main contact (or "No main contact") and the close date, such as "Dec 15, 2026"

  The column tells whether the date is expected or actual; pointing at the date says "Expected close" or "Closed". A late card shows its close date in dark Raspberry.
- **[SCR-13] Dragging:** the whole card is the handle. While dragging, a Cerulean line shows where the card will land and the column under it is tinted. Columns scroll when the card nears their top or bottom, and the board scrolls sideways near its edges. A card can be dropped anywhere in any column, including higher or lower in its own column. Dropped outside the cards, it lands by the pointer's height: between the cards around it, or at the bottom below the last card. Dropped on a column's header, it lands at the top of that column.
- **[SCR-14] On drop:** the card stays where it was dropped, and the column and board figures change at once, worked out in the browser from the cards on the board. The move is then saved. If saving fails, the card goes back and an error message shows. Moving to Won shows a message such as "Fleet planning study moved to Won. Dana Whitfield is now a customer."
- **[SCR-15] Clicking** a card without dragging opens the deal's page.
- **[SCR-16] Adding:** a column's "Add deal" button opens the deal form at that stage, and the new card appears at the top of that column.
- **[SCR-17] Won and Lost columns** total the cards they show. Their expected revenue is the full value for Won and $0 for Lost.
- **[SCR-18] Many cards:** each column draws only the cards in view, so a column of a thousand cards stays quick.

### Dashboard

The dashboard answers "how are sales going" at a glance. Every money figure is in US dollars. "Past 12 months" means the current calendar month and the 11 before it.

**[SCR-19] Header:** "Dashboard", with today's date beside it in Instrument Serif ("Monday, November 30, 2026"), and the "Add deal" button at the right, which is disabled until there's an organization.

**[SCR-19] Arrangement**, as in the chosen mockup:

1. The Midnight band, full width: the headline figures on the left and Revenue won by month on the right.
2. Three equal panels: Follow-ups, Open pipeline by stage, and Won and lost by month. The Follow-ups heading and first items are visible without scrolling at 1440 × 900.
3. Sales funnel (five twelfths wide) beside Recent activity (seven twelfths).

**[SCR-20] The Midnight band** is the dashboard's one bold element. Its left column holds the figures:

| Figure | How it's shown | Note under it |
|---|---|---|
| Revenue won, past 12 months | Large, in white JetBrains Mono | "10 deals won, average $108,000". With none won, "No deals won yet" |
| Open pipeline | A row with the label at left and the figure at right | "19 open deals" |
| Expected revenue (each open deal's value × probability, summed) | Same | "Weighted by probability" |
| Win rate (won ÷ (won + lost), for deals closed in the past 12 months) | Same | "10 won, 6 lost". With none closed, the figure is "None" and the note "No closed deals yet" |

Rows are separated by faint Sea Mist lines. Labels are in Sea Mist and notes in Mist muted.

**Charts and lists:**

- **[SCR-21] Revenue won by month** (in the band): a line chart over the past 12 months. The line is Sea Green, straight between months, with a dot on each month and a light, solid Sea Green fill under it. A dashed line marks the monthly average, labeled "Monthly average $90K". The y-axis uses short amounts (`$100K`, `$1.2M`), and a legend names both lines. Pointing at a month shows "October 2026, 2 deals", "$175,000" and "Click to see these deals".
- **[SCR-22] Won and lost by month:** a bar chart over the same months, on one dollar scale. For each month, a Sea Green bar rises above a center line for the value won, and a gray bar hangs below it for the value lost. Gridlines mark round amounts on both sides. A legend says "Won, above the line" and "Lost, below it". The footer gives the totals: "Won, 10 deals $1,080,000" and "Lost, 6 deals $470,000". Pointing at a month shades it and shows the month, "Won $175,000, 2 deals", "Lost $105,000, 1 deal" and "Click to see these deals".
- **[SCR-23] Open pipeline by stage:** the pipeline visual. Each open stage has a row:
  - its name and deal count, with its value at the right
  - a horizontal bar in the stage's color, whose full length is the value and whose darker part is the expected revenue
  - "Expected revenue" with that amount at the right

  The footer gives the open pipeline and expected revenue totals. An "Open the pipeline" link in the panel heading opens the Pipeline.
- **[SCR-24] Sales funnel:** a funnel read top to bottom, with the stages in the order New, Qualified, Proposal, Negotiation, Won. A line under the heading says "Value that reached each stage, past 12 months. The light ends of each band went no further." Each stage is a row with:
  - its name and the value that reached it, at the left ("Proposal", "$2,915,000")
  - a centered band in the stage's color, as wide as the value that reached it, so the shape narrows as value drops away (at least 4 pixels wide, so a small stage stays visible). The band's solid middle is the value that moved on to the next stage, as wide as the next band and directly above it. Its light ends are the value that went no further.
  - under "Stopped here" at the right, the value that went no further, split into what's still open ("$755,000 open") and what was lost ("$225,000 lost"). A part with no deals isn't shown, a stage where every deal moved on shows "None", and Won has nothing here.

  Between two bands, a light version of the upper stage's color joins its solid middle to the next band and shows the share of value that moved on ("66% moved on"). A stage's tooltip gives the deals that reached it, including those that moved on ("22 deals reached Proposal, including the 15 that moved on"); Won's gives its share of New's value instead.

  A sentence under the funnel sums it up: "Of the $4,210,000 that entered the funnel, $1,080,000 (26%) was won, $2,660,000 is still open and $470,000 was lost." The last three amounts add up to the first. The funnel covers deals that are open now or were closed in the past 12 months. Which stages a deal has reached:
  - A Won deal has reached every stage.
  - An open deal has reached every stage up to the furthest one it's in now or has been in, by its stage history.
  - A Lost deal has reached every stage up to the furthest open stage it was in before it was lost.

  A deal went no further than the furthest stage it reached, so an open deal that moved back counts as still open at the furthest stage it reached.
- **[SCR-25] Follow-ups:** two groups, Overdue (with a count in a Raspberry strong badge, gray when there are none) and Next 7 days (with a gray count). The panel heading gives the total, such as "13 open". Each item has a checkbox to mark it done, the description on one line, the contact or deal as a link under it, and when it's due at the right ("21 days overdue" in dark Raspberry, "Due today", "Due tomorrow", "Due Wed, Dec 2"). Overdue items are listed oldest first, and upcoming ones soonest first. Each group shows its first 3 items, and "Show all 6 overdue" or "Show all 7" opens the rest of that group in the panel. "Show fewer" closes it again.
- **[SCR-26] Recent activity:** the 10 newest timeline entries from across the app (activities, stage changes and status changes). They're grouped under "Today", the day's name and date for the past week ("Friday, November 27"), and "Earlier". Each entry shows its type icon, its text, its record as a link and a time ("2 hours ago", "Yesterday", "Nov 24").

**[SCR-27] Drilling in.** Every figure and chart part opens the Deals table with filters set (Decision 12):

| Click | The Deals table shows |
|---|---|
| Revenue won | Won deals closed in the past 12 months |
| Open pipeline or Expected revenue | Open deals: New, Qualified, Proposal and Negotiation |
| Win rate | Won and Lost deals closed in the past 12 months |
| A month on Revenue won by month | Won deals closed that month |
| A month's won bar or lost bar on Won and lost by month | Won deals, or Lost deals, closed that month |
| A stage row in Open pipeline by stage | That stage's deals |
| A stage of the sales funnel (its name, value or band) | Deals that reached that stage, among deals open now or closed in the past 12 months |
| A stage's open amount in the sales funnel | Open deals that went no further than that stage |
| A stage's lost amount in the sales funnel | Deals lost in the past 12 months that went no further than that stage |

Clickable parts show a hand pointer and a light highlight under the pointer, and their tooltip ends with "Click to see these deals". Each can be reached with the Tab key and opened with Enter, and has a label for screen readers, such as "October 2026: won $175,000 from 2 deals. Show these deals."

A month, bar or funnel part with no deals isn't a link, so it isn't a Tab stop and never opens an empty table. A month on either chart still shows its tooltip, without "Click to see these deals". The band's figures and the rows of Open pipeline by stage are always links.

**[SCR-28]** The dashboard loads fresh figures each time it opens, so it reflects a deal just marked Won or a follow-up just added.

### Empty states

With no data, every screen still looks finished:

- **[SCR-29] Dashboard:** a "Get started" panel at the top with three steps (Add an organization, Add a contact, Add a deal), each with a button that opens its form. A finished step shows a check and "Done", Add a deal waits until there's an organization, and the panel stays until there is at least one of each. The band's figures show `$0` and `0`. Charts keep their axes with a short note in the middle ("No deals won in the past 12 months"). Follow-ups says "No follow-ups due. Log an activity on a contact or deal and give it a follow-up date." Recent activity says "Nothing yet."
- **[SCR-30] Tables:** inside the panel, a headline in Instrument Serif ("No organizations yet"), one line on what goes here ("Add the companies you do business with."), and the add button.
- **[SCR-30] Deals and Pipeline with no organizations:** "Deals belong to an organization. Add an organization first." with an "Add organization" button.
- **[SCR-30] Pipeline with organizations but no deals:** all six columns with their headers, $0 totals, "No deals" in each column, and working "Add deal" buttons.
- **[SCR-30] Record pages:** an empty timeline says "No activity yet." with Log activity where it applies. Empty Contacts and Deals lists on an organization page show their add buttons.

## Visual design

The brand guidelines take priority over general design guidance. The look is calm and precise: plenty of white space, few lines, color used for meaning, and figures set in a monospace font so they line up.

### [VD-1] The Midnight band

The look follows the mockup `docs/mockups/option-b-midnight.html`, with its screenshot `option-b-midnight.png` beside it. It was chosen over the two other mockups in that folder because it looks very modern and has a nice feel to it. Its one bold element is the Midnight band at the top of the dashboard, holding the headline figures and the revenue chart, and repeated on the Pipeline for the board figures. Everything else is quiet white panels with table-style lists. Where this spec and the mockup differ, this spec wins.

### [VD-2] Colors

| Name | Hex | Use |
|---|---|---|
| Page | `#F0F4F5` | Page background |
| Panel | `#FFFFFF` | Panels, cards, tables, dialogs |
| Midnight | `#073B4C` | Main text, top bar, Negotiation |
| Muted ink | `#4C727E` | Secondary text (5.2:1 on white, 4.7:1 on the page background) |
| Divider | `#E4E9EB` | Lines between table rows and list items |
| Input border | `#7E99A2` | Borders of text boxes and pickers (3:1 on white) |
| Sea Mist | `#CDD8DB` | Text on the top bar and labels on the Midnight band (8.3:1); Lost chip with Midnight text |
| Mist muted | `#9FB6BD` | Notes, chart labels and axes on the Midnight band (5.7:1) |
| Card gray | `#F4F7F8` | Pipeline cards at rest inside the white columns |
| Grid line | `#EDF1F2` | Chart gridlines on white |
| Sea Green | `#06D6A0` | Primary button, current section, Won and Customer chips (Midnight text), Revenue won line and Won bars |
| Sea Green hover | `#06C593` | Primary button on hover (Midnight text, 5.4:1) |
| Sea Green text | `#047D5E` | Sea Green text on white |
| Marigold | `#FFC145` | Qualified chips (Midnight text), charts |
| Marigold text | `#8A6825` | Marigold text on white |
| Coral | `#F78C6B` | Proposal chips (Midnight text), charts |
| Coral text | `#A15B46` | Coral text on white |
| Cerulean | `#118AB2` | Focus rings, drop line, New and Lead in charts |
| Cerulean strong | `#107EA3` | New and Lead chips with white text (4.6:1) |
| Cerulean text | `#0F7799` | Links |
| Raspberry | `#EF476F` | The brand's alert color, for alert fills with no small text. Not used on any screen today |
| Raspberry strong | `#C43A5B` | Late chip, overdue count badge and delete buttons with white text (5.1:1); overdue and late text on white |
| Lost gray | `#A8BAC0` | Lost bars in charts |

Stage and status chips are solid pills in the stage's color with the brand's paired text: Midnight on Sea Green, Marigold, Coral and Sea Mist, white on Cerulean strong and Midnight. Raspberry is only used for alerts and deleting. No gradients, no colored borders on one side of anything, and no line across the top of the page.

### [VD-3] Type

All fonts are served by the app from `@fontsource` packages.

| Use | Font | Size and weight |
|---|---|---|
| Page title | Instrument Sans | 28 px, semibold |
| Panel title | Instrument Sans | 15 px, semibold |
| Body, table cells, form fields | Instrument Sans | 14 px, regular |
| Labels, notes and captions | Instrument Sans | 12 to 13 px, regular or medium |
| Dates | Instrument Sans with tabular figures | the size of the text around them |
| Dashboard date, empty-state headlines | Instrument Serif | 20 px |
| Revenue won on the dashboard band | JetBrains Mono | 42 px, medium |
| Other figures on the dashboard and pipeline bands | JetBrains Mono | 18 to 20 px, medium |
| Money, percentages and counts in tables, lists and cards | JetBrains Mono | 13 to 14 px, medium |

JetBrains Mono is used only for money, percentages and counts. Dates, labels and chart axes stay in Instrument Sans.

### [VD-4] Shape and spacing

- 4-pixel spacing grid. Panels have 24 pixels of padding, with 24 pixels between panels.
- Corners: the Midnight bands 16 px, panels 14 px, pipeline cards 9 px, buttons and inputs 8 px, chips and count badges fully rounded.
- Panels have no outline and no shadow. A pipeline card gets a soft shadow under the pointer and a larger one while it's dragged.
- Lists inside panels are laid out like tables: figures right-aligned, rows separated by Divider lines.
- Buttons: primary is Sea Green with Midnight text; secondary is a light Midnight tint with Midnight text; delete is Raspberry strong with white text; icon buttons are plain until hovered.
- Every control shows a 2-pixel Cerulean focus ring when reached by keyboard.
- Icons come from the Lucide set: note, phone, mail, an arrow for stage changes and a person with a check for status changes.
- Transitions are short (150 ms) and turn off when the computer asks for reduced motion.

### [VD-5] Charts

- Labels and axes in Instrument Sans, 11 px: Muted ink on white, Mist muted on Midnight.
- Solid hairline horizontal gridlines only: Grid line on white, Sea Mist at 12% opacity on Midnight.
- Lines are 2 px and straight between months, with a dot on each month. Averages are dashed lines with a label.
- Bars have 2 px rounded ends.
- Tooltips are white panels with the month or stage, the exact amount in JetBrains Mono, such as `$175,000`, and "Click to see these deals" on clickable parts.
- Every series has a text label or legend, so color is never the only cue.

## Sample data

**[SD-1]** The sample data belongs to a small aviation consulting firm. It's generated from a fixed random seed with dates counted back and forward from the day it's loaded, so every reset gives the same shape of data, and it always looks current. All names are invented: no real companies or people. Websites and emails use the reserved `.example` domain, and phone numbers use the fictional 555-0100 to 555-0199 range.

- **15 organizations:** 4 airlines (a mainline carrier, a regional, a low-cost carrier and a cargo airline), 3 aircraft lessors, 1 engine lessor, 3 MROs, 2 airports, 1 business aviation operator and 1 aircraft finance bank. About half have notes.
- **40 contacts:** 12 leads (4 with no organization yet), 10 qualified and 18 customers, with real-world job titles such as VP Network Planning, Director of Fleet Planning, Head of Asset Management, Chief Financial Officer, Technical Director and Airport Director.
- **35 deals,** named for consulting and analysis engagements such as "Fleet planning study", "A320neo portfolio valuation", "Lease return condition review", "Maintenance reserve analysis", "Route network profitability review", "ATR 72 replacement mission analysis", "Direct operating cost benchmark", "Sale-leaseback due diligence", "MRO hangar capacity study", "Airport traffic forecast" and "Engine shop visit cost forecast".
  - Stages: New 5, Qualified 5, Proposal 5, Negotiation 4, Won 10, Lost 6.
  - Values from $25,000 to $500,000, rounded to $5,000, with about 25 of them between $50,000 and $200,000.
  - Won and Lost deals closed across the past 12 months, with at least one win in 9 of those months, and 4 wins and 2 losses in the past 90 days so the board's Won and Lost columns have cards.
  - Open deals expected to close in the next 3 months, except 3 that are 5 to 40 days late.
  - 3 open deals have a probability set by hand.
  - All but 2 deals have a main contact, and every Won deal's main contact is a customer.
  - Every deal past New has a stage history that fits its current stage, and one skipped a stage.
- **80 activities** over the past 6 months: about 30 calls, 25 emails and 25 notes, about 45 on deals and 35 on contacts. Follow-ups: 6 overdue (1 to 21 days), 7 in the next 7 days (one due today and one tomorrow), 4 further out (10 to 30 days), and 12 already done.
- **About 10 status changes,** such as Lead to Qualified and Qualified to Customer, consistent with the won deals.

**[SD-2]** A separate **large data set** for performance tests has 5,000 organizations, 5,000 contacts, 5,000 deals and 5,000 activities, with stage histories. Its first 1,000 deals are in New, so the board has a column of over 1,000 cards. Only the tests load it.

## Performance

The targets assume the large data set on a typical laptop.

- **[PF-1]** Each table request (search, sort or page) answers in under 200 ms. The dashboard answers in under 300 ms, and the pipeline in under 500 ms.
- **[PF-2]** Every screen is usable within 1 second of opening it. Search results appear within 1 second of the last keystroke, including the 250 ms pause.
- **[PF-3]** Dragging a card stays smooth. The drag-and-drop library doesn't redraw the board during a drag, and columns draw only the cards in view.
- **[PF-4]** The pipeline request returns only the fields a card shows.

## Testing

`npm test` runs all three kinds of automated test. Passing them is necessary, but some things also need a person to check (TS-4).

**[TS-1] Backend unit tests (pytest)**, against a temporary database:

- Stage rules for each kind of move: probability reset, a hand-set probability kept until the next move, close date saved and restored, Won to Lost, a reopened deal with no saved date, a deal created as Won.
- Contact becomes a customer on Won, with a status change recorded, and nothing recorded when they're already a customer.
- Main contact: refused from another organization, cleared when the deal's organization changes, cleared when the contact changes organization.
- Deletes: an organization with deals refused, an organization's contacts kept, a contact's deals kept and activities deleted, a deal's activities deleted.
- Timelines: the right entries for each kind of record, newest first, including deal activities on the contact's and organization's timelines.
- Follow-up groups at the edges: yesterday, today, 7 days and 8 days away, and done.
- Late at the edge (close date yesterday and today).
- Dashboard figures against a small hand-built data set, including the funnel with a skipped stage, a Lost deal and a deal that moved back, and each stage's value adding up to the next stage's plus what's still open and what was lost.
- Card positions after moves within and between columns.
- Search, sort, filter and paging for each list, including the Deals filters: several stages, a close date range with both ends included, and "reached a stage" and "stopped at a stage" matching the funnel's counts.
- The dashboard's monthly won and lost values add up to its totals.
- Start fresh empties the database and a restart doesn't refill it. A new database is filled with the sample data. Data written once is still there when the app starts again.
- The seed command: `yes` replaces the data, anything else changes nothing, `--yes` skips the question.
- The sample data matches the counts and rules above.
- Response times against the large data set.

**[TS-2] Frontend unit tests (Vitest):** money, percentage and date formats; follow-up due labels; the deal form filling in probability and close date when the stage changes; board and column totals after a move; delete dialog wording from the counts; the Deals table address built from each dashboard click; filter chip wording.

**[TS-3] End-to-end tests (Playwright Test, installed Google Chrome):** they start their own servers and reset the test database before each test. Any error in the browser console fails the test, apart from the line Chrome logs for each 404, 409 and 422 response. The app expects and handles those: a missing record, a blocked delete and a field error.

1. The app opens on the dashboard, and every section shows sample data.
2. Organizations, contacts and deals: add, search, sort, page, edit and delete from each table, with every change still there after a refresh. The delete dialogs, including an organization with deals, with a deal moved and another deleted from the dialog.
3. The contacts status filter; linked records on each record page; the main contact picker listing only the organization's contacts.
4. The pipeline: drag to another column and check the stage and probability in the Deals table; reorder within a column and check it after a refresh; totals change as soon as the card drops; add a deal in a column; a late card; Won sets today's date and makes the contact a customer; moving back to an open stage restores the expected close date; old Won and Lost deals don't show.
5. Activities: log one on a contact and on a deal with a follow-up; timelines in order, including the deal's activity on the contact and organization timelines and the stage and status entries; follow-ups on the dashboard; mark one done.
6. The dashboard changes after a deal is won and after a follow-up is added. Clicking a month on each chart, a stage row, a funnel stage and each figure opens the Deals table with the right filter chips and the same number of deals the dashboard showed; removing a chip widens the list, and the filters survive a refresh.
7. Start fresh: every screen with no data, then adding the first records from the empty states. No screen lets the window itself scroll, which would take the top bar with it.
8. With the large data set, each screen opens and each search returns within 1 second.

**[TS-4] By hand:** someone uses every section and every action in Chrome the way a salesperson would, checks each screen by eye against the mockup, and checks the browser console for errors. The same walk-through is repeated in the latest Edge, Safari and Firefox. Restarting the app and checking that every change is still there is part of this walk-through. `npm run dev` is also checked on Windows and Linux. `docs/STATUS.md` lists the checks still to be done.

## Libraries

**[LIB]** Popular, well-supported libraries, as `docs/TECH_STACK.md` asks:

| Need | Library |
|---|---|
| UI | React, TypeScript, Vite |
| Routing | React Router |
| Fetching and caching | TanStack Query |
| Tables (sorting, paging) | TanStack Table |
| Drawing only the cards in view | TanStack Virtual |
| Drag and drop | Pragmatic drag and drop (`@atlaskit/pragmatic-drag-and-drop`, with its hitbox and auto-scroll packages), chosen because it doesn't redraw the board during a drag |
| Styling and components | Tailwind CSS with shadcn/ui-style components on Radix primitives (dialogs, menus), cmdk for the searchable pickers and React Day Picker for the calendar |
| Forms and validation | React Hook Form with Zod |
| Charts | Recharts. The sales funnel and Open pipeline by stage are drawn by the app |
| Dates | date-fns |
| Icons | Lucide |
| Messages | Sonner |
| Fonts | `@fontsource` packages for Instrument Sans, Instrument Serif and JetBrains Mono |
| Backend | FastAPI, Uvicorn, SQLAlchemy Core, Pydantic with email-validator |
| Tests | Vitest with Testing Library, pytest with HTTPX2 (`httpx2`), Playwright Test. Coverage with `@vitest/coverage-v8` and pytest-cov |
| Lint and format | Prettier and ESLint 9 for TypeScript (with typescript-eslint, React Hooks and jsx-a11y rules), Ruff for Python. The repo root has TypeScript 6 for ESLint only, because typescript-eslint doesn't support TypeScript 7 yet |
| Types | tsc (TypeScript 7) for the frontend, ty for the backend |
| Secrets | gitleaks, installed on the computer |
