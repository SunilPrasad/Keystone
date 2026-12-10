# Keystone

Keystone is the working name of a sales-performance and incentive tracker for property teams. It is sold as a subscription to many companies: one app and one database, with each company's data kept apart. Lisa Home Solutions (LHS) is the first customer and pilot.

The first module is **Rentals**: targets, the renter funnel, vacant stock, deals and team incentives.

## Where things are

| Path | What it holds |
|---|---|
| `specs/` | The requirements: the source of truth. Start with `specs/README.md` |
| `docs/architecture.md` | How it is built (ARC-001 to ARC-014) |
| `apps/web/` | The Angular app (screens only) |
| `packages/rules/` | Business rules as pure TypeScript functions |
| `supabase/` | Database changes, server functions, database tests |
| `docs/source/` | The documents the specs were written from (read-only) |
| `CLAUDE.md` | Working rules for anyone, human or AI, who changes this repo |

## Getting started

Needs Node 22.22.3 or later.

```
npm install          # once, from the repo root
npm start            # the app at http://localhost:4200
npm test             # rules tests and app tests
npm run typecheck
npm run build
```

For database tests, copy `.env.example` to `.env.local` and fill in the secret key. Never commit it.
