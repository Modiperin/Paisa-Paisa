# Build a full-stack MERN personal finance application — paisa-paisa💵🗓️

## 1. Project overview

Build a complete, production-quality, responsive web application named **paisa-paisa💵🗓️**.

The application combines the essential functionality of two existing applications:

1. Money Manager Expense & Budget by Realbyte.
2. Splid — Split group bills.

The objective is to provide a single personal finance workspace where I can manage my personal finances and independently manage shared expenses with friends, family and other groups.

This must be a fully functional full-stack application, not a static UI prototype. All records must persist in MongoDB, and all frontend operations must communicate with actual backend APIs.

## 2. Critical architectural requirement

The application must contain two completely independent modules:

- Money Manager
- Split Bills

Both modules share the same authentication, application shell, navigation and general settings.

However:

- Creating a group expense must NOT create a personal expense.
- Creating a personal expense must NOT create a group expense.
- Group settlements must NOT update personal account balances.
- Personal transactions must NOT affect group balances.
- Group expenses must NOT consume personal budgets.
- Reports and statistics must remain independent.
- Do not implement automatic synchronization or financial integration between these modules.

Use separate backend services, routes, controllers and MongoDB collections for each module.

Provide a persistent module switcher in the application header or sidebar. Switching modules must update the sidebar navigation and display the relevant module dashboard.

Remember the last selected module using localStorage.

## 3. Mandatory technology stack

Use the MERN stack:

- MongoDB
- Express.js
- React.js
- Node.js

Additional technologies:

- React with Vite and TypeScript.
- Node.js and Express with TypeScript.
- Mongoose for MongoDB.
- Tailwind CSS.
- shadcn/ui components.
- Lucide React icons.
- React Router.
- TanStack Query for server state.
- Zustand for lightweight client state.
- React Hook Form and Zod.
- Recharts for financial charts.
- FullCalendar or a suitable custom responsive calendar.
- Day.js for date handling.
- ExcelJS for Excel reports.
- PDFKit for PDF reports.
- Nodemailer for SMTP email delivery.
- qrcode for generating UPI payment QR codes.
- Multer for validated file uploads.
- Vitest, Supertest and Playwright for testing.

Use stable, mutually compatible package versions.

Do not replace MongoDB with PostgreSQL, Firebase, Supabase or another database.

## 4. Single-user authentication

Initially, this application will only be used by me.

Do not implement public registration, signup, social login, OTP login or multi-user account management.

The only authorized login email is:

modiperin@nitc.ac.in

The login password must be configured through a backend environment variable.

Provide a login page containing:

- Application logo and name.
- Email input, optionally prefilled with the authorized email.
- Password input.
- Show/hide password option.
- Login button.
- Appropriate validation and error messages.

Authentication requirements:

- Validate credentials exclusively on the backend.
- Read the authorized email and password from environment variables.
- Never expose the password to the frontend.
- Never place credentials in VITE-prefixed environment variables.
- Prefer supporting an environment-configured password hash for production.
- Use secure, signed JWT sessions stored in HTTP-only cookies.
- Configure Secure cookies in production and appropriate SameSite settings.
- Implement CSRF protection where required.
- Implement login rate limiting.
- Implement logout and session expiration.
- Protect every financial API, export API and email API.
- Return appropriate HTTP 401 and 403 responses.
- Never log passwords, session tokens or SMTP credentials.
- Do not create a public registration endpoint.

Group participants are financial records, not application users. They do not need accounts or login access.

## 5. Application layout and UI design

Create a clean, modern, professional personal finance dashboard.

Design principles:

- Desktop-first but fully responsive on tablets and mobile devices.
- Minimal visual clutter.
- Clean typography using Inter or a similar font.
- Neutral backgrounds with emerald-green primary accents.
- Red for expenses and payable amounts.
- Green for income and receivable amounts.
- Consistent cards, tables, forms and spacing.
- Light and dark mode.
- Collapsible desktop sidebar.
- Mobile navigation drawer or bottom navigation.
- Skeleton loading states.
- Empty states with relevant actions.
- Toast notifications.
- Confirmation dialogs for destructive operations.
- Accessible forms and keyboard navigation.
- Do not rely on color alone to communicate financial status.

Global header:

- Application name: paisa-paisa💵🗓️
- Module switcher: Money Manager / Split Bills
- Theme toggle
- Settings
- Profile menu
- Logout

The root dashboard may provide separate overview cards for both modules, but never combine personal and group financial totals.

Default currency: INR (₹).

Default locale: en-IN.

Default timezone: Asia/Kolkata.

Use Indian currency formatting throughout the application.

---

# MODULE A — MONEY MANAGER

## 6. Personal finance dashboard

Create a dashboard with a selectable month and year.

Display:

- Total current account balance.
- Total income for the selected period.
- Total expenses for the selected period.
- Net income minus expenses.
- Overall monthly budget.
- Budget utilized.
- Remaining budget.
- Recent transactions.
- Category-wise expense distribution.
- Income versus expense chart.
- Monthly spending trend.

Provide quick actions:

- Add expense.
- Add income.
- Transfer money.
- Create budget.
- View calendar.

Do not include any group expenses or group settlements in these calculations.

## 7. Personal transaction management

Support three transaction types:

- Income
- Expense
- Transfer

Implement complete CRUD functionality for each transaction type.

Transaction fields:

- Unique ID.
- Transaction type.
- Title.
- Amount.
- Transaction date.
- Optional transaction time.
- Account.
- Destination account for transfers.
- Category.
- Optional subcategory.
- Optional payment method.
- Optional notes.
- Optional receipt attachment.
- Created timestamp.
- Updated timestamp.

The default transaction date should be today, but historical transactions must be supported.

Provide:

- Add transaction modal or dedicated page.
- Transaction details.
- Edit transaction.
- Delete transaction with confirmation.
- Duplicate transaction.
- Search transactions.
- Filter by transaction type, category, account, date range and amount.
- Sort by date and amount.
- Paginated transaction history.

The transaction list must group transactions by date and display daily income and expense totals.

All account balances, budgets, calendar totals and analytics must automatically reflect transaction creation, editing and deletion.

## 8. Calendar management

Implement a monthly financial calendar inspired by Realbyte Money Manager.

Each date cell should display:

- Date number.
- Total income for that date.
- Total expenses for that date.
- Visual indication when transactions exist.

Calendar functionality:

- Previous and next month navigation.
- Month and year selection.
- Today button.
- Highlight the current date.
- Select any date to display its transactions.
- Add a transaction directly for the selected date.
- Edit or delete transactions from the selected date.
- Display monthly income, expenses and net amount above the calendar.
- Automatically refresh after transaction modifications.

Also provide daily, weekly, monthly, yearly and custom date-range summaries.

Use the transaction date, not the record creation timestamp, for calendar calculations.

## 9. Personal category management

Provide default income and expense categories.

Default expense categories:

- Food & Drinks
- Groceries
- Transportation
- Fuel
- Rent
- Utilities
- Shopping
- Education
- Healthcare
- Entertainment
- Travel
- Mobile Recharge
- Subscriptions
- Others

Default income categories:

- Salary
- Stipend
- Freelance
- Business
- Allowance
- Gifts
- Interest
- Others

Allow users to:

- Create custom categories.
- Edit category names.
- Select icons and colors.
- Create optional subcategories.
- Archive categories.
- Delete categories that have no associated transactions.
- Filter transactions by category.

Do not delete historical transactions when a category is archived.

## 10. Personal account management

Support manually managed financial accounts without actual bank integration.

Account types:

- Cash
- Bank account
- Digital wallet
- Credit card
- Other

Account fields:

- Account name.
- Account type.
- Opening balance.
- Opening balance date.
- Icon.
- Color.
- Optional description.
- Active or archived status.

Implement:

- Create account.
- View account.
- Edit account.
- Archive account.
- Delete unused account.
- View current account balance.
- View account-specific transactions.
- Display total assets, liabilities and net balance.

Business rules:

- Income increases the receiving asset account balance.
- Expenses decrease the paying asset account balance.
- Credit card purchases increase outstanding credit card liability.
- Credit card repayments reduce the paying bank balance and credit card liability.
- Credit card repayments must not count as a second expense.
- Account transfers must update both affected accounts.
- Transfers must not be counted as income or expenses.
- UPI is a payment method, not necessarily a separate account.
- Preserve historical transactions for archived accounts.

## 11. Personal budget management

Implement overall monthly budgets and category-wise monthly budgets.

Examples:

- Overall monthly budget: ₹15,000.
- Food budget: ₹5,000.
- Transportation budget: ₹2,500.
- Shopping budget: ₹2,000.

Budget fields:

- Budget name.
- Budget type: overall or category.
- Category ID when applicable.
- Budget amount.
- Month.
- Year.
- Auto-repeat option.
- Alert thresholds.
- Created and updated timestamps.

Implement:

- Create budget.
- View budget.
- Edit budget.
- Delete budget.
- Navigate between budget months.
- Copy previous month's budgets.
- Automatically repeat budgets when enabled.
- View historical budget performance.
- Display amount spent.
- Display remaining amount.
- Display utilization percentage.
- Display budget progress bars.
- Highlight exceeded budgets.
- Show budget warnings at 80% and 100% utilization.

Calculation:

Remaining budget = Allocated budget − Actual expenses.

Utilization percentage = Actual expenses / Allocated budget × 100.

Budget rules:

- Only personal expenses contribute to budgets.
- Income and transfers do not consume budgets.
- Overall and category budgets are not additive spending allowances.
- Category budgets include expenses from their associated subcategories.
- Editing, deleting or moving an expense to another month must update all affected budgets.
- Exceeding a budget must not prevent expense entry.
- Budget utilization must be derived from actual transactions.
- Do not store an independently editable spent amount.

## 12. Personal statistics

Implement:

- Category-wise expense pie or donut chart.
- Category-wise income breakdown.
- Monthly income versus expenses bar chart.
- Monthly expense trend.
- Budget versus actual expenditure.
- Account-wise expenditure.
- Average daily expenditure.
- Net income minus expenses.
- Highest spending categories.

Provide filters for:

- Month and year.
- Custom date range.
- Account.
- Category.
- Transaction type.

Clicking a category in a chart should open the corresponding filtered transactions.

## 13. Recurring personal transactions

Support optional recurring income and expenses.

Examples:

- Monthly stipend.
- Monthly rent.
- Monthly subscriptions.
- Mobile recharge every 28 days.

Allow:

- Create recurring schedule.
- Edit schedule.
- Pause or resume schedule.
- Delete schedule.
- Select start date.
- Select frequency.
- Select optional end date.
- Choose automatic creation or confirmation before creation.

Use an idempotent scheduling mechanism to prevent duplicate transactions.

If the backend is temporarily unavailable, process missed scheduled occurrences safely when it becomes available again.

## 14. Personal data export

Provide personal transaction exports in CSV and Excel.

Allow filtering by date range, account, category and transaction type before exporting.

Include transaction details, income totals, expense totals and net amount.

These exports must not include Split Bills data.

---

# MODULE B — SPLIT BILLS

## 15. Split Bills dashboard

Create a separate dashboard inspired by Splid.

Display:

- Total amount I need to receive.
- Total amount I need to pay.
- Net outstanding group balance.
- Number of active groups.
- Recently updated groups.
- Recent shared expenses.
- Pending settlements.

Provide:

- Create group.
- Open existing group.
- View archived groups.
- View outstanding settlements.

Calculate dashboard balances using my mapped participant identity in each group.

Do not aggregate balances across different currencies without an explicit conversion mechanism. For the initial version, use INR for all groups.

## 16. Group management

Implement complete group CRUD.

Group fields:

- Group ID.
- Group name.
- Optional description.
- Group type.
- Optional icon or cover.
- Currency, default INR.
- Start date.
- Optional end date.
- My participant ID.
- Active or archived status.
- Created and updated timestamps.

Group types may include:

- Trip
- Friends
- Roommates
- Family
- Event
- Other

Provide:

- Create group.
- View group.
- Edit group.
- Archive group.
- Restore group.
- Delete group with explicit confirmation.
- Duplicate group structure without copying financial transactions.
- View group totals and settlement status.

Each group should have the following tabs:

- Overview
- Expenses
- Members
- Balances
- Settle Up
- Reports
- Settings

## 17. Group participant management

Group members do not need to register or install the application.

Participant fields:

- Participant ID.
- Group ID.
- Name.
- Optional email address.
- Optional phone number.
- Optional UPI ID.
- Optional avatar or color.
- Is current user.
- Active or archived status.

Allow:

- Add participants using only their names.
- Add optional email addresses for payment requests.
- Edit participant details.
- Remove unused participants.
- Archive participants with financial history.
- Select which participant represents me.
- View participant-specific expenses and balances.

Exactly one participant in a group may be mapped to me.

Allow group expenses and settlements to involve any participants, not only me.

For convenience, automatically offer to add me as a participant when creating a group.

Do not implement separate participant authentication or public invitation links in the initial version.

## 18. Group expense management

Implement complete CRUD for shared expenses.

Expense fields:

- Expense ID.
- Group ID.
- Expense title.
- Total amount.
- Currency.
- Expense date.
- Optional category.
- One or multiple payers.
- Selected beneficiaries.
- Splitting method.
- Calculated individual shares.
- Optional notes.
- Optional receipt attachment.
- Created and updated timestamps.

Allow:

- Add expense.
- View expense.
- Edit expense.
- Delete expense.
- Duplicate expense.
- Search and filter expenses.
- Add historical expenses.
- Select any group member as payer.
- Select multiple payers with different paid amounts.
- Split between all members or selected members.
- Exclude members who did not participate.
- Select a payer who is not a beneficiary.
- Display the full expense breakdown.

The expense form should have an intuitive workflow:

1. Enter expense title and amount.
2. Select expense date.
3. Select who paid.
4. Enter each payer's contribution if multiple payers are selected.
5. Select who participated in the expense.
6. Choose the splitting method.
7. Preview the individual shares.
8. Save the expense.

## 19. Expense splitting engine

Implement the following splitting methods:

### Equal splitting

Divide the total amount equally among selected beneficiaries.

### Exact amount splitting

Allow manually entering each beneficiary's share.

The sum must equal the total expense amount.

### Percentage splitting

Allow assigning percentages to selected beneficiaries.

The total percentage must equal 100%.

### Weighted or shares-based splitting

Allow assigning a numerical weight to each beneficiary.

Individual share = Total expense × Individual weight / Sum of weights.

### Multiple payers

Allow multiple participants to fund the same expense.

Example:

Total hotel expense: ₹4,000.

- Perin paid ₹3,000.
- Karan paid ₹1,000.
- Vinit paid ₹0.
- Viren paid ₹0.

If divided equally:

- Perin's net balance increases by ₹2,000.
- Karan's net balance remains unchanged.
- Vinit's net balance decreases by ₹1,000.
- Viren's net balance decreases by ₹1,000.

The payer contributions and beneficiary shares must be maintained independently.

### Financial precision

Store monetary values as integer minor units (paise).

Do not use floating-point currency arithmetic.

Use deterministic largest-remainder rounding or an equivalent exact allocation method.

For example, splitting ₹100 among three people must produce shares totaling exactly ₹100, such as ₹33.34, ₹33.33 and ₹33.33.

Validate all calculations on the backend even when a frontend preview is available.

## 20. Group balance calculation

For every participant, calculate:

Net balance = Total amount paid − Total expense share + Settlements sent − Settlements received.

Interpretation:

- Positive balance: Participant should receive money.
- Negative balance: Participant should pay money.
- Zero balance: Participant is settled.

Display for every participant:

- Total paid.
- Total personal share.
- Total settlements sent.
- Total settlements received.
- Net outstanding balance.

The sum of all group participant net balances must always equal zero.

Recalculate balances whenever:

- An expense is created.
- An expense is edited.
- An expense is deleted.
- A settlement is recorded.
- A settlement is edited.
- A settlement is reversed or deleted.

## 21. Debt simplification engine

Implement a Splid-style debt simplification algorithm.

The system must calculate who needs to pay whom across the entire group.

Do not restrict settlement suggestions to transactions involving me.

Use a deterministic greedy creditor-debtor matching algorithm.

Algorithm:

1. Calculate the net outstanding balance of every participant.
2. Separate participants into creditors and debtors.
3. Match the largest outstanding debtor with the largest creditor.
4. Generate a settlement equal to the smaller outstanding amount.
5. Update their remaining balances.
6. Repeat until all balances become zero.

Use integer paise throughout.

The algorithm should generate a reduced set of settlement transactions, with at most n−1 transactions for n participants with nonzero balances.

Do not claim that the greedy algorithm always produces the globally minimum number of transactions.

Display the results clearly as:

- Vinit pays Perin ₹800.
- Viren pays Perin ₹700.
- Viren pays Karan ₹500.

Include:

- Complete group settlement breakdown.
- Amounts I need to receive.
- Amounts I need to pay.
- Participant-specific settlement breakdown.
- Fully settled group status.

Settlement suggestions are calculated recommendations, not completed payments.

## 22. Settlement management

Allow recording actual payments between any two group participants.

Settlement fields:

- Settlement ID.
- Group ID.
- Sender participant ID.
- Receiver participant ID.
- Amount.
- Payment date.
- Payment method.
- Optional transaction reference.
- Optional notes.
- Optional payment proof.
- Created and updated timestamps.

Payment methods:

- Cash
- UPI
- Bank transfer
- Other

Implement:

- Record full settlement.
- Record partial settlement.
- Record a custom settlement between participants.
- Edit settlement.
- Delete or reverse settlement.
- View settlement history.
- Automatically recalculate outstanding balances.

Do not automatically record a settlement when a payment request email is sent or a UPI QR code is scanned.

The user must explicitly record the actual payment after receiving confirmation.

## 23. Group PDF report generation

Generate professional PDF reports using PDFKit on the backend.

Provide a complete group report and an individual participant report.

### Complete group report

Include:

- paisa-paisa💵🗓️ branding.
- Group name.
- Group description.
- Report generation date.
- Expense period.
- Group currency.
- Total group expenses.
- Participant list.
- Complete expense ledger.
- Expense dates.
- Expense descriptions.
- Payer names.
- Individual payer contributions.
- Beneficiary names and individual shares.
- Participant-wise total paid.
- Participant-wise total expense share.
- Settlements already recorded.
- Current net outstanding balances.
- Simplified who-pays-whom settlement instructions.

The final settlement section must clearly display:

From | To | Amount

Include page numbers and repeated table headers for multipage reports.

Use readable formatting, consistent monetary precision and appropriate fonts.

### Individual participant report

Include:

- Participant name.
- Group name.
- Expenses involving that participant.
- Amount contributed by that participant.
- Individual expense shares.
- Settlements sent and received.
- Net outstanding balance.
- Who the participant needs to pay.
- Who needs to pay the participant.
- Relevant settlement amounts.

If the participant needs to pay me, optionally include my configured UPI QR code and the exact amount payable to me.

Never include my QR code as the payment destination for money owed to another participant.

Reports must use current calculated balances and must not contain stale hardcoded data.

## 24. Group Excel report generation

Generate downloadable .xlsx files using ExcelJS.

The complete group workbook should contain the following worksheets:

### Sheet 1: Summary

- Group name.
- Report generation date.
- Total expenses.
- Number of participants.
- Total outstanding settlement amount.
- Group settlement status.

### Sheet 2: Expenses

- Expense ID.
- Date.
- Title.
- Category.
- Total amount.
- Splitting method.
- Payers.
- Beneficiaries.
- Notes.

### Sheet 3: Payer Contributions

- Expense ID.
- Expense title.
- Participant name.
- Amount paid.

### Sheet 4: Individual Shares

- Expense ID.
- Expense title.
- Participant name.
- Individual expense share.

### Sheet 5: Member Balances

- Participant name.
- Total paid.
- Total expense share.
- Settlements sent.
- Settlements received.
- Net outstanding balance.

### Sheet 6: Settlement Instructions

- Sender.
- Receiver.
- Outstanding amount.
- Settlement status.

### Sheet 7: Settlement History

- Payment date.
- Sender.
- Receiver.
- Amount.
- Payment method.
- Transaction reference.
- Notes.

Use proper Excel date and currency formats, styled headers, frozen header rows, filters and appropriate column widths.

Also support exporting an individual participant workbook.

Protect against spreadsheet formula injection when exporting user-entered text.

PDF and Excel reports must reflect the same expense data, member balances and settlement suggestions.

## 25. UPI payment profile and QR code

Create a payment settings page where I can configure:

- My display name.
- My UPI ID.
- My payment QR image.
- Optional payment instructions.
- Optional default payment note.

Support two QR code modes:

1. Upload my existing static UPI QR image.
2. Generate an amount-specific UPI QR code from my configured UPI ID.

For amount-specific QR generation, use the standard UPI payment URI structure:

upi://pay?pa=UPI_ID&pn=PAYEE_NAME&am=AMOUNT&cu=INR&tn=TRANSACTION_NOTE

URL-encode all parameter values.

Allow previewing the QR code.

The amount-specific QR code should contain the exact outstanding amount payable to me.

An uploaded static QR code may not contain the amount. In that case, clearly display the amount separately.

Validate uploaded image formats and sizes.

Do not implement direct payment processing or claim to verify bank payments.

## 26. Individual payment request emails

Implement email functionality using Nodemailer and SMTP credentials stored in backend environment variables.

Group participants should have optional email addresses.

From the group balance or settlement screen, provide a Send Payment Request button for each participant who currently needs to pay me according to the simplified settlement instructions.

Also provide an individual statement email action for any participant with an email address.

Payment request emails must contain:

- Participant name.
- Group name.
- Exact outstanding amount payable to me.
- Short financial summary.
- My UPI ID.
- My payment QR code.
- Optional clickable UPI payment link.
- Optional custom message.
- Individual PDF statement attachment.
- Optional individual Excel attachment.

Example email subject:

Payment Request — Goa Trip — ₹850 | paisa-paisa

Example email body:

Hi Karan,

Here is your outstanding expense settlement for our Goa Trip group.

Your total expense share: ₹2,350
Your total contributions: ₹1,500
Outstanding amount payable to me: ₹850

You can scan the attached UPI QR code or use the UPI ID below to complete the payment.

UPI ID: [Configured UPI ID]

Please find your individual expense statement attached.

Thank you,
Perin

Email workflow:

1. Select a participant.
2. Fetch their latest outstanding settlement.
3. Verify that the participant has a valid email address.
4. Display email preview.
5. Display exact payment amount.
6. Display QR code preview.
7. Allow editing the subject and custom message.
8. Select PDF and Excel attachments.
9. Require explicit confirmation.
10. Send the email.
11. Display success or failure.
12. Store an email activity record.

Additional requirements:

- Support sending individual emails to multiple selected debtors.
- Send separate emails to each participant, never expose all recipient addresses.
- Do not send payment requests automatically.
- Do not send payment requests for zero outstanding amounts.
- Do not send requests for money owed to someone other than me.
- A participant may owe me only part of their total negative balance; request only the amount assigned to me.
- When emailing another participant's statement, show their actual payees without incorrectly inserting my QR code.
- Do not expose unrelated group members' private email addresses.
- Revalidate balances immediately before sending.
- Prevent accidental duplicate email submissions.
- Support retrying failed emails.
- Use HTML and plain-text email bodies.
- Embed the QR image using an email-compatible inline attachment.
- Never mark an expense as settled because an email was successfully delivered.

Maintain email history with:

- Group ID.
- Participant ID.
- Recipient email.
- Subject.
- Requested amount.
- Report attachment types.
- Status.
- Sent timestamp.
- SMTP message ID.
- Sanitized failure reason, if applicable.

---

# SHARED APPLICATION REQUIREMENTS

## 27. MongoDB database design

Use a single MongoDB database with clearly separated collections.

Personal finance collections:

- personal_accounts
- personal_categories
- personal_transactions
- personal_budgets
- personal_recurring_transactions

Split Bills collections:

- split_groups
- split_participants
- split_expenses
- split_settlements
- split_email_logs

Shared collections:

- app_settings
- payment_profiles
- attachments
- audit_logs

Use Mongoose schemas with:

- Required field validation.
- Enums.
- Appropriate indexes.
- Unique constraints where applicable.
- Created and updated timestamps.
- Reference validation.
- Consistent field naming.

Embed payer contributions and beneficiary splits within each group expense document to preserve atomic expense updates.

Example split expense document:

```json
{
  "groupId": "group_object_id",
  "title": "Dinner",
  "amountMinor": 120000,
  "currency": "INR",
  "expenseDate": "2026-12-19",
  "splitType": "equal",
  "payers": [
    {
      "participantId": "participant_1",
      "amountMinor": 120000
    }
  ],
  "splits": [
    {
      "participantId": "participant_1",
      "amountMinor": 30000
    },
    {
      "participantId": "participant_2",
      "amountMinor": 30000
    },
    {
      "participantId": "participant_3",
      "amountMinor": 30000
    },
    {
      "participantId": "participant_4",
      "amountMinor": 30000
    }
  ]
}
```

Prefer deriving account balances, group balances and budget utilization from authoritative transaction records.

Avoid maintaining multiple independent sources of financial truth.

Use MongoDB transactions for operations requiring atomic updates across multiple documents. Configure a replica set where these transactions are required, including local development.

## 28. Backend API architecture

Use REST APIs with the following route namespaces:

Authentication:

- /api/auth/login
- /api/auth/logout
- /api/auth/me

Personal finance:

- /api/personal/dashboard
- /api/personal/transactions
- /api/personal/accounts
- /api/personal/categories
- /api/personal/calendar
- /api/personal/budgets
- /api/personal/statistics
- /api/personal/recurring
- /api/personal/export

Split Bills:

- /api/split/dashboard
- /api/split/groups
- /api/split/groups/:groupId/members
- /api/split/groups/:groupId/expenses
- /api/split/groups/:groupId/balances
- /api/split/groups/:groupId/suggested-settlements
- /api/split/groups/:groupId/settlements
- /api/split/groups/:groupId/reports/pdf
- /api/split/groups/:groupId/reports/excel
- /api/split/groups/:groupId/members/:memberId/reports/pdf
- /api/split/groups/:groupId/members/:memberId/reports/excel
- /api/split/groups/:groupId/members/:memberId/email/preview
- /api/split/groups/:groupId/members/:memberId/email/send
- /api/split/groups/:groupId/email-history

Settings:

- /api/settings
- /api/settings/payment-profile
- /api/settings/payment-profile/qr
- /api/settings/email/test
- /api/settings/backup

Implement appropriate GET, POST, PATCH and DELETE methods.

Use centralized error handling, request validation, authentication middleware and consistent API response structures.

Validate that every referenced participant belongs to the requested group.

## 29. Frontend routes

Public route:

- /login

Shared routes:

- /
- /settings
- /settings/payment
- /settings/email
- /settings/backup

Money Manager routes:

- /personal/dashboard
- /personal/transactions
- /personal/calendar
- /personal/accounts
- /personal/accounts/:accountId
- /personal/categories
- /personal/budgets
- /personal/statistics
- /personal/recurring

Split Bills routes:

- /split/dashboard
- /split/groups
- /split/groups/new
- /split/groups/:groupId
- /split/groups/:groupId/expenses
- /split/groups/:groupId/members
- /split/groups/:groupId/balances
- /split/groups/:groupId/settlements
- /split/groups/:groupId/reports
- /split/groups/:groupId/settings

Implement protected routes and appropriate navigation breadcrumbs.

## 30. Environment configuration

Create a backend .env.example file containing placeholders for:

```env
NODE_ENV=development
PORT=5000

MONGODB_URI=mongodb://localhost:27017/paisa_paisa

APP_EMAIL=modiperin@nitc.ac.in
APP_PASSWORD=
APP_PASSWORD_HASH=

JWT_SECRET=
JWT_EXPIRES_IN=24h

CLIENT_URL=http://localhost:5173

APP_TIMEZONE=Asia/Kolkata
APP_CURRENCY=INR

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM_NAME=paisa-paisa
SMTP_FROM_EMAIL=

UPLOAD_DIR=uploads
MAX_UPLOAD_SIZE_MB=5
```

Support APP_PASSWORD for initial personal use and prefer APP_PASSWORD_HASH when configured.

Fail startup if required authentication secrets are missing.

Email functionality should be disabled gracefully when SMTP is not configured.

Do not commit real .env files.

Add .env, uploaded private files, generated backups and sensitive reports to .gitignore.

Create a separate frontend environment example containing only public configuration such as the API base URL.

## 31. Backup and restore

Provide a protected backup feature for both modules.

Allow:

- Export personal finance data.
- Export Split Bills data.
- Export complete application data.
- Restore from a validated backup.
- Preview restoration contents.
- Confirm before replacing or merging data.

Use a versioned JSON backup format.

Preserve relationships between groups, participants, expenses and settlements.

Do not include authentication secrets, SMTP passwords or JWT secrets in exported backups.

Protect against duplicate records during restoration.

Document how uploaded attachments are backed up and restored.

## 32. Security and reliability

Implement:

- Helmet security middleware.
- Restricted CORS configuration.
- Secure cookie handling.
- CSRF protection where appropriate.
- Login and email rate limiting.
- Server-side validation.
- MongoDB query injection prevention.
- Secure file upload validation.
- File size restrictions.
- Protected attachment access.
- Sanitized error responses.
- Financial audit logs.
- Graceful error handling.
- Production HTTPS configuration.
- No public access to financial records or generated reports.

Do not store banking credentials.

Do not implement automated bank integration, SMS reading or payment verification.

## 33. Essential financial business rules

- All monetary amounts must be stored in integer minor units.
- Expense and settlement amounts must be positive.
- Payer contributions must total the expense amount.
- Beneficiary shares must total the expense amount.
- Percentage allocations must total 100%.
- Weighted splits must have a positive total weight.
- Payers and beneficiaries must belong to the group.
- Group balances must always sum to zero.
- A participant cannot settle a payment with themselves.
- Account transfers must have different source and destination accounts.
- Transfers must not affect personal income and expense statistics.
- Budget utilization must use transaction dates.
- Historical records must remain valid after category or participant archival.
- Reports must use current authoritative financial data.
- Sending an email must never record a payment.
- Personal and group financial records must never automatically affect one another.

## 34. Testing and acceptance criteria

Write automated unit tests for:

- Equal expense splitting.
- Unequal exact splitting.
- Percentage splitting.
- Weighted splitting.
- Multiple payers.
- Selected beneficiaries.
- Currency rounding.
- Group balance calculations.
- Debt simplification.
- Partial settlements.
- Settlement reversal.
- Account transfers.
- Credit card repayments.
- Budget utilization.
- Transaction editing and deletion.
- Calendar date calculations.
- Recurring transaction idempotency.

Write integration tests for:

- Login and logout.
- Protected API access.
- Personal transaction CRUD.
- Group CRUD.
- Participant CRUD.
- Shared expense CRUD.
- Settlement CRUD.
- PDF generation.
- Excel generation.
- Email preview and sending using mocked SMTP.
- Module isolation.

Critical acceptance test:

1. Create a personal expense of ₹500.
2. Verify that the personal expense total increases by ₹500.
3. Verify that no group expense or group balance changes.
4. Create a group expense of ₹1,200.
5. Verify that group balances update correctly.
6. Verify that the personal expense total remains ₹500.
7. Record a group settlement.
8. Verify that personal account balances and budgets remain unchanged.

Additional acceptance test:

Create a group with four participants and multiple expenses paid by different participants.

Verify that:

- All participant balances are correct.
- Suggested settlements include all relevant participants.
- The sum of group balances is zero.
- PDF and Excel settlement instructions match the application.
- Partial payments update the outstanding settlement amounts.
- Payment request emails include only the amount payable to me.
- QR codes contain the correct UPI destination and amount.

## 35. Project structure

Create a clean monorepo structure:

```text
paisa-paisa/
├── client/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── personal/
│   │   │   ├── split/
│   │   │   └── settings/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── stores/
│   │   ├── types/
│   │   └── utils/
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── personal/
│   │   │   ├── split/
│   │   │   ├── reports/
│   │   │   ├── email/
│   │   │   └── settings/
│   │   ├── utils/
│   │   └── tests/
│   ├── .env.example
│   └── package.json
├── docs/
│   ├── REQUIREMENTS.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── API.md
│   └── IMPLEMENTATION_PLAN.md
├── docker-compose.yml
├── AGENTS.md
├── .gitignore
├── package.json
└── README.md
```

Organize personal and split modules internally into routes, controllers, services, models and validation schemas.

## 36. Implementation phases

Implement the application incrementally.

Phase 1:

- Project scaffolding.
- MongoDB configuration.
- Authentication.
- Application layout.
- Module switcher.
- Protected routes.

Phase 2:

- Personal accounts.
- Categories.
- Income, expense and transfer CRUD.
- Personal transaction history.
- Calendar.

Phase 3:

- Personal budgets.
- Personal dashboard.
- Statistics.
- Recurring transactions.
- Personal data exports.

Phase 4:

- Group management.
- Participant management.
- Group expense CRUD.
- Splitting engine.
- Group balance calculation.
- Debt simplification.
- Settlements.

Phase 5:

- Group PDF reports.
- Group Excel reports.
- Individual participant reports.
- Payment profile.
- UPI QR generation.
- Email preview and sending.
- Email history.

Phase 6:

- Backup and restore.
- Security hardening.
- Responsive design improvements.
- Automated tests.
- Bug fixes.
- Deployment configuration.
- Documentation.

## 37. Instructions for Codex

Before implementing:

1. Inspect the existing repository.
2. Create AGENTS.md with permanent project instructions.
3. Create the requirements and architecture documents.
4. Create an implementation plan with a phase-wise checklist.
5. Identify important technical decisions and dependencies.
6. Begin implementing Phase 1.

During implementation:

- Work incrementally.
- Keep the project runnable after every phase.
- Do not generate only mock frontend screens.
- Do not use hardcoded financial data in production components.
- Use actual MongoDB-backed APIs.
- Keep financial calculation logic in reusable, independently tested backend services.
- Avoid unnecessary architectural complexity.
- Do not introduce features outside the defined scope without justification.
- Preserve strict isolation between the two modules.
- Run linting, type checking and relevant tests after each phase.
- Fix discovered errors before marking a phase complete.
- Update the implementation checklist continuously.
- Document environment setup and configuration.
- Never commit secrets.
- Ask for clarification only when a decision genuinely blocks implementation.

Do not silently skip features or mark unfinished functionality as complete.

At the end of each phase, provide:

- Implemented features.
- Files created or modified.
- Database changes.
- API endpoints implemented.
- Test results.
- Remaining tasks.
- Known issues or limitations.
- Commands required to run the application.

The final deliverable must be a complete, functional, secure, responsive MERN application named paisa-paisa💵🗓️.
