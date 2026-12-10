# supabase

| Folder | Holds |
|---|---|
| `migrations/` | SQL changes, one file per change, applied in order. A merged migration is never edited; a fix is a new migration (ARC-004, B-01, B-25) |
| `functions/` | Edge Functions in TypeScript, e.g. `manage-login` (ARC-009) |
| `tests/` | database tests. They run directly on the `keystone` test project: each run creates its own test companies and logins, runs every case, then deletes them. Never run against production (D-026) |

The tests need the secret key in `.env.local` at the repo root (see `.env.example`). It is never committed.
