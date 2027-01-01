# Delivery checklist
- [x] 1. Workspaces, replica set, login and shell
- [x] 2. Personal records and calendar
- [x] 3. Analytics, budgets, recurring and exports
- [x] 4. Groups, allocation and settlements
- [x] 5. Reports, QR and mail
- [~] 6. Restore, security, checks and operations

Checks indicate implemented local workflows. Production validation remains open. Use the commands in README.md for each phase. Run npm run check and npm test before continuing. Rebuild before browser tests.

## Phase records

1. Root manifests, docker-compose.yml, server/src/app.ts, index.ts, modules/auth and client/src/main.tsx establish protected navigation and login. No user collection. POST login and logout plus GET me under /api/auth. Lint and types passed with one test. Credentials must be supplied locally.
2. server/src/db.ts, modules/personal, client/src/components and features/personal added personal_accounts, personal_categories and personal_transactions. The corresponding /api/personal collections and calendar use transaction dates. Three tests passed with lint and types. Receipt storage arrived in phase 5.
3. modules/personal/planning.ts and features/personal/Charts.tsx added personal_budgets and personal_recurring_transactions. Dashboard, statistics, budgets, recurring and export routes are described in API.md. Five tests passed after chart and budget type fixes. A later replica-set test caught a numeric schema validation error and verified the fix. Recurrence catches up in batches of 366 per schedule per minute.
4. modules/split and features/split added split_groups, split_participants, split_expenses and split_settlements. The /api/split group routes support CRUD, duplication, balances and suggestions. Ten unit and authentication checks passed. The eleventh test exercises MongoDB isolation and CRUD. Archived groups remain accessible and are excluded from active dashboard totals.
5. modules/statements, modules/settings/profile.ts, modules/email, features/settings and features/split/Reports.tsx added app_settings, attachments, payment_profiles and split_email_logs. The report, payment-profile, files, email and history routes passed type and lint checks. The integration test reads an Excel settlement, generates PDFs and verifies mocked delivery, replay protection, stale previews and a four-person split. Live SMTP and bank app scanning remain unverified. The built-in PDF font uses INR and plain paisa-paisa branding. Unicode outside its supported range requires a suitable embedded font.
6. modules/settings/backup.ts, scripts, deploy, e2e and docs complete the local recovery and verification workflow. GET and POST /api/settings/backup export, validate and restore. Financial writes use audit_logs. Eleven Vitest tests passed including backup merge and replacement. Edge passed the desktop/mobile flow. No external email, payments or deployment occurred.

## Money Manager transaction history

- [x] Verified date grouping, amount sorting across days, filtered totals, reset and expense entry in Edge using a disposable database at desktop and 390px widths. The production build, lint, type checks and all 14 server tests passed.
- [ ] Check native month selection and the on-screen keyboard on a physical phone.

## Manual copy from Split Bills

- [x] Verified the two-field dialog on mobile, personal share calculation when another member paid, duplicate prevention, receipt and notes, and independent group balances and deletion. Lint, type checks, production build, 14 server tests and the browser suite passed with disposable test data.
- [ ] Verify the flow on the hosted app after deployment.

## Form dialogs

- [x] Verified outside dismissal in Money Manager and Split Bills at desktop and mobile widths. Inside clicks preserved the draft and reopening a dismissed account form cleared it. Checks, 14 server tests, build and browser tests passed locally.

## Save feedback, card labels and shared names

- [x] Phase 1. The API helper and app shell track pending writes, including uploads and requests inside native dialogs.
- [x] Phase 2. Personal account, category and history views label balances, status and daily totals.
- [x] Phase 3. Budget and recurring cards separate amounts, limits and schedule details.
- [x] Phase 4. Split Bills distinguishes group spending, personal obligations, member totals and payment history.
- [x] Phase 5. Email and statement routes resolve the mapped member's default “Me” from the payment profile. Without a display name they use “Group organizer”. Custom participant names stay intact.
- [x] Phase 6. Mobile styles account for safe areas, touch controls and scrolling dialogs. No database, endpoint or calculation changes. Run locally with `npm run dev`.
- [x] `npm run check`, `npm test` (14 tests on disposable databases with mocked SMTP) and `npm run build` passed.
- [x] `npm run e2e` passed in Edge and Playwright WebKit with desktop, 375px and 390px viewports. The test holds an account POST open to check the loader. Set `PAISA_WEBKIT=1` with Playwright WebKit installed to repeat the touch browser run.
- [ ] Check the on-screen keyboard, notch and home indicator on physical iPhones.

## Split Bills overview follow-up

- [x] Phases 4 and 6. Split Page.tsx and expenses.css now compare each member’s cost, upfront payment and balance above the report links. Settlement details remain under Balances. The other phases, API, database and calculations are unchanged.
- [x] Lint, types, 14 server tests and production build passed. Edge and WebKit passed the updated e2e/app.spec.ts checks for mobile totals, desktop contributions and multiple payers. Physical iPhone verification remains open.

## Member suggestions

- [x] Phases 1 and 4. Split routes protect GET /api/split/contacts with the existing session. Split Page.tsx and expenses.css support searching by name or email, selecting a contact and manually entering missing details. No database changes or effects on phases 2, 3 or 5.
- [x] Phase 6. README documents local and hosted configuration. Checks, 14 server tests, build and Edge and WebKit browser tests passed. Synthetic contacts cover matching, clearing stale emails, missing addresses and excluding existing members.
- [x] Hosted suggestions use only SPLIT_CONTACTS_JSON. Local development can read the ignored private list. Previous group members are excluded as a source.

## Phase 5 and 6 follow-up — group PDF

- [x] Show paid and share totals separately in the expense summary footer. Individual statements and settlement calculations are unchanged. No API or database changes.
- [x] `npm run check` and all 15 tests passed, including a PDF text check before and after full settlement. Visual layout was not manually reviewed.

## Phase 1 and 6 follow-up — local development

- [x] Added `dev:local` in package.json and scripts/mongo.mjs and documented it in README.md. No schema or API changes. Local and Atlas databases remain independent.
- [x] Verified local replica set startup and backend startup with the existing frontend. The homepage returned 200 and the unauthenticated session endpoint returned 401. Checks and 15 tests passed. A fresh combined launch was blocked by the running frontend on port 5173.

- [x] Phases 4 and 6. Split Bills now breaks down total expenditure into upfront payments, settlements and the remaining balance using existing group data. No API or database changes. Check, tests, build and desktop/mobile Playwright passed with disposable test databases. The browser assertion covers money to receive. Partial and full payments sent lack dedicated browser assertions.

- [x] Phases 4 and 6. Balances shows the same expenditure breakdown for each member in Payment requests. Check, 15 server tests, build and desktop/mobile Playwright passed with disposable databases. Browser coverage includes both payable and receivable rows at mobile width. No API or database changes.

- [x] Phase 6. Member expenditure rows use available width and wrap when needed. Check, server tests, build and Playwright passed. Verified inline amounts at 1600px and no page overflow at 390px. Intermediate widths were not individually tested.

- [x] Phases 2, 4 and 6. Settle Up offers a manual Money Manager expense for outgoing payments using a category, bank account and editable date. No schema change. Check, 15 server tests, build and Playwright passed with disposable databases. Duplicate settlements are blocked on import. Overlap with previously imported expense shares requires user review because payments cover group balances.

- [x] Phases 1–6. Measured startup, narrowed dashboard reads, added personal export indexes, batched group queries, deferred optional libraries and scoped client refreshes. Check, 15 server tests, build and desktop/mobile Playwright passed with disposable databases. See [performance report](PERFORMANCE.md) for measurements and open production checks.

- [x] Phases 2, 4 and 6. Settlement imports accept all active accounts. Member suggestions combine saved participants with optional private contacts. No schema changes. Check, 15 tests, build and Playwright passed with disposable databases, including Cash selection, cross-group suggestions and simulated Vercel routing. Live deployment remains unverified.

- [x] Phases 4 and 6. Private-list-only suggestions supersede the earlier combined lookup. Verified the local list format, check, 15 server tests, build and desktop/mobile browser test. Hosted routing was simulated with synthetic contacts. Production configuration and deployment remain outstanding.

- [x] Phases 5 and 6. Removed the Created on column from PDF summaries and aligned member totals. Check and 15 tests passed, including PDF date checks for expenses and settlements. Visual review of large reports remains open.

## Open production checks

- [ ] Validate SMTP with the intended provider and check statement appearance in the target mail client. Review uploaded QR contents manually.
- [ ] Exercise HTTPS, authenticated database credentials and disaster recovery on the intended deployment. Local development uses loopback only.
- [ ] For larger datasets, replace client-side pagination and in-memory reporting with bounded queries. Restore is limited to 32 MiB of JSON. Files use MIME and signature checks and size limits. They are not scanned for malware.
- [ ] Verify additional devices, keyboard-only workflows and long multilingual reports. The app uses a local shadcn-style button built with Radix Slot and CVA and native form controls and dialogs.
