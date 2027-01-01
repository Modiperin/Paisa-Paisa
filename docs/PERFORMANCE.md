# Application performance audit

## Local results

The largest delay came from fetching every group after a single edit. With 20 groups, Express issued 81 MongoDB finds in sequence. The group view now uses four independent reads for just that group. The summary uses four reads across collections with narrower projections. Both still derive amounts from the ledger on each request.

| Operation | Before | After | Reduction |
|---|---:|---:|---:|
| Initial load of a signed-in group in a fresh browser context | 425.15 ms | 328.38 ms | 22.8% |
| Warm API request for one group | 85.89 ms | 7.61 ms | 91.1% |
| Warm API request for the group list | 76.30 ms | 19.51 ms | 74.4% |
| Submit Add member until the row is visible and the dialog closes | 213.59 ms | 47.18 ms | 77.9% |
| Ledger service including MongoDB reads and calculation | 2.95 ms | 2.36 ms | 20.0% |
| MongoDB execution time for one group's expenses | 0 ms | 0 ms | Below timer resolution |
| Cold Node app module import, one sample per build | 1,012 ms | 536 ms | 47.0% |

The app module timing excludes database startup, Vercel provisioning and the first HTTP request. Machine load varied considerably, including a 6,207 ms intermediate import. Treat the cold result as directional. An experiment deferring the Split Bills route produced browser medians above one second twice. The final build keeps it eager.

| Work per request | Before | After |
|---|---:|---:|
| MongoDB finds for one group or the summary | 81 | 4 |
| Uncompressed bytes for one group | 747,503 | 37,406 |
| Uncompressed bytes for the group list | 747,503 | 5,350 |
| API requests observed on the final member save | 4 | 2 |

### Money Manager

The personal benchmark was added after parallel reads and deferred library loading were already in place. Its baseline is the first intermediate build before monthly responses, indexed export filters and transaction indexes. It cannot establish an overall speedup versus the original revision.

| Operation | Intermediate | Final | Reduction |
|---|---:|---:|---:|
| Monthly dashboard | 77.83 ms | 57.82 ms | 25.7% |
| Monthly dashboard bytes | 1,409,858 | 121,571 | 91.4% |
| CSV export filtered by category and date | 38.00 ms | 5.26 ms | 86.2% |
| Documents examined for a category and date range | 400 | 40 | 90% |

MongoDB executionStats reported 60 keys and 60 documents for the existing group expense index. The category and date query went from 400 keys to 40, with 0 ms reported on both runs. The final account or destination and date query examined 40 keys and 40 documents in 1 ms. The export originally fetched all 4,800 transactions and filtered in application code. The 400-document figure describes a standalone filtered query on the old indexes.

## How to repeat

Run `npm run build` then `node scripts/benchmark.mjs` with local mongod and Playwright's browser available. The script starts a disposable replica set on 28169 and an Express server on loopback port 5189. It uses random credentials and synthetic records. For the original comparison use the same script with a build of c6d128e. Older routes ignore the new optional parameters.

- Split dataset includes 20 groups of four with 60 expenses each. Money Manager uses 4,800 expenses across 12 months, ten accounts and ten categories.
- Each timed series discards one warm-up. The medians cover 11 warm reads, seven saves, five fresh Edge contexts with an authenticated cookie and seven personal requests. Navigation includes browser context setup and ends at the visible Add member button. The server is warm. Browser waits include automation overhead.
- The production client build runs against local Express. No internet latency, production records, live mail, or deployment is involved. HTTP timings include reading the body. The ledger service timing includes driver overhead. MongoDB executionStats isolates query execution at millisecond resolution.

## Changes by project phase

| Phase | Files and effect |
|---|---|
| 1. Shell and hosting | `api/index.ts` removes repeated request logs. `client/src/main.tsx` uses the authenticated login result and separates settings. `client/src/services/api.ts` limits invalidation to affected views and drops inactive snapshots on writes. |
| 2. Accounts and transactions | `server/src/db.ts` and `server/src/modules/personal/models.ts` register additive compound indexes on category, account and destination, each followed by date. Personal `service.ts` combines reference checks with transactional updates and groups balance inputs by account. |
| 3. Planning and analytics | Personal `controller.ts` shares overlapping hosted catch-up runs and parallelizes reads. Personal `planning.ts` applies scalar export filters in MongoDB. `client/src/features/personal/Page.tsx` uses month responses, lookup maps and a separate chart chunk of about 466 KB uncompressed. |
| 4. Split Bills | Server split `controller.ts`, `service.ts`, `engine.ts` and `routes.ts` batch reads and member copies, combine group checks with the existing timestamp write, and total contributions and payments in one pass. Client split `Page.tsx` requests the relevant view. |
| 5. Reports and email | Server `modules/statements/routes.ts`, `modules/email/routes.ts`, `modules/settings/profile.ts` and personal planning load PDF, spreadsheet, SMTP and QR code libraries on demand. Client split `Reports.tsx` refreshes email history once per batch and settings `Page.tsx` fetches the profile only on its tab. |
| 6. Interaction and verification | `client/src/components/records.tsx` mounts forms only on opening, restores focus and reuses the INR formatter. `server/src/tests/integration.test.ts` covers monthly history, balances, filtered export, scoped ledgers, duplication and deletion. `scripts/benchmark.mjs` records repeatable measurements. API options are in `docs/API.md`. |

## Checks and remaining limitations

- Passed `npm run check`, `npm test` (15 tests across seven suites), `npm run build` and `npm run e2e` (one desktop and mobile workflow). The tests include concurrent hosted requests, authenticated exports, mocked delivery, split rounding and ledger isolation. No prolonged memory soak or production concurrency test was performed.
- The existing shared connection promise and five-connection pool remain in place. Transactions keep dependent writes sequential. Financial changes wait for server confirmation and active view refreshes. A failed ledger refresh offers retry. No optimistic financial entries, persistent browser balances, Redis or asynchronous unconfirmed writes were introduced.
- Monthly views still read history on the server for lifetime account balances and title suggestions. Full history, large groups and custom ranges can still be expensive. Arbitrary row limits would break totals and filters. Server pagination with separate complete aggregates remains open. The group list still calculates each ledger, and concurrent reads do not provide a cross-collection snapshot.
- Vercel configuration retains the existing duration, routes, cron and PDF assets. No region is set in the repository. Actual function region, MongoDB region, network round trips, hosted cold starts, first-use report latency and deployed bundle size were unavailable. Dynamic imports defer initialization and can move that cost to first use. Check region alignment and hosted traces before changing deployment settings.
- Index builds consume storage and add write overhead. The database must allow index creation through the existing model initialization path. No data migration, index removal or production deployment was performed.
