# paisa-paisa💵🗓️

A single-owner MERN workspace for personal money and separate INR group ledgers. The only login email is modiperin@nitc.ac.in. Group members have no access.

## Run locally

Use Node 22.14 or newer in the Node 22 line, npm and MongoDB with mongod on PATH. From the repository root run the following in PowerShell. Dependencies are already installed in the initial workspace.

```powershell
npm.cmd ci
npm.cmd run setup
npm.cmd run mongo
```

Setup prompts twice without echoing the password, writes a bcrypt hash and generates a random JWT secret. It refuses to overwrite server/.env. Alternatively, copy server/.env.example to server/.env and set JWT_SECRET to at least 32 random characters and either APP_PASSWORD or APP_PASSWORD_HASH. A bcrypt hash takes precedence. Never put these in the client environment.

Wait for the replica set to become ready. Leave that terminal open. In another terminal at the repository root run the following.

```powershell
npm.cmd run dev
```

Open [localhost on port 5173](http://localhost:5173). Vite proxies /api to the loopback server on port 5000. Keep CLIENT_URL identical to the browser origin. As an alternative to the mongo command, use `docker compose up -d` with the supplied single-node rs0 configuration. Both options use port 27018. Do not run both together. The normal MongoDB service on port 27017 is left alone.

### Run without Atlas

With dependencies, `server/.env` and `mongod` already installed, run `npm.cmd run dev:local` from the repository root. This starts the local replica set and both dev servers. Leave the terminal open and use http://localhost:5173. Stop with Ctrl+C. Do not run a second copy of the app or MongoDB on port 27018.

If the frontend is already running and the backend has stopped, use `npm.cmd run dev:local -- --server-only` to start just MongoDB and the backend.

The command overrides `MONGODB_URI` only for this run. It uses the persistent `paisa_paisa` database in `database/` and your usual login. Local records and Atlas records do not sync. To return to your configured database, stop local mode and run `npm.cmd run dev`.

## First use

1. Create an account. For a credit card enter the outstanding liability as a positive opening amount. Record card repayments as transfers to that card. Enter subcategories separated by commas.
2. Choose a month, add an overall budget with the category blank and add separate category budgets as needed. Repeating plans apply until superseded. Editing the source changes its history. Create a new plan for the selected month to override it.
3. Switch to Split Bills. Create a group, rename Me and add participants. Group settings can remap Me. New expenses start in Exact mode. Enter the total and select participants to split equally. Editing a share updates the total while preserving other shares. Changing the total or selection divides it equally again. Under Who paid, choose a sole payer or check Multiple payers and enter contributions. Assign any remaining amount to a payer with a blank contribution. Contributions must match the total.
4. Record only confirmed payments in Settle up. Suggestions are greedy and can change after partial payments. No bank processing, verification or automatic synchronization occurs.
5. Configure the payment profile before requesting payment. Check the actual destination of uploaded QR images yourself. Generated codes embed the exact amount. Emails and individual PDFs prefer the uploaded image whenever a direct settlement to you exists. The Mode field controls the Settings preview. Both statements and payment requests include the UPI ID and your portion of the amount owed. The group PDF uses a member column for each person, with positive amounts for contributions and outgoing settlements and negative amounts for shares and incoming settlements. To enable email, configure backend SMTP variables including SMTP_FROM_EMAIL, restart and verify in Settings. Review each preview before confirming. Check the provider before retrying an ambiguous delivery.
6. Download private JSON backups in Settings. Store encrypted copies separately. Preview the selected scope before merging or replacing. See [database notes](docs/DATABASE.md).

### Share a group report

In Split Bills open a group and choose **Download group PDF** or **Email group PDF**. The group report includes all expense notes, settlement references, shares and payment suggestions. Check the download before sharing. Select one member or several, preview, then confirm. Each recipient gets a separate message. Personal UPI details appear only in the email for a member who directly owes you money. Use Individual statements to share only that person's activity.

## Checks

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run build
npm.cmd run e2e
```

Tests require mongod on PATH and free ports 28164 and 28165. They create temporary replica sets and mock SMTP. Browser tests use the built client and port 5187 with Edge on Windows or Playwright Chromium elsewhere. Rebuild before running them.

## Deployment

For Vercel, follow the [Vercel and MongoDB Atlas setup guide](docs/VERCEL.md). The instructions below are for a self-hosted server.

Build with npm run build and start the API using npm start. Use a private authenticated replica set, a strong bcrypt hash, a separate JWT secret, NODE_ENV=production and an HTTPS CLIENT_URL. Set PAISA_HOST to the domain and PAISA_PUBLIC to the absolute client/dist directory for deploy/Caddyfile. Run Caddy with that file to terminate HTTPS and serve the SPA and API on one origin. Expose only Caddy. Keep database, source, environment files and backups outside the web root. Use one API process. Rotate JWT_SECRET to invalidate all existing cookies.

[Requirements](docs/REQUIREMENTS.md) · [Architecture](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Progress and limitations](docs/IMPLEMENTATION_PLAN.md)

## Private Split Bills suggestions

In Add member, type part of a name or email in Name and select a match to fill both fields. Saving adds only that person to the current group.

Add member searches only the configured private list. It hides members already in the current group. Local development reads `server/.env.split-contacts.json` when the server-only `SPLIT_CONTACTS_JSON` variable is unset. Use a JSON array such as `[{"name":"Example Member","email":"member@example.org"}]`. Email is optional.

For Vercel, copy the JSON from the repository root with PowerShell using `Get-Content -Raw -Encoding UTF8 server/.env.split-contacts.json | Set-Clipboard`. Paste the array as the value of `SPLIT_CONTACTS_JSON` in the project's Production environment and redeploy. Keep this file out of Git and never use a VITE-prefixed variable. Manual entry remains available without a list.
