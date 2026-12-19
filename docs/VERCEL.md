# Deploy paisa-paisa on Vercel

Use one Vercel project for the website and API. The browser uses /api on the same origin. Production runs independently of your laptop.

## 1. Prepare MongoDB Atlas

1. Create an [Atlas cluster](https://cloud.mongodb.com/) in a region close to the function. Use a replica set supporting transactions.
2. Create a dedicated database user with readWrite on paisa_paisa. This is separate from the email and password used to log in to the app.
3. Set the [Atlas network access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/) to allow the backend's outgoing IPs. Your laptop's IP alone will not work. [Vercel Static IPs](https://vercel.com/docs/connectivity/static-ips) offer fixed egress on eligible plans. Standard functions use dynamic addresses. If you require a narrow allowlist, use fixed egress. Opening access from every IP expands exposure.
4. In Connect → Drivers, copy the Node.js connection string. Include the database name before the question mark. Percent-encode reserved characters in username or password. Keep the actual URI in Vercel secrets.

Example format only

```text
mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/paisa_paisa?retryWrites=true&w=majority
```

## 2. Import the repository

Open [Vercel New Project](https://vercel.com/new), connect GitHub, and import Modiperin/Paisa-Paisa. Select main as production branch. Keep the root directory at the repository root and use Other for the framework. Keep Node 22.x and automatic system environment variables enabled. vercel.json sets npm ci, npm run build and client/dist. The api/index.ts function serves Express. No separate npm start process is needed.

## 3. Set production environment variables

Use [Vercel Environment Variables](https://vercel.com/docs/environment-variables) before deploying. Scope credentials to Production only. Do not upload server/.env or use VITE_ for secrets.

| Key | Value |
| --- | --- |
| MONGODB_URI | Atlas URI from step 1 |
| APP_EMAIL | modiperin@nitc.ac.in |
| APP_PASSWORD_HASH | Copy only the bcrypt hash from local server/.env, including all dollar signs. Use the corresponding password to sign in. |
| JWT_SECRET | New random value of at least 32 characters |
| CRON_SECRET | A second independent random value for Vercel Cron |
| MAX_UPLOAD_SIZE_MB | 3 |
| APP_TIMEZONE | Asia/Kolkata |
| JWT_EXPIRES_IN | 24h |
| CLIENT_URL | Leave unset for Vercel's primary domain. For an explicit override use the exact HTTPS origin with no trailing slash. |
| SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_FROM_EMAIL, SMTP_FROM_NAME | Optional. Copy from the working server/.env if email is needed. |

Generate each secret locally by running this command twice. Keep the outputs private.

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Leave PORT, VITE_API_BASE and APP_PASSWORD unset. Never use localhost as the hosted API or database address. Use an independent database and keys if enabling preview deployments.

## 4. Deploy and verify

Click Deploy. Use the primary production domain and visit /api/auth/me in a signed-out browser. A 401 with Please sign in confirms the API is responding. Sign in, refresh /personal/dashboard, then test groups and PDF downloads. Verify email under Settings if configured. After changing variables, redeploy.

- A 403 on login usually means CLIENT_URL differs from the browser origin. Check the scheme and exact host.
- A 503 at /api/auth/me indicates a configuration or database startup failure. Check server variables, database credentials, network access and the replica set.
- The [daily cron](https://vercel.com/docs/cron-jobs/manage-cron-jobs) targets 18:35 UTC. Hobby schedules may run anytime in that UTC hour. Money Manager also checks for missed occurrences when loading its overview.
- [Vercel payload limits](https://vercel.com/docs/functions/limitations) apply to uploads, downloads, previews and backups. Keep JSON requests and non-streamed responses below 4.5 MB, including base64 overhead. Login and email throttling is per function instance. Add platform-level rate limits before wider exposure.

## 5. Optional transfer of existing records

A new cluster starts with default categories. To move your records, sign in locally, use Settings → Backup → Download all, and keep a private offline copy. Pause changes during migration. On the deployed site, preview the file and check counts. Choose Replace only for a fresh target after checking the target database. Merge retains existing IDs and can preserve duplicate categories from older local installations. Verify balances and attachments. For backups exceeding function limits, use database migration tools outside the web app. The local and hosted databases do not sync.
