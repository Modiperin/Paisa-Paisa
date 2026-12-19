# Database and recovery

Mongoose maps Zod record definitions in server/src/modules to explicit collection names through server/src/db.ts. IDs are UUID strings. Documents have createdAt and updatedAt. HTTP write validation and cross-record service checks complement schema validation. Balances and budget use are computed on read.

| Scope | Collections |
| --- | --- |
| Money Manager | personal_accounts, personal_categories, personal_transactions, personal_budgets, personal_recurring_transactions |
| Split Bills | split_groups, split_participants, split_expenses, split_settlements, split_email_logs |
| Shared | app_settings, payment_profiles, attachments, audit_logs |

INR values use integer paise. Dates use local YYYY-MM-DD text and months use YYYY-MM. An expense embeds payer and split arrays. The group me field is the single identity mapping. Unique indexes prevent duplicate budget month/category pairs, recurring occurrence keys and mail submission tokens. Group and date indexes support ledger queries. Transactions require a replica set.

## Version 1 backups

The JSON envelope has version, scope and data. Personal and split exports include referenced files. Full backups include settings, audit history, email metadata, all attachments and payment details. Credentials live outside MongoDB. Attachments are authenticated, size-limited PNG/JPEG records stored as base64. UPLOAD_DIR is reserved and no filesystem copy is needed. No file is removed automatically on record deletion.

Restore only trusted backups. Pause edits while taking and restoring them. Preview parses every record and checks IDs, relationships, totals, allocations and image signatures. Merge retains existing IDs. Unique-key conflicts roll back the transaction. Replace clears scoped data and inserts the backup in one transaction. Audit history is retained. Module-only replacements keep other attachments. Email history restoration does not submit messages.

The restore API accepts 32 MiB of JSON including base64. For larger ledgers use database-level snapshots. Keep backups outside source control. Local MongoDB uses a loopback-only single node for development and has no database password.
