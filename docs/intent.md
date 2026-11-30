# Intent: the Accountable MVP

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Proposed outcome

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance. Deals won and revenue won month by month, the open pipeline and its expected revenue (each deal's value times its probability of close), a sales funnel showing how much value reaches each stage, recent activity, and the follow-ups that are coming up or overdue. It should be visually stunning, with at least a line chart, a bar chart and a visual of the pipeline. Which figures each one shows, and how, is the designer's call.
- **Organizations**: the companies we do business with. Open one to see its contacts, its deals and a timeline combining everything that has happened with them.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them, including activities logged on deals where they're the main contact.
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and its timeline. A deal still open after its expected close date stands out, in the table and on its pipeline card.
- **Pipeline**: the deals as cards on a board, one column per stage. Drag a card to another column to change the deal's stage, or within a column to change its place; a card can be dropped anywhere in a column, and it stays where it was dropped. A new deal can be added straight into a column, at that stage. The board shows the total value and expected revenue of the deals still open, each column shows its own, and the figures change as soon as a card moves. The Won and Lost columns show the deals closed in the past 90 days; older ones stay in the Deals table and on the dashboard.

Every table has a search box, columns you can sort by clicking their headings, a way to add a new record, and edit and delete on each row. That's how we add a new deal, a new lead or a new customer. Deleting asks first, and says what will happen to the records linked to the one being deleted:

- Deleting a contact keeps their deals, with no main contact, and deletes the activities logged on them.
- Deleting a deal deletes the activities logged on it.
- Deleting an organization keeps its contacts, with no organization. An organization that still has deals can't be deleted: the dialog lists its deals so they can be moved to another organization or deleted first.

From any contact or deal you can log an activity (a note, call or email) and give it a follow-up date (a date, with no time). A follow-up shows on the dashboard as a task until it's marked done: overdue if its date is before today, upcoming if its date is between today and 7 days from now. Follow-ups further out don't show on the dashboard until they're within 7 days. Activities can be edited and deleted too.

When a deal moves to another stage, including Won or Lost, an entry such as "Moved from Proposal to Negotiation" appears in its timeline and in the dashboard's recent activity by itself. When a contact's status changes, by hand or because a deal was won, an entry such as "Status changed from Qualified to Customer" appears the same way in the contact's timeline and in the recent activity.

### Four kinds of record

- **Organization**: a company we do business with. Name, website, industry and notes. An organization has many contacts and many deals.
- **Contact**: a person we deal with. Name, email, phone, job title, the organization they belong to (optional, so a lead can be added before their company is known), and a status (lead, qualified or customer). A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale. Name, the organization it is with (required) and its main contact (optional, and one of that organization's contacts; changing a deal's organization clears its main contact), its stage (New, Qualified, Proposal, Negotiation, Won or Lost), its value in US dollars, its probability of close, and its expected or actual close date. Each stage has a usual probability of close: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100% and Lost 0%. A deal takes its new stage's probability when it moves; a probability set by hand is kept until the stage changes. When a deal moves to Won or Lost, its close date becomes today, and it can still be edited. When a deal moves to Won, its main contact becomes a customer if they aren't one already. When a won or lost deal moves back to an open stage, its close date goes back to the expected close date it had before it was closed, and its main contact keeps their status.
- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (note, call or email), the contact or deal it relates to, a description and when it happened, and optionally a follow-up date and whether it's done.

### Sample data

Accountable comes with realistic sample data for a small aviation consulting firm, so every screen looks alive the first time it starts: about 15 client organizations across the industry (such as airlines, aircraft lessors, MROs and airports), about 40 contacts at every status, about 35 consulting and analysis engagements as deals at every stage, valued from $25,000 to $500,000 with most between $50,000 and $200,000 (including deals won and lost over the past 12 months, deals expected to close in the next 3 months and a few running late), and about 80 activities with some follow-ups due soon and some overdue.

When the user is ready to enter real data, a "Start fresh" action in a small Settings menu empties every organization, contact, deal and activity. It asks first, and says that everything will be deleted. The app stays empty after a restart; only the reset command brings the sample data back. With no data, every screen still looks finished and shows how to add the first record.

### Look and feel

The look follows Accountable's brand guidelines, which take priority over any general design guidance. The MVP is light mode, designed for a laptop or desktop screen.

## Affected users and systems

- One salesperson at a small aviation consulting firm, using Accountable on their own computer every day. The rest of the sales team joins later.
- No other systems are involved yet.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch. It warns that all current data will be replaced and waits for the user to type yes, unless it's given a flag to skip the question.
- It stays quick with up to about 5,000 records in each table: tables page through their results, and searches and screens respond in under a second.
- It works in the latest Chrome, Edge, Safari and Firefox.
- Not in the MVP: sign-in, user accounts or several users; a dark mode or a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Success criteria

1. Someone non-technical can start Accountable with the one documented command, open it in a browser and land on the dashboard, with sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. Deleting asks first, and linked records are kept, unlinked or deleted as described above; an organization that still has deals can't be deleted. The reset command asks to confirm, then brings back the sample data. Start fresh asks first, then empties the app; it stays empty after a restart, and every screen still looks right with no data.
3. Contacts can be filtered by status, and each record's page shows the records it's linked to. An organization's page shows a timeline of its contacts and deals. A deal's main contact can only be chosen from its organization's contacts.
4. Dragging a deal to another column on the pipeline changes its stage and its probability of close, and the deals list shows both. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board's and the columns' totals and expected revenue change as soon as the card moves. A deal added in a column starts at that stage, and late deals stand out. Moving a deal to Won or Lost sets its close date to today, and moving it to Won makes its main contact a customer. Moving it back to an open stage restores its earlier expected close date. The Won and Lost columns show only the deals closed in the past 90 days.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and so does an entry for each change of deal stage or contact status. An activity logged on a deal also appears on its main contact's timeline and its organization's. Follow-ups show on the dashboard as overdue, or as upcoming when due within 7 days, until they're marked done.
6. The dashboard's figures match the data, and they reflect a deal marked won or a new follow-up.
7. Every screen is sharp, modern and professional, and follows the brand. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
8. With about 5,000 records in each table, searching, sorting, paging and every screen still respond in under a second.
9. Before it's called done, someone has used it end to end in a real browser, the way a salesperson would: every section and every action above, each screen checked by eye, with no errors in the browser's console. The automated tests run in Chrome, and the app is also checked by hand in the latest Edge, Safari and Firefox. Passing tests is necessary, but it isn't enough.

## Open questions

- Sign-in, several people sharing the same data, and a record of who did what are for a later intent.
- Making Accountable available to people beyond the computer it runs on is for later too.
