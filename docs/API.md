# HTTP API

All paths below are relative to /api. Use JSON except for multipart file upload and binary downloads. Include cookies and X-Paisa set to 1 on every write. Only POST /auth/login accepts unauthenticated requests. It accepts email and password and sets an HTTP-only session. GET /auth/me reads the identity. POST /auth/logout clears the cookie. Invalid sessions return 401 and origin or CSRF failures return 403.

Collections support GET and POST, with GET, PATCH and DELETE on /:id. Writes return the persisted document or an ok flag for deletion. Inputs are validated by the module Zod schemas. Dates and money follow DATABASE.md.

## Personal

For month navigation, GET /personal/dashboard?view=month&month=YYYY-MM limits transactions, calendar and period totals to the selected month. Account balances cover all dates. The expenseTitles list keeps suggestions from earlier months available. Omit view for the original full history.

- Collections under /personal include accounts, categories, transactions, recurring and budgets.
- GET /personal/dashboard, /personal/calendar and /personal/statistics return a common read model. Use month for budgets and from, to, type, category, account, search, min, max and sort for transaction filtering. History pagination is local.
- POST /personal/budgets/copy accepts month. POST /personal/recurring/:id/confirm processes a due entry.
- GET /personal/export accepts the same transaction filters and format csv or xlsx.
- GET /personal/split-imports/:groupId lists active accounts, expense categories and imported keys. Expense keys are expense IDs and settlement keys use `settlements/<paymentId>`.
- POST /personal/split-imports/:groupId/settlements/:paymentId accepts category, account (any active Money Manager account ID) and date. It copies the mapped participant's outgoing payment as an independent expense using the stored amount. Duplicate imports return 409 while the expense exists. Later changes do not sync.

## Split

GET /split/contacts returns names and optional emails exclusively from the private contact list. An absent list returns an empty array. Invalid configuration returns 503. The client filters out current group members.

GET /split/dashboard?view=summary returns group metadata with total, memberCount, pending and the mapped participant's net, plus the six most recent active-group expenses in recent. GET /split/dashboard?groupId=UUID returns one complete group in groups or an empty array after deletion. Without parameters the response still includes all ledgers.

- GET /split/dashboard returns independent group ledgers. The /split/groups collection supports POST /:groupId/duplicate.
- Under /split/groups/:groupId use members, expenses and settlements collections. GET balances, suggested-settlements and email-history return arrays.
- Expense payers contain id and amount. Each splits entry has id and optional value. Exact uses paise, Percentage uses basis points and Weighted uses positive relative integers. The server derives share amounts.
- GET reports/pdf or reports/excel under a group or members/:memberId downloads the current report.
- POST members/:memberId/email/preview takes a request boolean. POST email/send under the same participant accepts the preview token and digest, request, subject, message, pdf, excel and confirm. Set groupPdf true on both preview and send for a complete group PDF. Keep request and excel false and pdf true. Each call targets a single participant. A payment request requires a positive direct suggestion to the owner and includes a PDF.

## Shared

GET and PATCH /settings and /settings/payment-profile manage theme and payment details. POST /settings/payment-profile/qr accepts amount in paise. POST /settings/email/test verifies SMTP transport. POST /settings/files takes a multipart file field. GET /settings/files/:id reads it. GET /settings/backup accepts scope personal, split or all. POST the parsed object under content for preview and add confirm true and mode merge or replace for restoration.
